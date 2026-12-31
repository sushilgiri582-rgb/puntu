import { ChapterId, FlightTelemetry } from '../types/journey';

export type FlightChapterId = 'flight-1' | 'flight-2' | 'flight-3';

export type FlightPhaseCode =
  | 'TAXIING'
  | 'TAKEOFF'
  | 'CLIMBING'
  | 'CRUISING'
  | 'DESCENDING'
  | 'APPROACH'
  | 'LANDING';

export interface RouteCoord {
  lat: number;
  lng: number;
}

export interface RouteLandmark {
  id: string;
  name: string;
  shortLabel: string;
  regionLabel: string;
  progressAt: number;
  lat: number;
  lng: number;
  distanceNote?: string;
  announcementText: string;
}

export interface FlightLegSimConfig {
  chapterId: FlightChapterId;
  flightNumber: string;
  airline: string;
  aircraft: string;
  originCode: string;
  originCity: string;
  originName: string;
  originCoord: RouteCoord;
  destCode: string;
  destCity: string;
  destName: string;
  destCoord: RouteCoord;
  destTimeZone: string;
  destTzLabel: string;
  /** Departure UTC epoch ms from the August 2025 historical reference itinerary. */
  departureEpochMs: number;
  totalDurationMin: number;
  totalDistanceKm: number;
  cruiseAltitudeFt: number;
  cruiseSpeedKmh: number;
  /** Optional verified count; null displays "Passenger manifest not available". */
  passengerCount: number | null;
  /** Map projection viewport bounds in degrees. */
  mapBounds: {
    minLat: number;
    maxLat: number;
    minLng: number;
    maxLng: number;
  };
  waypoints: Array<{ progressAt: number; name: string }>;
  landmarks: RouteLandmark[];
  comfortMessage: string;
}

export interface SimulatedFlightState {
  chapterId: FlightChapterId;
  flightNumber: string;
  airline: string;
  aircraft: string;
  originCode: string;
  originCity: string;
  originName: string;
  originCoord: RouteCoord;
  destCode: string;
  destCity: string;
  destName: string;
  destCoord: RouteCoord;
  status: FlightPhaseCode;
  phaseDetail: string;
  altitudeFt: number;
  altitudeM: number;
  speedKmh: number;
  speedKt: number;
  headingDeg: number;
  compassDir: string;
  gearDown: boolean;
  lat: number;
  lng: number;
  locationLabel: string;
  nearestLandmark: string;
  nextWaypoint: string;
  distanceCompletedKm: number;
  distanceRemainingKm: number;
  distanceRemainingNm: number;
  totalDistanceKm: number;
  elapsedMin: number;
  remainingMin: number;
  etaLocalClock: string;
  destTzLabel: string;
  progress: number;
  routeProgress: number;
  passengerStatus: string;
  routePoints: RouteCoord[];
  completedPoints: RouteCoord[];
  remainingPoints: RouteCoord[];
  landmarks: RouteLandmark[];
  mapBounds: FlightLegSimConfig['mapBounds'];
}

export interface FlightAnnouncementCue {
  key: string;
  speaker: string;
  role: 'captain' | 'crew' | 'pa';
  text: string;
}

const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;
const FT_TO_M = 0.3048;
const KM_TO_NM = 0.539957;
const KT_TO_KMH = 1.852;

