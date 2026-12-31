import { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Clock,
  Compass,
  Gauge,
  MapPin,
  Navigation,
  Plane,
  RotateCcw,
  Users,
} from 'lucide-react';
import { RouteCoord, SimulatedFlightState, formatDurationCompact } from '../data/flightSimulation';

interface FlightInfoPanelProps {
  state: SimulatedFlightState;
  onRestartFlight: () => void;
  onJumpFlightPhase: (phase: 'takeoff' | 'cruise' | 'landing') => void;
}

const MAP_W = 300;
const MAP_H = 128;

function projectToSvg(coord: RouteCoord, bounds: SimulatedFlightState['mapBounds']): { x: number; y: number } {
  const { minLat, maxLat, minLng, maxLng } = bounds;
  const x = ((coord.lng - minLng) / (maxLng - minLng)) * MAP_W;
  const y = ((maxLat - coord.lat) / (maxLat - minLat)) * MAP_H;
  return { x, y };
}

function toPolylinePoints(coords: RouteCoord[], bounds: SimulatedFlightState['mapBounds']): string {
  return coords
    .map((c) => {
      const p = projectToSvg(c, bounds);
      return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
    })
    .join(' ');
}

function statusTone(status: SimulatedFlightState['status']): string {
  switch (status) {
    case 'TAKEOFF':
    case 'CLIMBING':
      return 'text-amber-200 border-amber-300/35 bg-amber-300/12';
    case 'CRUISING':
      return 'text-sky-200 border-sky-300/35 bg-sky-300/12';
    case 'DESCENDING':
    case 'APPROACH':
      return 'text-amber-200 border-amber-300/35 bg-amber-300/12';
    case 'LANDING':
      return 'text-emerald-200 border-emerald-300/35 bg-emerald-300/12';
    default:
      return 'text-slate-200 border-white/20 bg-white/8';
  }
}

