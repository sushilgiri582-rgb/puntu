import { useCallback, useEffect, useRef, useState } from 'react';
import { useMapsLibrary } from '@vis.gl/react-google-maps';
import {
  ArrowRight,
  DoorOpen,
  Loader2,
  MapPin,
  Pause,
  Play,
} from 'lucide-react';
import { PRIVATE_DESTINATION } from '../types/journey';

export type StreetViewMode = 'kathmandu' | 'vermillion';

interface LatLngPoint {
  lat: number;
  lng: number;
}

interface ResolvedPlace {
  query: string;
  name: string;
  address: string;
  location: LatLngPoint;
}

interface RouteStep {
  pano: string;
  location: LatLngPoint;
  description: string;
  headingToNext: number;
}

interface StreetViewExperienceProps {
  mode: StreetViewMode;
  active: boolean;
  paused?: boolean;
  onTogglePause?: () => void;
  onContinue: () => void;
  onContinueLabel?: string;
  bottomOffsetClass?: string;
}

const KATHMANDU_START_QUERY = 'Pashupatinath Temple, Kathmandu, Nepal';
const KATHMANDU_TARGET_QUERY = 'Tribhuvan International Airport, Kathmandu, Nepal';
const VERMILLION_DEST_QUERY = `${PRIVATE_DESTINATION.line1}, ${PRIVATE_DESTINATION.line2}, ${PRIVATE_DESTINATION.country}`;

const MAX_KTM_HOPS = 6;
const MAX_VERMILLION_HOPS = 6;
const HOP_DURATION_MS = 3200;

// Module-level session caches (plain Records)
const placeCache: Record<string, ResolvedPlace> = {};

function isQuotaError(err: unknown): boolean {
  const msg = String(err ?? '');
  return (
    msg.includes('429') ||
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.includes('OVER_QUERY_LIMIT') ||
    msg.includes('QuotaExceededError')
  );
}

function reportQuotaIfNeeded(err: unknown): void {
  if (isQuotaError(err)) {
    window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
  }
}

function normalizeDelta(fromDeg: number, toDeg: number): number {
  return ((((toDeg - fromDeg) % 360) + 540) % 360) - 180;
}

function lerpAngle(a: number, b: number, t: number): number {
  return (a + normalizeDelta(a, b) * t + 360) % 360;
}

function easeInOutQuad(t: number): number {
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}

async function resolvePlace(
  placesLib: google.maps.PlacesLibrary,
  query: string,
  region: string,
): Promise<ResolvedPlace | null> {
  if (placeCache[query]) return placeCache[query];
  try {
    const { places } = await placesLib.Place.searchByText({
      textQuery: query,
      fields: ['displayName', 'location', 'formattedAddress'],
      maxResultCount: 1,
      language: 'en',
      region,
    });
    const first = places?.[0];
    if (!first?.location) return null;
    const resolved: ResolvedPlace = {
      query,
      name: first.displayName || query,
      address: first.formattedAddress || query,
      location: { lat: first.location.lat(), lng: first.location.lng() },
    };
    placeCache[query] = resolved;
    return resolved;
  } catch (err) {
    reportQuotaIfNeeded(err);
    throw err;
  }
}

async function findNearestPanorama(
  sv: google.maps.StreetViewService,
  location: LatLngPoint,
  radii: number[],
  source: google.maps.StreetViewSource,
): Promise<{ data: google.maps.StreetViewPanoramaData; radiusUsed: number } | null> {
  for (const radius of radii) {
    try {
      const res = await sv.getPanorama({
        location,
        radius,
        preference: google.maps.StreetViewPreference.NEAREST,
        source,
      });
      if (res?.data?.location?.pano && res.data.location.latLng) {
        return { data: res.data, radiusUsed: radius };
      }
    } catch (err) {
      if (isQuotaError(err)) {
        reportQuotaIfNeeded(err);
        throw err;
      }
      const msg = String(err ?? '');
      if (msg.includes('REQUEST_DENIED') || msg.includes('INVALID_REQUEST')) {
        throw err;
      }
    }
  }
  return null;
}