export const FLIGHT_LEGS_SIM: Record<FlightChapterId, FlightLegSimConfig> = {
  'flight-1': {
    chapterId: 'flight-1',
    flightNumber: 'EK 2154 / FZ 574',
    airline: 'Emirates · operated by flydubai',
    aircraft: 'Boeing 737-800 (Winglets)',
    originCode: 'KTM',
    originCity: 'Kathmandu',
    originName: 'Tribhuvan International Airport',
    originCoord: { lat: 27.6966, lng: 85.3591 },
    destCode: 'DXB',
    destCity: 'Dubai',
    destName: 'Dubai International Airport',
    destCoord: { lat: 25.2532, lng: 55.3657 },
    destTimeZone: 'Asia/Dubai',
    destTzLabel: 'GST',
    // Tue 12 Aug 2025 23:55 NPT (+05:45) => 18:10 UTC
    departureEpochMs: Date.UTC(2025, 7, 12, 18, 10, 0),
    totalDurationMin: 285, // 4h 45m
    totalDistanceKm: 2990,
    cruiseAltitudeFt: 36000,
    cruiseSpeedKmh: 850,
    passengerCount: null,
    mapBounds: { minLat: 16, maxLat: 36, minLng: 48, maxLng: 92 },
    waypoints: [
      { progressAt: 0.0, name: 'KTM Departure SID' },
      { progressAt: 0.25, name: 'Himalayan Ridge Corridor' },
      { progressAt: 0.52, name: 'Northern Pakistan Airspace' },
      { progressAt: 0.78, name: 'Gulf of Oman Entry' },
      { progressAt: 0.92, name: 'DXB Arrival STAR' },
    ],
    landmarks: [
      {
        id: 'everest',
        name: 'Mount Everest & Himalayan Range',
        shortLabel: 'Himalayas',
        regionLabel: 'Himalayan Foothills · Nepal',
        progressAt: 0.14,
        lat: 27.9881,
        lng: 86.925,
        distanceNote: 'Visible north in the distance',
        announcementText:
          'Ladies and gentlemen, along our northern horizon in the distance, you may catch a glimpse of the Himalayan range and the Everest region as we climb westward toward Dubai.',
      },
      {
        id: 'karakoram',
        name: 'Northern Plains & Karakoram Horizon',
        shortLabel: 'Karakoram',
        regionLabel: 'Northern South Asia Corridor',
        progressAt: 0.42,
        lat: 31.5,
        lng: 74.3,
        announcementText:
          'We are now passing the northern plains corridor. Further north in the distance lie the peaks of the Karakoram range. Our simulated route continues smoothly west.',
      },
      {
        id: 'zagros',
        name: 'Iranian Plateau & Zagros Mountains',
        shortLabel: 'Zagros Mts',
        regionLabel: 'Iranian Plateau',
        progressAt: 0.68,
        lat: 28.8,
        lng: 61.5,
        announcementText:
          'From the flight deck, our simulated track is crossing near the Iranian Plateau and Zagros region ahead of the Persian Gulf. Thank you for flying comfortably with us.',
      },
      {
        id: 'dubai-approach',
        name: 'Persian Gulf & Dubai Airspace',
        shortLabel: 'Persian Gulf',
        regionLabel: 'Dubai Airspace · UAE',
        progressAt: 0.88,
        lat: 25.6,
        lng: 56.2,
        announcementText:
          'Ladies and gentlemen, we are entering Dubai airspace over the Persian Gulf and beginning our approach to Dubai International Airport, where we will connect to Chicago.',
      },
    ],
    comfortMessage:
      'For your comfort and safety, please keep your seatbelt fastened whenever seated and let our cabin crew know if we can assist you with anything during the flight.',
  },
  'flight-2': {
    chapterId: 'flight-2',
    flightNumber: 'EK 235',
    airline: 'Emirates',
    aircraft: 'Boeing 777-300ER',
    originCode: 'DXB',
    originCity: 'Dubai',
    originName: 'Dubai International Airport',
    originCoord: { lat: 25.2532, lng: 55.3657 },
    destCode: 'ORD',
    destCity: 'Chicago',
    destName: "O'Hare International Airport",
    destCoord: { lat: 41.9742, lng: -87.9073 },
    destTimeZone: 'America/Chicago',
    destTzLabel: 'CDT',
    // Wed 13 Aug 2025 09:55 GST (+04:00) => 05:55 UTC
    departureEpochMs: Date.UTC(2025, 7, 13, 5, 55, 0),
    totalDurationMin: 890, // 14h 50m
    totalDistanceKm: 11640,
    cruiseAltitudeFt: 38000,
    cruiseSpeedKmh: 915,
    passengerCount: null,
    mapBounds: { minLat: 16, maxLat: 82, minLng: -102, maxLng: 66 },
    waypoints: [
      { progressAt: 0.0, name: 'DXB Northbound Departure' },
      { progressAt: 0.22, name: 'Caucasus Corridor' },
      { progressAt: 0.44, name: 'Norwegian Sea Crossing' },
      { progressAt: 0.65, name: 'Greenland Polar Track' },
      { progressAt: 0.84, name: 'Northern Canada' },
      { progressAt: 0.94, name: 'Lake Michigan STAR' },
    ],
    landmarks: [
      {
        id: 'caspian',
        name: 'Persian Gulf & Caspian Corridor',
        shortLabel: 'Caspian',
        regionLabel: 'Caucasus & Caspian Corridor',
        progressAt: 0.16,
        lat: 40.4,
        lng: 49.8,
        announcementText:
          'We have cleared the Persian Gulf and are tracking northward toward the Caspian Sea corridor aboard Emirates flight EK 235 bound for Chicago.',
      },
      {
        id: 'europe',
        name: 'Northern Europe & North Atlantic',
        shortLabel: 'N. Europe',
        regionLabel: 'Scandinavia · North Atlantic',
        progressAt: 0.42,
        lat: 63.0,
        lng: 12.0,
        announcementText:
          'Ladies and gentlemen, our long-haul track is passing over Northern Europe before crossing the North Atlantic along the polar great-circle route.',
      },
      {
        id: 'greenland',
        name: 'Southern Greenland & Arctic Track',
        shortLabel: 'Greenland',
        regionLabel: 'Greenland · Arctic Circle',
        progressAt: 0.62,
        lat: 67.5,
        lng: -38.0,
        announcementText:
          'On this simulated polar route, we are gliding near Greenland before entering Canadian airspace toward the Great Lakes.',
      },
      {
        id: 'lake-michigan',
        name: 'Lake Michigan & Chicago Approach',
        shortLabel: 'Lake Michigan',
        regionLabel: 'Great Lakes · Illinois',
        progressAt: 0.89,
        lat: 42.3,
        lng: -87.4,
        announcementText:
          "Ladies and gentlemen, we are approaching Lake Michigan and Chicago O'Hare International Airport. Please remain seated with seatbelts fastened as we prepare for landing.",
      },
    ],
    comfortMessage:
      'We are settling into a smooth, comfortable cruise toward Chicago. Cabin lights will stay soft for rest, and our crew is available throughout the flight.',
  },
  'flight-3': {
    chapterId: 'flight-3',
    flightNumber: 'UA 2113',
    airline: 'United Airlines',
    aircraft: 'Boeing 737-800',
    originCode: 'ORD',
    originCity: 'Chicago',
    originName: "O'Hare International Airport",
    originCoord: { lat: 41.9742, lng: -87.9073 },
    destCode: 'FSD',
    destCity: 'Sioux Falls',
    destName: 'Sioux Falls Regional Airport',
    destCoord: { lat: 43.582, lng: -96.7419 },
    destTimeZone: 'America/Chicago',
    destTzLabel: 'CDT',
    // Wed 13 Aug 2025 20:08 CDT (-05:00) => 01:08 UTC (14 Aug)
    departureEpochMs: Date.UTC(2025, 7, 14, 1, 8, 0),
    totalDurationMin: 112, // 1h 52m
    totalDistanceKm: 745,
    cruiseAltitudeFt: 34000,
    cruiseSpeedKmh: 835,
    passengerCount: null,
    mapBounds: { minLat: 39, maxLat: 47, minLng: -99.5, maxLng: -85.5 },
    waypoints: [
      { progressAt: 0.0, name: 'ORD Westbound SID' },
      { progressAt: 0.36, name: 'Mississippi River Crossing' },
      { progressAt: 0.68, name: 'Northern Iowa Corridor' },
      { progressAt: 0.9, name: 'FSD Final Approach' },
    ],
    landmarks: [
      {
        id: 'mississippi',
        name: 'Mississippi River Crossing',
        shortLabel: 'Mississippi R.',
        regionLabel: 'Illinois & Iowa Border',
        progressAt: 0.34,
        lat: 42.5,
        lng: -90.66,
        announcementText:
          'We are crossing over the Mississippi River Valley as United flight UA 2113 continues west across the Midwest toward South Dakota.',
      },
      {
        id: 'midwest',
        name: 'Midwest Plains & Iowa',
        shortLabel: 'Iowa Plains',
        regionLabel: 'Northern Iowa Corridor',
        progressAt: 0.62,
        lat: 43.1,
        lng: -93.5,
        announcementText:
          'Our simulated flight is gliding smoothly across the open Midwest plains. We are making good progress on this final leg toward Sioux Falls.',
      },
      {
        id: 'sioux-falls',
        name: 'Sioux Falls, South Dakota',
        shortLabel: 'Sioux Falls',
        regionLabel: 'Southeastern South Dakota',
        progressAt: 0.87,
        lat: 43.55,
        lng: -96.73,
        announcementText:
          'Ladies and gentlemen, Sioux Falls and southeastern South Dakota lie just ahead. Welcome to the final stage of this journey home.',
      },
    ],
    comfortMessage:
      'Thank you for keeping your seatbelt fastened while seated. This final flight to Sioux Falls is short and smooth, and our crew is happy to assist you.',
  },
};