export function FlightInfoPanel({
  state,
  onRestartFlight,
  onJumpFlightPhase,
}: FlightInfoPanelProps) {
  const [expanded, setExpanded] = useState(true);

  const originPt = projectToSvg(state.originCoord, state.mapBounds);
  const destPt = projectToSvg(state.destCoord, state.mapBounds);
  const planePt = projectToSvg({ lat: state.lat, lng: state.lng }, state.mapBounds);

  // Rotate the plane icon along its visual tangent on the equirectangular projection
  const nextSample =
    state.remainingPoints.length > 1
      ? state.remainingPoints[Math.min(2, state.remainingPoints.length - 1)]
      : state.destCoord;
  const prevSample =
    state.completedPoints.length > 1
      ? state.completedPoints[Math.max(0, state.completedPoints.length - 3)]
      : state.originCoord;
  const nextSvg = projectToSvg(nextSample, state.mapBounds);
  const prevSvg = projectToSvg(prevSample, state.mapBounds);
  const visualAngleDeg =
    (Math.atan2(nextSvg.y - prevSvg.y, nextSvg.x - prevSvg.x) * 180) / Math.PI + 90;

  return (
    <aside
      aria-label="Simulated flight information display"
      className="fixed top-[76px] sm:top-[82px] right-4 sm:right-7 z-20 w-[min(336px,92vw)] pointer-events-auto"
    >
      <div className="rounded-xl bg-[#070d1a]/92 border border-white/15 shadow-2xl overflow-hidden text-slate-100">
        {/* Top Airline Strip */}
        <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 border-b border-white/10 bg-[#0b1325]/95">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs font-bold tracking-wider text-white truncate">
                {state.flightNumber}
              </span>
              <span
                className={`rounded border px-1.5 py-0.5 text-[9px] font-semibold tracking-[0.12em] ${statusTone(
                  state.status,
                )}`}
              >
                {state.status}
              </span>
            </div>
            <p className="mt-0.5 text-[10px] tracking-[0.09em] text-amber-200/85 uppercase">
              Simulated · Historical Route · Not Live
            </p>
          </div>
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            aria-label={expanded ? 'Collapse flight info panel' : 'Expand flight info panel'}
            className="flex items-center gap-1 rounded-md border border-white/12 bg-white/5 px-2 py-1 text-[10px] font-medium text-slate-200 hover:bg-white/12 transition-colors shrink-0"
          >
            {expanded ? (
              <>
                Hide <ChevronUp className="w-3 h-3" />
              </>
            ) : (
              <>
                Info <ChevronDown className="w-3 h-3" />
              </>
            )}
          </button>
        </div>

        {/* Always-Visible Route Strip */}
        <div className="px-3.5 py-2 flex items-center justify-between gap-2 border-b border-white/8 text-[11px]">
          <div className="flex items-center gap-1.5 font-mono font-semibold text-white">
            <span>{state.originCode}</span>
            <span className="text-amber-300">→</span>
            <span>{state.destCode}</span>
          </div>
          <div className="font-mono tabular-nums text-[10px] text-slate-300">
            {state.altitudeFt.toLocaleString()} ft · {state.speedKmh} km/h
          </div>
        </div>

        {expanded && (
          <div className="px-3.5 py-3 space-y-3">
            {/* Animated Synchronized Great-Circle Flight Map */}
            <div className="rounded-lg bg-[#050a15] border border-white/10 p-2">
              <div className="flex items-center justify-between text-[9px] uppercase tracking-[0.14em] text-slate-400 mb-1">
                <span>Live Simulated Route Map</span>
                <span className="font-mono text-amber-200">
                  {Math.round(state.routeProgress * 100)}%
                </span>
              </div>
              <svg
                viewBox={`0 0 ${MAP_W} ${MAP_H}`}
                className="w-full h-[108px] rounded bg-[#081226] overflow-visible"
                role="img"
                aria-label={`Simulated flight map from ${state.originCity} to ${state.destCity}`}
              >
                {/* Subtle latitude / longitude graticule */}
                {[0.25, 0.5, 0.75].map((f) => (
                  <g key={f} opacity="0.14">
                    <line
                      x1="0"
                      y1={MAP_H * f}
                      x2={MAP_W}
                      y2={MAP_H * f}
                      stroke="#94a3b8"
                      strokeWidth="0.6"
                      strokeDasharray="2 3"
                    />
                    <line
                      x1={MAP_W * f}
                      y1="0"
                      x2={MAP_W * f}
                      y2={MAP_H}
                      stroke="#94a3b8"
                      strokeWidth="0.6"
                      strokeDasharray="2 3"
                    />
                  </g>
                ))}

                {/* Full planned remaining route (dashed) */}
                <polyline
                  fill="none"
                  stroke="#64748b"
                  strokeWidth="1.4"
                  strokeDasharray="4 3"
                  points={toPolylinePoints(state.remainingPoints, state.mapBounds)}
                />

                {/* Completed route segment (warm amber) */}
                <polyline
                  fill="none"
                  stroke="#f5c45f"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  points={toPolylinePoints(state.completedPoints, state.mapBounds)}
                />

                {/* Geographical landmarks along the corridor */}
                {state.landmarks.map((lm) => {
                  const pt = projectToSvg({ lat: lm.lat, lng: lm.lng }, state.mapBounds);
                  const reached = state.routeProgress >= lm.progressAt - 0.04;
                  const clampX = Math.max(22, Math.min(MAP_W - 22, pt.x));
                  const labelY = pt.y > MAP_H * 0.72 ? pt.y - 7 : pt.y + 11;
                  return (
                    <g key={lm.id}>
                      <circle
                        cx={pt.x}
                        cy={pt.y}
                        r="2.1"
                        fill={reached ? '#93c5fd' : '#475569'}
                      />
                      <text
                        x={clampX}
                        y={labelY}
                        textAnchor="middle"
                        fontSize="7.2"
                        fill={reached ? '#e2e8f0' : '#94a3b8'}
                        fontFamily="ui-monospace, SFMono-Regular, monospace"
                      >
                        {lm.shortLabel}
                      </text>
                    </g>
                  );
                })}

                {/* Origin Airport */}
                <circle cx={originPt.x} cy={originPt.y} r="3.6" fill="#0f172a" stroke="#f5c45f" strokeWidth="1.6" />
                <text
                  x={Math.max(18, Math.min(MAP_W - 18, originPt.x))}
                  y={originPt.y < 16 ? originPt.y + 13 : originPt.y - 7}
                  textAnchor="middle"
                  fontSize="8.5"
                  fontWeight="700"
                  fill="#fde68a"
                  fontFamily="ui-monospace, SFMono-Regular, monospace"
                >
                  {state.originCode}
                </text>

                {/* Destination Airport */}
                <circle cx={destPt.x} cy={destPt.y} r="3.6" fill="#0f172a" stroke="#38bdf8" strokeWidth="1.6" />
                <text
                  x={Math.max(18, Math.min(MAP_W - 18, destPt.x))}
                  y={destPt.y < 16 ? destPt.y + 13 : destPt.y - 7}
                  textAnchor="middle"
                  fontSize="8.5"
                  fontWeight="700"
                  fill="#bae6fd"
                  fontFamily="ui-monospace, SFMono-Regular, monospace"
                >
                  {state.destCode}
                </text>

                {/* Moving Synchronized Aircraft Icon */}
                <g transform={`translate(${planePt.x.toFixed(1)}, ${planePt.y.toFixed(1)}) rotate(${visualAngleDeg.toFixed(1)})`}>
                  <path
                    d="M0,-6.2 L1.4,-1.2 L6.0,1.4 L6.0,2.7 L1.4,1.3 L1.1,4.6 L2.9,5.8 L2.9,6.8 L0,5.8 L-2.9,6.8 L-2.9,5.8 L-1.1,4.6 L-1.4,1.3 L-6.0,2.7 L-6.0,1.4 L-1.4,-1.2 Z"
                    fill="#fff7db"
                    stroke="#0f172a"
                    strokeWidth="0.6"
                  />
                </g>
              </svg>
            </div>

            {/* Primary Airline Telemetry Grid */}
            <div className="grid grid-cols-2 gap-2 font-mono tabular-nums">
              <div className="rounded-lg bg-white/[0.04] border border-white/8 px-2.5 py-2">
                <div className="flex items-center gap-1 text-[9px] font-sans uppercase tracking-[0.12em] text-slate-400">
                  <Plane className="w-2.5 h-2.5 text-amber-300" />
                  Altitude
                </div>
                <div className="mt-0.5 text-xs font-semibold text-white">
                  {state.altitudeFt.toLocaleString()} ft
                </div>
                <div className="text-[10px] text-slate-400">
                  {state.altitudeM.toLocaleString()} m
                </div>
              </div>

              <div className="rounded-lg bg-white/[0.04] border border-white/8 px-2.5 py-2">
                <div className="flex items-center gap-1 text-[9px] font-sans uppercase tracking-[0.12em] text-slate-400">
                  <Gauge className="w-2.5 h-2.5 text-amber-300" />
                  Speed
                </div>
                <div className="mt-0.5 text-xs font-semibold text-white">
                  {state.speedKmh} km/h
                </div>
                <div className="text-[10px] text-slate-400">{state.speedKt} kt</div>
              </div>

              <div className="rounded-lg bg-white/[0.04] border border-white/8 px-2.5 py-2">
                <div className="flex items-center gap-1 text-[9px] font-sans uppercase tracking-[0.12em] text-slate-400">
                  <Clock className="w-2.5 h-2.5 text-sky-300" />
                  ETA · {state.destTzLabel}
                </div>
                <div className="mt-0.5 text-xs font-semibold text-white">
                  {state.etaLocalClock}
                </div>
                <div className="text-[10px] text-slate-400">
                  Rem {formatDurationCompact(state.remainingMin)} · Elap {formatDurationCompact(state.elapsedMin)}
                </div>
              </div>

              <div className="rounded-lg bg-white/[0.04] border border-white/8 px-2.5 py-2">
                <div className="flex items-center gap-1 text-[9px] font-sans uppercase tracking-[0.12em] text-slate-400">
                  <Compass className="w-2.5 h-2.5 text-sky-300" />
                  Distance · Hdg
                </div>
                <div className="mt-0.5 text-xs font-semibold text-white">
                  {state.distanceRemainingKm.toLocaleString()} km
                </div>
                <div className="text-[10px] text-slate-400">
                  {String(state.headingDeg).padStart(3, '0')}° {state.compassDir} · {state.distanceRemainingNm} nm
                </div>
              </div>
            </div>

            {/* Position, Next Destination & Waypoint */}
            <div className="space-y-1.5 text-[11px] border-t border-white/10 pt-2.5">
              <div className="flex items-start gap-2">
                <MapPin className="w-3.5 h-3.5 text-amber-300 shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <span className="text-[9px] uppercase tracking-[0.12em] text-slate-400 block">
                    Current Simulated Location
                  </span>
                  <span className="text-slate-100 leading-snug block truncate">
                    {state.locationLabel}
                  </span>
                  <span className="text-[10px] text-slate-400 leading-snug block">
                    {state.nearestLandmark}
                  </span>
                </div>
              </div>

              <div className="flex items-start gap-2">
                <Navigation className="w-3.5 h-3.5 text-sky-300 shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <span className="text-[9px] uppercase tracking-[0.12em] text-slate-400 block">
                    Next Destination · Waypoint
                  </span>
                  <span className="text-slate-100 block truncate">
                    {state.destName} ({state.destCode})
                  </span>
                  <span className="text-[10px] text-slate-400 block truncate">
                    {state.nextWaypoint} · Gear {state.gearDown ? 'Down' : 'Retracted'}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2 text-[10px] text-slate-400 pt-0.5">
                <Users className="w-3 h-3 shrink-0 text-slate-500" />
                <span>{state.passengerStatus}</span>
              </div>
            </div>

            {/* Quick Phase Jumps & Replay */}
            <div className="flex items-center justify-between gap-2 border-t border-white/10 pt-2 text-[10px] uppercase tracking-wider font-medium">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onJumpFlightPhase('takeoff')}
                  className="text-slate-300 hover:text-amber-200 transition-colors"
                >
                  Takeoff
                </button>
                <span aria-hidden="true" className="text-white/25">
                  ·
                </span>
                <button
                  type="button"
                  onClick={() => onJumpFlightPhase('cruise')}
                  className="text-slate-300 hover:text-amber-200 transition-colors"
                >
                  Cruise
                </button>
                <span aria-hidden="true" className="text-white/25">
                  ·
                </span>
                <button
                  type="button"
                  onClick={() => onJumpFlightPhase('landing')}
                  className="text-slate-300 hover:text-amber-200 transition-colors"
                >
                  Landing
                </button>
              </div>
              <button
                type="button"
                onClick={onRestartFlight}
                className="flex items-center gap-1 text-amber-300 hover:text-amber-200 transition-colors"
              >
                <RotateCcw className="w-3 h-3" />
                Replay
              </button>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