/**
 * Walks real connected Street View links outward from a destination panorama
 * along the straightest road direction so the camera can automatically drive
 * smoothly toward the destination house.
 */
async function buildApproachChain(
  sv: google.maps.StreetViewService,
  geometryLib: google.maps.GeometryLibrary,
  destData: google.maps.StreetViewPanoramaData,
  destCoord: LatLngPoint,
  maxHops: number,
): Promise<RouteStep[]> {
  const destLoc = destData.location!;
  const destPoint: LatLngPoint = { lat: destLoc.latLng!.lat(), lng: destLoc.latLng!.lng() };
  const backward: Array<{ pano: string; location: LatLngPoint; description: string }> = [
    { pano: destLoc.pano!, location: destPoint, description: destLoc.description || '' },
  ];
  const visited: Record<string, boolean> = { [destLoc.pano!]: true };
  let cursor = destData;
  let lastHeading: number | null = null;

  for (let i = 0; i < maxHops - 1; i++) {
    const links = (cursor.links ?? []).filter(
      (l): l is google.maps.StreetViewLink =>
        Boolean(l?.pano && typeof l.heading === 'number' && !visited[l.pano]),
    );
    if (links.length === 0) break;

    let chosen = links[0];
    if (lastHeading !== null) {
      let bestDiff = Infinity;
      for (const l of links) {
        const d = Math.abs(normalizeDelta(lastHeading, l.heading!));
        if (d < bestDiff) {
          bestDiff = d;
          chosen = l;
        }
      }
      if (bestDiff > 85) break; // avoid sharp unrelated turns
    }

    lastHeading = chosen.heading!;
    visited[chosen.pano!] = true;
    try {
      const nextRes = await sv.getPanorama({ pano: chosen.pano! });
      const nl = nextRes?.data?.location;
      if (!nl?.pano || !nl.latLng) break;
      backward.push({
        pano: nl.pano,
        location: { lat: nl.latLng.lat(), lng: nl.latLng.lng() },
        description: nl.description || '',
      });
      cursor = nextRes.data;
    } catch {
      break;
    }
  }

  const ordered = backward.reverse();
  return ordered.map((node, idx) => {
    const next = ordered[idx + 1];
    const target = next ? next.location : destCoord;
    const heading = geometryLib.spherical.computeHeading(
      new google.maps.LatLng(node.location.lat, node.location.lng),
      new google.maps.LatLng(target.lat, target.lng),
    );
    return {
      ...node,
      headingToNext: (heading + 360) % 360,
    };
  });
}

/**
 * Walks real connected Street View links forward from a starting point toward
 * a destination (e.g., Kathmandu landmark toward Tribhuvan Airport).
 */