export function isFlightChapterId(id: ChapterId): id is FlightChapterId {
  return id === 'flight-1' || id === 'flight-2' || id === 'flight-3';
}

function toVec(c: RouteCoord): [number, number, number] {
  const lat = c.lat * DEG2RAD;
  const lng = c.lng * DEG2RAD;
  return [Math.cos(lat) * Math.cos(lng), Math.cos(lat) * Math.sin(lng), Math.sin(lat)];
}

function fromVec(v: [number, number, number]): RouteCoord {
  const hyp = Math.sqrt(v[0] * v[0] + v[1] * v[1]);
  return {
    lat: Math.atan2(v[2], hyp) * RAD2DEG,
    lng: Math.atan2(v[1], v[0]) * RAD2DEG,
  };
}

/** Great-circle spherical interpolation between two lat/lng coordinates. */
export function interpolateGreatCircle(a: RouteCoord, b: RouteCoord, t: number): RouteCoord {
  const clamped = Math.max(0, Math.min(1, t));
  if (clamped <= 0) return a;
  if (clamped >= 1) return b;
  const va = toVec(a);
  const vb = toVec(b);
  const dot = Math.max(-1, Math.min(1, va[0] * vb[0] + va[1] * vb[1] + va[2] * vb[2]));
  const omega = Math.acos(dot);
  if (omega < 1e-5) return a;
  const sinOmega = Math.sin(omega);
  const sa = Math.sin((1 - clamped) * omega) / sinOmega;
  const sb = Math.sin(clamped * omega) / sinOmega;
  return fromVec([
    va[0] * sa + vb[0] * sb,
    va[1] * sa + vb[1] * sb,
    va[2] * sa + vb[2] * sb,
  ]);
}