async function buildForwardRoute(
  sv: google.maps.StreetViewService,
  geometryLib: google.maps.GeometryLibrary,
  startData: google.maps.StreetViewPanoramaData,
  targetCoord: LatLngPoint,
  maxHops: number,
): Promise<RouteStep[]> {
  const startLoc = startData.location!;
  const raw: Array<{ pano: string; location: LatLngPoint; description: string }> = [
    {
      pano: startLoc.pano!,
      location: { lat: startLoc.latLng!.lat(), lng: startLoc.latLng!.lng() },
      description: startLoc.description || '',
    },
  ];
  const visited: Record<string, boolean> = { [startLoc.pano!]: true };
  let cursor = startData;
  let prevHeading: number | null = null;

  for (let i = 0; i < maxHops - 1; i++) {
    const curLatLng = cursor.location!.latLng!;
    const distToTarget = geometryLib.spherical.computeDistanceBetween(
      curLatLng,
      new google.maps.LatLng(targetCoord.lat, targetCoord.lng),
    );
    if (distToTarget < 120) break;

    const bearingToTarget = geometryLib.spherical.computeHeading(
      curLatLng,
      new google.maps.LatLng(targetCoord.lat, targetCoord.lng),
    );
    const links = (cursor.links ?? []).filter(
      (l): l is google.maps.StreetViewLink =>
        Boolean(l?.pano && typeof l.heading === 'number' && !visited[l.pano]),
    );
    if (links.length === 0) break;

    let chosen = links[0];
    let bestScore = Infinity;
    for (const l of links) {
      const targetDiff = Math.abs(normalizeDelta(bearingToTarget, l.heading!));
      const contDiff = prevHeading === null ? 0 : Math.abs(normalizeDelta(prevHeading, l.heading!));
      const score = targetDiff * 0.7 + contDiff * 0.3;
      if (score < bestScore) {
        bestScore = score;
        chosen = l;
      }
    }

    prevHeading = chosen.heading!;
    visited[chosen.pano!] = true;
    try {
      const nextRes = await sv.getPanorama({ pano: chosen.pano! });
      const nl = nextRes?.data?.location;
      if (!nl?.pano || !nl.latLng) break;
      raw.push({
        pano: nl.pano,
        location: { lat: nl.latLng.lat(), lng: nl.latLng.lng() },
        description: nl.description || '',
      });
      cursor = nextRes.data;
    } catch {
      break;
    }
  }

  return raw.map((node, idx) => {
    const next = raw[idx + 1];
    const target = next ? next.location : targetCoord;
    const heading = geometryLib.spherical.computeHeading(
      new google.maps.LatLng(node.location.lat, node.location.lng),
      new google.maps.LatLng(target.lat, target.lng),
    );
    return {
      ...node,
      headingToNext: (heading + 360) % 360,
    };
  });
}

export function StreetViewExperience({
  mode,
  active,
  paused = false,
  onTogglePause,
  onContinue,
  onContinueLabel,
  bottomOffsetClass = 'bottom-[104px]',
}: StreetViewExperienceProps) {
  const streetViewLib = useMapsLibrary('streetView');
  const placesLib = useMapsLibrary('places');
  const geometryLib = useMapsLibrary('geometry');

  const panoContainerRef = useRef<HTMLDivElement | null>(null);
  const panoramaRef = useRef<google.maps.StreetViewPanorama | null>(null);
  const svServiceRef = useRef<google.maps.StreetViewService | null>(null);
  const lastFetchedKeyRef = useRef<string | null>(null);
  const onContinueRef = useRef(onContinue);
  onContinueRef.current = onContinue;

  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [coverageStatus, setCoverageStatus] = useState<'exact' | 'nearest' | 'unavailable'>('exact');
  const [distanceMeters, setDistanceMeters] = useState(0);
  const [currentDesc, setCurrentDesc] = useState('');
  const [route, setRoute] = useState<RouteStep[]>([]);
  const [stepIdx, setStepIdx] = useState(0);
  const [stepProgress, setStepProgress] = useState(0);
  const [veilOpacity, setVeilOpacity] = useState(0);
  const [arrived, setArrived] = useState(false);
  const [localPaused, setLocalPaused] = useState(false);
  const [indoorAvailable, setIndoorAvailable] = useState(false);
  const [replaySeed, setReplaySeed] = useState(0);

  const isPaused = paused || localPaused;

  // Create standalone non-manual StreetViewPanorama (retains official address, logo, copyright)
  useEffect(() => {
    if (!streetViewLib || !panoContainerRef.current) return;
    if (!svServiceRef.current) {
      svServiceRef.current = new streetViewLib.StreetViewService();
    }
    if (!panoramaRef.current) {
      panoramaRef.current = new streetViewLib.StreetViewPanorama(panoContainerRef.current, {
        addressControl: true,
        addressControlOptions: {
          position: google.maps.ControlPosition.TOP_LEFT,
        },
        linksControl: false,
        panControl: false,
        zoomControl: false,
        clickToGo: false,
        scrollwheel: false,
        disableDoubleClickZoom: true,
        showRoadLabels: true,
        enableCloseButton: false,
        fullscreenControl: false,
        motionTracking: false,
        motionTrackingControl: false,
        visible: false,
      });
    }
  }, [streetViewLib]);

  // Build real connected Street View route once per mode
  const requestKey = `${mode}:auto`;
  useEffect(() => {
    if (!active || !streetViewLib || !placesLib || !geometryLib || !panoramaRef.current || !svServiceRef.current) {
      return;
    }
    if (lastFetchedKeyRef.current === requestKey) return;

    let cancelled = false;
    setLoading(true);
    setErrorMsg(null);
    setArrived(false);
    setStepIdx(0);
    setStepProgress(0);
    setVeilOpacity(0);

    const run = async () => {
      try {
        const sv = svServiceRef.current!;
        const pano = panoramaRef.current!;

        if (mode === 'kathmandu') {
          const [startPlace, airportPlace] = await Promise.all([
            resolvePlace(placesLib, KATHMANDU_START_QUERY, 'np'),
            resolvePlace(placesLib, KATHMANDU_TARGET_QUERY, 'np'),
          ]);
          if (cancelled) return;
          if (!airportPlace) {
            setCoverageStatus('unavailable');
            setErrorMsg('Google Maps could not locate Tribhuvan International Airport.');
            lastFetchedKeyRef.current = requestKey;
            setLoading(false);
            return;
          }

          // Prefer starting along the real road near Pashupatinath leading toward Tribhuvan Airport
          let found = startPlace
            ? await findNearestPanorama(sv, startPlace.location, [120, 400, 900], google.maps.StreetViewSource.OUTDOOR)
            : null;
          if (!found) {
            found = await findNearestPanorama(sv, airportPlace.location, [150, 500, 1200], google.maps.StreetViewSource.OUTDOOR);
          }
          if (cancelled) return;
          if (!found) {
            setCoverageStatus('unavailable');
            setErrorMsg('No official Street View coverage is currently available along this Kathmandu route.');
            lastFetchedKeyRef.current = requestKey;
            setLoading(false);
            return;
          }

          const builtRoute = await buildForwardRoute(
            sv,
            geometryLib,
            found.data,
            airportPlace.location,
            MAX_KTM_HOPS,
          );
          if (cancelled) return;
          const distM = Math.round(
            geometryLib.spherical.computeDistanceBetween(
              found.data.location!.latLng!,
              new google.maps.LatLng(
                (startPlace ?? airportPlace).location.lat,
                (startPlace ?? airportPlace).location.lng,
              ),
            ),
          );
          setDistanceMeters(distM);
          setCoverageStatus(distM <= 50 && found.radiusUsed <= 120 ? 'exact' : 'nearest');
          setRoute(builtRoute);

          const first = builtRoute[0];
          pano.setPano(first.pano);
          pano.setPov({ heading: first.headingToNext, pitch: 2 });
          pano.setZoom(0.25);
          pano.setVisible(true);
          setCurrentDesc(first.description || 'Kathmandu, Nepal');
        } else {
          const destPlace = await resolvePlace(placesLib, VERMILLION_DEST_QUERY, 'us');
          if (cancelled) return;
          if (!destPlace) {
            setCoverageStatus('unavailable');
            setErrorMsg('Google Maps could not locate the Vermillion destination address.');
            lastFetchedKeyRef.current = requestKey;
            setLoading(false);
            return;
          }

          const found = await findNearestPanorama(
            sv,
            destPlace.location,
            [60, 180, 500],
            google.maps.StreetViewSource.OUTDOOR,
          );
          if (cancelled) return;
          if (!found) {
            setCoverageStatus('unavailable');
            setErrorMsg('Official Street View coverage is not available near the destination address.');
            lastFetchedKeyRef.current = requestKey;
            setLoading(false);
            return;
          }

          const distM = Math.round(
            geometryLib.spherical.computeDistanceBetween(
              found.data.location!.latLng!,
              new google.maps.LatLng(destPlace.location.lat, destPlace.location.lng),
            ),
          );
          setDistanceMeters(distM);
          setCoverageStatus(distM <= 35 && found.radiusUsed <= 80 ? 'exact' : 'nearest');

          // Check published indoor Street View honestly
          let hasIndoor = false;
          try {
            const indoorRes = await sv.getPanorama({
              location: destPlace.location,
              radius: 25,
              source: google.maps.StreetViewSource.DEFAULT,
            });
            const inPano = indoorRes?.data?.location?.pano;
            if (inPano && inPano !== found.data.location?.pano && (indoorRes.data.links?.length ?? 0) <= 1) {
              hasIndoor = true;
            }
          } catch {
            hasIndoor = false;
          }
          setIndoorAvailable(hasIndoor);

          const builtRoute = await buildApproachChain(
            sv,
            geometryLib,
            found.data,
            destPlace.location,
            MAX_VERMILLION_HOPS,
          );
          if (cancelled) return;
          setRoute(builtRoute);

          const first = builtRoute[0];
          pano.setPano(first.pano);
          pano.setPov({ heading: first.headingToNext, pitch: 2 });
          pano.setZoom(0.25);
          pano.setVisible(true);
          setCurrentDesc(first.description || destPlace.address);
        }

        lastFetchedKeyRef.current = requestKey;
      } catch (err) {
        if (!cancelled) {
          setCoverageStatus('unavailable');
          setErrorMsg('Unable to load official Google Street View right now.');
          reportQuotaIfNeeded(err);
          lastFetchedKeyRef.current = requestKey;
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void run();
    return () => {
      cancelled = true;
    };
  }, [active, mode, requestKey, streetViewLib, placesLib, geometryLib]);

  // Automatic 60fps Cinematic Road Director (dolly zoom + heading glide + crossfade)
  const stepIdxRef = useRef(0);
  stepIdxRef.current = stepIdx;

  useEffect(() => {
    if (!active || loading || coverageStatus === 'unavailable' || route.length === 0 || isPaused || arrived) {
      return;
    }
    const pano = panoramaRef.current;
    if (!pano) return;

    let rafId = 0;
    let currentIdx = Math.min(stepIdxRef.current, route.length - 1);
    let hopStartTime = performance.now();
    let swapped = false;
    let fromHeading = route[currentIdx].headingToNext;
    let autoContinueTimer: number | null = null;

    const cur = route[currentIdx];
    if (pano.getPano() !== cur.pano) {
      pano.setPano(cur.pano);
      pano.setPov({ heading: cur.headingToNext, pitch: 2 });
      pano.setZoom(0.25);
      setCurrentDesc(cur.description);
    }

    const frame = (now: number) => {
      const elapsed = now - hopStartTime;
      const t = Math.min(1, elapsed / HOP_DURATION_MS);
      const eased = easeInOutQuad(t);
      const step = route[currentIdx];
      const nextStep = route[currentIdx + 1];
      const isLast = !nextStep;

      // Gentle forward dolly zoom mimicking driving along the real street
      const zoom = isLast ? 0.35 + eased * 0.9 : 0.25 + eased * 1.05;
      // Subtle scenic drift (+/- 5.5 deg) on mid-street segments so buildings/trees feel alive
      const scenicDrift = isLast ? 0 : Math.sin(t * Math.PI) * (currentIdx % 2 === 0 ? 5.5 : -5.5);
      const targetHeading = nextStep ? nextStep.headingToNext : step.headingToNext;
      const heading = lerpAngle(fromHeading, targetHeading, eased * 0.55) + scenicDrift;
      const pitch = isLast ? 2 + eased * 4.5 : 1.5 + Math.sin(t * Math.PI) * 1.8;

      pano.setPov({ heading, pitch });
      pano.setZoom(zoom);
      setStepProgress((currentIdx + t) / Math.max(1, route.length));

      // Smooth cinematic veil crossfade right before advancing to next connected panorama
      if (!isLast && t > 0.84) {
        setVeilOpacity(((t - 0.84) / 0.16) * 0.58);
      } else if (t < 0.14 && currentIdx > 0) {
        setVeilOpacity((1 - t / 0.14) * 0.58);
      } else {
        setVeilOpacity(0);
      }

      if (t >= 1 && !swapped) {
        swapped = true;
        if (isLast) {
          setVeilOpacity(0);
          setArrived(true);
          setStepProgress(1);
          // Hold final frame, then smoothly continue Kathmandu → 3D Tribhuvan Airport automatically
          if (mode === 'kathmandu') {
            autoContinueTimer = window.setTimeout(() => {
              onContinueRef.current();
            }, 2200);
          }
          return;
        }
        currentIdx += 1;
        stepIdxRef.current = currentIdx;
        fromHeading = step.headingToNext;
        const next = route[currentIdx];
        pano.setPano(next.pano);
        pano.setPov({ heading: next.headingToNext, pitch: 2 });
        pano.setZoom(0.25);
        setStepIdx(currentIdx);
        if (next.description) setCurrentDesc(next.description);
        hopStartTime = performance.now();
        swapped = false;
      }

      rafId = window.requestAnimationFrame(frame);
    };

    rafId = window.requestAnimationFrame(frame);
    return () => {
      window.cancelAnimationFrame(rafId);
      if (autoContinueTimer !== null) window.clearTimeout(autoContinueTimer);
    };
  }, [active, loading, coverageStatus, route, isPaused, arrived, mode, replaySeed]);

  const handleReplayDrive = useCallback(() => {
    if (!route.length || !panoramaRef.current) return;
    const first = route[0];
    panoramaRef.current.setPano(first.pano);
    panoramaRef.current.setPov({ heading: first.headingToNext, pitch: 2 });
    panoramaRef.current.setZoom(0.25);
    setStepIdx(0);
    setStepProgress(0);
    setArrived(false);
    setLocalPaused(false);
    setVeilOpacity(0);
    setReplaySeed((s) => s + 1);
  }, [route]);

  const handleTogglePlay = () => {
    if (onTogglePause) {
      onTogglePause();
    } else {
      setLocalPaused((p) => !p);
    }
  };

  const titleText =
    mode === 'kathmandu'
      ? 'KATHMANDU → TRIBHUVAN AIRPORT'
      : 'VERMILLION — 208 E CHERRY STREET';

  const subtitleText =
    mode === 'kathmandu'
      ? arrived
        ? 'Arriving at Tribhuvan International Airport…'
        : 'Guided automatic drive along connected Kathmandu streets'
      : arrived
        ? indoorAvailable
          ? 'Arrived at closest verified panorama · Indoor view detected'
          : 'Arrived at closest verified view · Separate cinematic entrance ahead'
        : 'Guided automatic drive along East Cherry Street';

  return (
    <div
      className={`fixed top-0 inset-x-0 ${bottomOffsetClass} z-[15] transition-opacity duration-700 ${
        active ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
      }`}
    >
      {/* Official Google Street View Panorama (non-manual guided cinematic camera) */}
      <div
        ref={panoContainerRef}
        className="w-full h-full bg-[#090f1d] pointer-events-none"
        aria-label={
          mode === 'kathmandu'
            ? 'Automatic guided Google Street View drive through Kathmandu, Nepal'
            : 'Automatic guided Google Street View arrival in Vermillion, South Dakota'
        }
      />

      {/* Smooth Cinema Crossfade Veil Between Connected Street View Panoramas */}
      <div
        className="pointer-events-none absolute inset-0 bg-[#050911] transition-opacity duration-150"
        style={{ opacity: veilOpacity }}
      />

      {/* Loading Indicator */}
      {loading && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#070c17]/90 text-slate-100 pointer-events-none">
          <Loader2 className="w-7 h-7 animate-spin text-amber-300" />
          <p className="mt-3 text-xs font-medium tracking-[0.18em] uppercase text-amber-200/90">
            Preparing guided Google Street View route…
          </p>
        </div>
      )}

      {/* Honest Coverage Unavailable Notice */}
      {!loading && coverageStatus === 'unavailable' && (
        <div className="relative flex h-full w-full flex-col overflow-y-auto bg-[#070c17]/94 px-6 pt-28 pb-44 text-center">
          <div className="mx-auto flex max-w-md flex-1 flex-col items-center justify-center gap-4">
            <MapPin className="w-8 h-8 shrink-0 text-amber-300" />
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-white">
              Street View Coverage Unavailable
            </h2>
            <p className="text-sm text-slate-300 leading-relaxed">{errorMsg}</p>
            <button
              type="button"
              onClick={onContinue}
              className="mt-2 flex items-center gap-2 rounded-lg bg-amber-300 px-5 py-2.5 text-sm font-semibold text-[#111521] hover:bg-amber-200 transition-colors"
            >
              {onContinueLabel || (mode === 'kathmandu' ? 'Continue to Airport' : 'Approach Front Door')}
              <ArrowRight className="w-4 h-4 shrink-0" />
            </button>
          </div>
        </div>
      )}

      {/* Minimal Cinematic Guided Route HUD (keeps Google logo, address & copyright unobstructed) */}
      {!loading && coverageStatus !== 'unavailable' && (
        <div className="absolute top-[78px] sm:top-[84px] right-4 sm:right-6 z-20 flex flex-col items-end gap-2 max-w-[min(360px,90vw)]">
          <div className="w-full rounded-lg bg-[#070c17]/90 border border-white/16 px-3.5 py-2.5 text-right shadow-xl">
            <p className="text-[10px] font-semibold tracking-[0.18em] uppercase text-amber-200/95">
              {arrived ? 'Arrival Complete' : isPaused ? 'Guided Drive Paused' : 'Auto Cinematic Drive'}
            </p>
            <p className="mt-0.5 font-display text-base sm:text-lg font-semibold tracking-[0.04em] text-white leading-snug">
              {titleText}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-300">{subtitleText}</p>
            {coverageStatus === 'nearest' && (
              <p className="mt-1 text-[10px] font-medium text-amber-200/90">
                Nearest verified panorama · ~{distanceMeters} m from queried point
              </p>
            )}
            {currentDesc && (
              <p className="mt-0.5 text-[10px] text-slate-400 truncate">{currentDesc}</p>
            )}
            <div className="mt-2 h-1 w-full rounded-full bg-white/12 overflow-hidden">
              <div
                className="h-full bg-amber-300 transition-[width] duration-150"
                style={{ width: `${Math.min(100, Math.round(stepProgress * 100))}%` }}
              />
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {arrived ? (
              <button
                type="button"
                onClick={handleReplayDrive}
                className="flex items-center gap-1.5 rounded-lg bg-[#070c17]/90 border border-white/18 px-3 py-2 text-[11px] font-medium text-slate-100 hover:bg-[#141f36] transition-colors"
              >
                <Play className="w-3.5 h-3.5 text-amber-300 fill-current" />
                Replay Drive
              </button>
            ) : (
              <button
                type="button"
                onClick={handleTogglePlay}
                className="flex items-center gap-1.5 rounded-lg bg-[#070c17]/90 border border-white/18 px-3 py-2 text-[11px] font-medium text-slate-100 hover:bg-[#141f36] transition-colors"
              >
                {isPaused ? (
                  <>
                    <Play className="w-3.5 h-3.5 text-amber-300 fill-current" />
                    Resume
                  </>
                ) : (
                  <>
                    <Pause className="w-3.5 h-3.5 text-amber-300" />
                    Pause
                  </>
                )}
              </button>
            )}

            <button
              type="button"
              onClick={onContinue}
              className="flex items-center gap-1.5 rounded-lg bg-amber-300 px-3.5 py-2 text-[11px] sm:text-xs font-semibold text-[#111521] hover:bg-amber-200 transition-colors shadow-lg"
            >
              {mode === 'vermillion' ? (
                <DoorOpen className="w-3.5 h-3.5" />
              ) : (
                <ArrowRight className="w-3.5 h-3.5" />
              )}
              {onContinueLabel ||
                (mode === 'kathmandu' ? 'Enter Airport' : 'Approach Front Door')}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