function bearingDeg(a: RouteCoord, b: RouteCoord): number {
  const lat1 = a.lat * DEG2RAD;
  const lat2 = b.lat * DEG2RAD;
  const dLng = (b.lng - a.lng) * DEG2RAD;
  const y = Math.sin(dLng) * Math.cos(lat2);
  const x = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng);
  return ((Math.atan2(y, x) * RAD2DEG) + 360) % 360;
}

function degToCompass(deg: number): string {
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  return dirs[Math.round(deg / 45) % 8];
}

function formatLocalClock(epochMs: number, timeZone: string): string {
  try {
    return new Intl.DateTimeFormat('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
      timeZone,
    }).format(new Date(epochMs));
  } catch {
    return '--:--';
  }
}

export function formatDurationCompact(totalMin: number): string {
  const mins = Math.max(0, Math.round(totalMin));
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h === 0) return `${m}m`;
  return `${h}h ${String(m).padStart(2, '0')}m`;
}

function formatDurationSpoken(totalMin: number): string {
  const mins = Math.max(1, Math.round(totalMin));
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h === 0) return `${m} minutes`;
  if (m === 0) return `${h} ${h === 1 ? 'hour' : 'hours'}`;
  return `${h} ${h === 1 ? 'hour' : 'hours'} and ${m} minutes`;
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function smooth(a: number, b: number, x: number): number {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
}

const cachedRoutePaths = new Map<FlightChapterId, RouteCoord[]>();

function getRoutePath(config: FlightLegSimConfig): RouteCoord[] {
  const existing = cachedRoutePaths.get(config.chapterId);
  if (existing) return existing;
  const pts: RouteCoord[] = [];
  const steps = 64;
  for (let i = 0; i <= steps; i++) {
    pts.push(interpolateGreatCircle(config.originCoord, config.destCoord, i / steps));
  }
  cachedRoutePaths.set(config.chapterId, pts);
  return pts;
}

/**
 * Single source of truth for simulated flight telemetry, route map position,
 * distance/time/ETA, and nearby geographical landmarks — synchronized directly
 * to FlightWorldEngine's `telemetry.progress` (`0..1`).
 */
export function computeFlightState(
  chapterId: FlightChapterId,
  telemetry: FlightTelemetry,
): SimulatedFlightState {
  const cfg = FLIGHT_LEGS_SIM[chapterId];
  const u = clamp01(telemetry.progress);

  // Align flight phase code strictly with FlightWorldEngine's exact u segments
  let status: FlightPhaseCode = 'TAXIING';
  if (chapterId === 'flight-1') {
    if (u < 0.27) status = 'TAXIING';
    else if (u < 0.38) status = 'TAKEOFF';
    else if (u < 0.565) status = 'CLIMBING';
    else if (u < 0.67) status = 'CRUISING';
    else if (u < 0.72) status = 'DESCENDING';
    else if (u < 0.87) status = 'APPROACH';
    else status = 'LANDING';
  } else {
    if (u < 0.27) status = 'TAXIING';
    else if (u < 0.4) status = 'TAKEOFF';
    else if (u < 0.55) status = 'CLIMBING';
    else if (u < 0.67) status = 'CRUISING';
    else if (u < 0.74) status = 'DESCENDING';
    else if (u < 0.87) status = 'APPROACH';
    else status = 'LANDING';
  }

  // Route progress spans from liftoff (u=0.38) through touchdown (u=0.88)
  const routeProgress = clamp01((u - 0.36) / (0.89 - 0.36));

  // Altitude curve in feet (consistent with landmark orbits & cruise ceiling)
  let altitudeFt = 0;
  if (chapterId === 'flight-1') {
    if (u < 0.36) {
      altitudeFt = 0;
    } else if (u < 0.42) {
      altitudeFt = Math.round(smooth(0.36, 0.42, u) * 5800);
    } else if (u < 0.525) {
      // Holding orbit over Pashupatinath Temple
      altitudeFt = Math.round(5800 + ((u - 0.42) / 0.105) * 1400);
    } else if (u < 0.565) {
      // Climb northeast to Mount Everest
      altitudeFt = Math.round(7200 + smooth(0.525, 0.565, u) * 22800);
    } else if (u < 0.67) {
      // Holding orbit above Mount Everest peak (29,032 ft)
      altitudeFt = Math.round(30000 + ((u - 0.565) / 0.105) * 1800);
    } else if (u < 0.72) {
      altitudeFt = Math.round(31800 - smooth(0.67, 0.72, u) * 19800);
    } else if (u < 0.87) {
      altitudeFt = Math.round(12000 * (1 - Math.pow(clamp01((u - 0.72) / 0.15), 0.92)));
    } else {
      altitudeFt = 0;
    }
  } else if (u < 0.36) {
    altitudeFt = 0;
  } else if (u < 0.4) {
    altitudeFt = Math.round(smooth(0.36, 0.4, u) * 1200);
  } else if (u < 0.55) {
    altitudeFt = Math.round(1200 + smooth(0.4, 0.55, u) * (cfg.cruiseAltitudeFt - 1200));
  } else if (u < 0.67) {
    const gentleWave = Math.sin(((u - 0.55) / 0.12) * Math.PI) * 350;
    altitudeFt = Math.round(cfg.cruiseAltitudeFt + gentleWave);
  } else if (u < 0.74) {
    altitudeFt = Math.round(
      cfg.cruiseAltitudeFt - smooth(0.67, 0.74, u) * (cfg.cruiseAltitudeFt - 12000),
    );
  } else if (u < 0.87) {
    altitudeFt = Math.round(12000 * (1 - Math.pow(clamp01((u - 0.74) / 0.13), 0.92)));
  } else {
    altitudeFt = 0;
  }
  const altitudeM = Math.round(altitudeFt * FT_TO_M);

  // Speed curve in km/h & knots (realistic ground roll, climb, cruise, landing deceleration)
  let speedKmh = 0;
  if (u < 0.09) {
    speedKmh = Math.round((u / 0.09) * 22);
  } else if (u < 0.27) {
    speedKmh = 28;
  } else if (u < 0.4) {
    const k = (u - 0.27) / 0.13;
    speedKmh = Math.round(28 + k * k * 290);
  } else if (u < 0.55) {
    speedKmh = Math.round(318 + smooth(0.4, 0.55, u) * (cfg.cruiseSpeedKmh - 318));
  } else if (u < 0.67) {
    speedKmh = Math.round(cfg.cruiseSpeedKmh + Math.sin(((u - 0.55) / 0.12) * Math.PI) * 14);
  } else if (u < 0.74) {
    speedKmh = Math.round(cfg.cruiseSpeedKmh - smooth(0.67, 0.74, u) * (cfg.cruiseSpeedKmh - 420));
  } else if (u < 0.87) {
    speedKmh = Math.round(420 - ((u - 0.74) / 0.13) * 165);
  } else {
    const k = (u - 0.87) / 0.13;
    speedKmh = Math.round(255 * (1 - (1 - Math.pow(1 - k, 2))) + 22);
  }
  const speedKt = Math.round(speedKmh / KT_TO_KMH);

  // Great-circle geographic position & accurate route bearing
  const pos = interpolateGreatCircle(cfg.originCoord, cfg.destCoord, routeProgress);
  const ahead = interpolateGreatCircle(
    cfg.originCoord,
    cfg.destCoord,
    Math.min(1, routeProgress + 0.02),
  );
  const behind = interpolateGreatCircle(
    cfg.originCoord,
    cfg.destCoord,
    Math.max(0, routeProgress - 0.02),
  );
  const headingDeg =
    routeProgress >= 0.99
      ? Math.round(bearingDeg(behind, cfg.destCoord))
      : Math.round(bearingDeg(pos, ahead));
  const compassDir = degToCompass(headingDeg);

  // Route path split into completed vs remaining for the animated SVG map
  const routePoints = getRoutePath(cfg);
  const splitIdx = Math.max(0, Math.min(routePoints.length - 1, Math.round(routeProgress * (routePoints.length - 1))));
  const completedPoints = [...routePoints.slice(0, splitIdx + 1), pos];
  const remainingPoints = [pos, ...routePoints.slice(splitIdx + 1)];

  // Distances & times
  const distanceCompletedKm = Math.round(cfg.totalDistanceKm * routeProgress);
  const distanceRemainingKm = Math.max(0, cfg.totalDistanceKm - distanceCompletedKm);
  const distanceRemainingNm = Math.round(distanceRemainingKm * KM_TO_NM);

  const elapsedMin = Math.round(cfg.totalDurationMin * routeProgress);
  const remainingMin = Math.max(0, cfg.totalDurationMin - elapsedMin);

  // Historical-schedule-anchored local ETA in destination IANA timezone
  const arrivalEpochMs = cfg.departureEpochMs + cfg.totalDurationMin * 60_000;
  const etaLocalClock = formatLocalClock(arrivalEpochMs, cfg.destTimeZone);

  // Determine nearest landmark & readable location label
  let nearestLandmarkObj = cfg.landmarks[0];
  let bestDelta = Infinity;
  for (const lm of cfg.landmarks) {
    const d = Math.abs(routeProgress - lm.progressAt);
    if (d < bestDelta) {
      bestDelta = d;
      nearestLandmarkObj = lm;
    }
  }

  let locationLabel = `${cfg.originCity} Apron · ${cfg.originCode}`;
  let nearestLandmark = cfg.originName;
  if (routeProgress > 0.01 && routeProgress < 0.97) {
    locationLabel = nearestLandmarkObj.regionLabel;
    nearestLandmark = nearestLandmarkObj.distanceNote
      ? `${nearestLandmarkObj.name} (${nearestLandmarkObj.distanceNote})`
      : nearestLandmarkObj.name;
  } else if (routeProgress >= 0.97) {
    locationLabel = `${cfg.destCity} Approach · ${cfg.destCode}`;
    nearestLandmark = cfg.destName;
  }

  // Next waypoint along the great-circle track
  const nextWpObj =
    cfg.waypoints.find((w) => w.progressAt > routeProgress + 0.03) ??
    cfg.waypoints[cfg.waypoints.length - 1];

  return {
    chapterId,
    flightNumber: cfg.flightNumber,
    airline: cfg.airline,
    aircraft: cfg.aircraft,
    originCode: cfg.originCode,
    originCity: cfg.originCity,
    originName: cfg.originName,
    originCoord: cfg.originCoord,
    destCode: cfg.destCode,
    destCity: cfg.destCity,
    destName: cfg.destName,
    destCoord: cfg.destCoord,
    status,
    phaseDetail: telemetry.phase,
    altitudeFt,
    altitudeM,
    speedKmh,
    speedKt,
    headingDeg,
    compassDir,
    gearDown: telemetry.gearDown,
    lat: pos.lat,
    lng: pos.lng,
    locationLabel,
    nearestLandmark,
    nextWaypoint: nextWpObj.name,
    distanceCompletedKm,
    distanceRemainingKm,
    distanceRemainingNm,
    totalDistanceKm: cfg.totalDistanceKm,
    elapsedMin,
    remainingMin,
    etaLocalClock,
    destTzLabel: cfg.destTzLabel,
    progress: u,
    routeProgress,
    passengerStatus:
      cfg.passengerCount === null
        ? 'Passenger manifest not available'
        : `${cfg.passengerCount} onboard`,
    routePoints,
    completedPoints,
    remainingPoints,
    landmarks: cfg.landmarks,
    mapBounds: cfg.mapBounds,
  };
}

/**
 * Generates calm, accurate, non-contradictory pilot & cabin announcements
 * directly from the current simulated flight state. Each milestone fires at most once per leg.
 */
export function evaluateFlightMilestone(
  state: SimulatedFlightState,
  firedKeys: Set<string>,
): FlightAnnouncementCue | null {
  const cfg = FLIGHT_LEGS_SIM[state.chapterId];
  const { progress: u, routeProgress: r, altitudeFt, altitudeM, speedKmh } = state;

  const take = (key: string, speaker: string, role: 'captain' | 'crew' | 'pa', text: string) => {
    if (firedKeys.has(key)) return null;
    firedKeys.add(key);
    return { key, speaker, role, text };
  };

  // Early Nepal landmark orbit callouts & Dubai approach ETA/distance (flight-1 only, strict English-only!)
  if (state.chapterId === 'flight-1') {
    if (u >= 0.415 && u < 0.53 && !firedKeys.has('lm-pashupatinath')) {
      const approxAlt = Math.max(1200, Math.round(altitudeFt / 100) * 100);
      return take(
        'lm-pashupatinath',
        'Captain',
        'captain',
        `Ladies and gentlemen, we are now passing over Pashupatinath Temple at ${approxAlt.toLocaleString()} feet.`,
      );
    }
    if (u >= 0.56 && u < 0.67 && !firedKeys.has('lm-everest-live')) {
      const approxAlt = Math.max(29000, Math.round(altitudeFt / 100) * 100);
      return take(
        'lm-everest-live',
        'Captain',
        'captain',
        `Ladies and gentlemen, we are now passing Mount Everest at ${approxAlt.toLocaleString()} feet — one of the greatest sights in Nepal.`,
      );
    }
    if (u >= 0.675 && u < 0.855 && !firedKeys.has('dxb-approach-eta')) {
      const etaText = formatDurationSpoken(state.remainingMin);
      return take(
        'dxb-approach-eta',
        'Captain',
        'captain',
        `Approaching Dubai: ${state.distanceRemainingKm.toLocaleString()} km and approx. ${etaText} remaining.`,
      );
    }
    // Suppress duplicate filler callouts during flight-1 so landmark & Dubai ETA announcements stay crystal clear
    return null;
  }

  // 1. Climb passing 10,000 ft (on non-flight-1 legs)
  if (
    state.status === 'CLIMBING' &&
    altitudeFt >= 9500 &&
    altitudeFt < 18000 &&
    !firedKeys.has('alt-10k')
  ) {
    return take(
      'alt-10k',
      'Captain',
      'captain',
      `Ladies and gentlemen, we are passing ${altitudeFt.toLocaleString()} feet, approximately ${altitudeM.toLocaleString()} meters, continuing our climb toward ${cfg.destCity}.`,
    );
  }

  // 2. Climb passing 25,000 ft
  if (
    state.status === 'CLIMBING' &&
    altitudeFt >= 24500 &&
    altitudeFt < cfg.cruiseAltitudeFt - 1500 &&
    !firedKeys.has('alt-25k')
  ) {
    return take(
      'alt-25k',
      'Captain',
      'captain',
      `We are climbing smoothly through ${altitudeFt.toLocaleString()} feet toward our cruising altitude of ${cfg.cruiseAltitudeFt.toLocaleString()} feet.`,
    );
  }

  // 3. Reached cruising altitude & speed
  if (state.status === 'CRUISING' && u >= 0.55 && !firedKeys.has('cruise-level')) {
    return take(
      'cruise-level',
      'Captain',
      'captain',
      `From the flight deck, we are cruising smoothly at ${altitudeFt.toLocaleString()} feet, moving at approximately ${speedKmh} kilometers per hour toward ${cfg.destCity}.`,
    );
  }

  // 4. Reassuring cabin comfort & seatbelt announcement
  if (state.status === 'CRUISING' && r >= 0.42 && !firedKeys.has('comfort')) {
    return take('comfort', 'Cabin Crew', 'crew', cfg.comfortMessage);
  }

  // 5. Geographically accurate landmarks ONLY when aircraft is near them
  for (const lm of cfg.landmarks) {
    const key = `lm-${lm.id}`;
    if (!firedKeys.has(key) && Math.abs(r - lm.progressAt) <= 0.055 && u >= 0.42 && u < 0.72) {
      return take(key, 'Captain', 'captain', lm.announcementText);
    }
  }

  // 6. ETA & journey progress update mid-flight
  if (state.status === 'DESCENDING' && !firedKeys.has('eta-descent')) {
    return take(
      'eta-descent',
      'Captain',
      'captain',
      `We are beginning our descent toward ${cfg.destName}. We have approximately ${state.distanceRemainingKm.toLocaleString()} kilometers and ${formatDurationSpoken(state.remainingMin)} remaining on our simulated itinerary, with an estimated arrival around ${state.etaLocalClock} local time.`,
    );
  }

  // 7. Approach & arrival preparation
  if (state.status === 'APPROACH' && !firedKeys.has('approach')) {
    return take(
      'approach',
      'Cabin Crew',
      'crew',
      `Ladies and gentlemen, we are on approach to ${cfg.destName}. Please ensure your seatbelt is securely fastened for landing. Thank you for travelling with us.`,
    );
  }

  return null;
}
