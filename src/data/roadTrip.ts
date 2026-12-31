export type DriveCameraMode =
  | 'exterior'
  | 'dashboard'
  | 'backseat'
  | 'sidewindow'
  | 'windshield';

export type RoadTripSpeakerRole =
  | 'driver'
  | 'passenger1'
  | 'passenger2'
  | 'passenger3'
  | 'gps';

export type BlinkerState = 'none' | 'left' | 'right';

export interface RoadTripTelemetry {
  progress: number;
  speedMph: number;
  speedKmh: number;
  rpm: number;
  steeringAngleRad: number;
  blinker: BlinkerState;
  roadName: string;
  nextInstruction: string;
  nextDistLabel: string;
  distanceRemainingMi: number;
  distanceRemainingKm: number;
  etaMinutes: number;
  seatbeltAlert: boolean;
  cameraMode: DriveCameraMode;
  isInterior: boolean;
  activeSpeaker: RoadTripSpeakerRole | null;
}

export interface RoadTripCue {
  id: string;
  atProgress: number;
  speaker: string;
  role: RoadTripSpeakerRole;
  text: string;
  /** Who the speaker looks toward while speaking. */
  lookTarget?: 'road' | 'left' | 'right' | 'rear' | 'mirror';
}

export const DRIVE_CAMERA_MODES: Array<{ id: DriveCameraMode; label: string }> = [
  { id: 'exterior', label: 'Exterior' },
  { id: 'dashboard', label: 'Dashboard' },
  { id: 'backseat', label: 'Back Seat' },
  { id: 'sidewindow', label: 'Side Window' },
  { id: 'windshield', label: 'Windshield' },
];

export const ROAD_TRIP_CAST = {
  driver: { name: 'David', seat: 'Driver' },
  passenger1: { name: 'Maya', seat: 'Front Passenger' },
  passenger2: { name: 'Sam', seat: 'Rear Left' },
  passenger3: { name: 'Priya', seat: 'Rear Right' },
} as const;

export const TOTAL_DRIVE_MILES = 61;
export const TOTAL_DRIVE_KM = 98;
export const TOTAL_DRIVE_MINUTES = 62;
export const DRIVE_LOOP_SECONDS = 78;

export interface RouteSegmentInfo {
  start: number;
  end: number;
  roadName: string;
  nextInstruction: string;
  nextDistStartMi: number;
  targetSpeedMph: number;
  steeringBias: number;
  blinker: BlinkerState;
}

export const ROAD_TRIP_SEGMENTS: RouteSegmentInfo[] = [
  {
    start: 0.0,
    end: 0.14,
    roadName: 'Sioux Falls Airport Access Rd',
    nextInstruction: 'Turn right onto N Minnesota Ave',
    nextDistStartMi: 0.4,
    targetSpeedMph: 28,
    steeringBias: 0.08,
    blinker: 'right',
  },
  {
    start: 0.14,
    end: 0.28,
    roadName: 'I-29 South Ramp',
    nextInstruction: 'Merge onto I-29 South',
    nextDistStartMi: 0.8,
    targetSpeedMph: 54,
    steeringBias: -0.06,
    blinker: 'left',
  },
  {
    start: 0.28,
    end: 0.72,
    roadName: 'Interstate 29 South',
    nextInstruction: 'Exit 26 toward Vermillion',
    nextDistStartMi: 48,
    targetSpeedMph: 70,
    steeringBias: 0,
    blinker: 'none',
  },
  {
    start: 0.72,
    end: 0.86,
    roadName: 'Exit 26 · SD-50 West',
    nextInstruction: 'Turn right onto E Cherry St',
    nextDistStartMi: 6.2,
    targetSpeedMph: 44,
    steeringBias: 0.12,
    blinker: 'right',
  },
  {
    start: 0.86,
    end: 1.0,
    roadName: 'East Cherry St · Vermillion',
    nextInstruction: 'Destination ahead on right',
    nextDistStartMi: 0.6,
    targetSpeedMph: 26,
    steeringBias: 0.04,
    blinker: 'right',
  },
];

/**
 * Synchronized, route-accurate American GPS navigation prompts AND
 * natural human conversations among the consistent 4-person cast.
 */
export const ROAD_TRIP_CUES: RoadTripCue[] = [
  {
    id: 'gps-start',
    atProgress: 0.04,
    speaker: 'Car GPS',
    role: 'gps',
    text: 'In 500 feet, turn right onto the airport access road toward Interstate 29 South.',
    lookTarget: 'road',
  },
  {
    id: 'drv-welcome',
    atProgress: 0.11,
    speaker: 'David (Driver)',
    role: 'driver',
    text: "Alright, everyone, we're heading towards Vermillion now. Let me know if you want the heat up a bit.",
    lookTarget: 'mirror',
  },
  {
    id: 'p1-howfar',
    atProgress: 0.2,
    speaker: 'Maya',
    role: 'passenger1',
    text: 'How far do we have to go from the airport?',
    lookTarget: 'left',
  },
  {
    id: 'drv-eta',
    atProgress: 0.27,
    speaker: 'David (Driver)',
    role: 'driver',
    text: 'Approximately an hour from Sioux Falls, depending on traffic. Nice clear road tonight.',
    lookTarget: 'right',
  },
  {
    id: 'gps-i29',
    atProgress: 0.35,
    speaker: 'Car GPS',
    role: 'gps',
    text: 'Continue onto Interstate 29 South for 48 miles.',
    lookTarget: 'road',
  },
  {
    id: 'p2-fields',
    atProgress: 0.44,
    speaker: 'Sam',
    role: 'passenger2',
    text: 'Look at those beautiful open fields out there! Everything feels so wide and peaceful.',
    lookTarget: 'left',
  },
  {
    id: 'p3-scenery',
    atProgress: 0.53,
    speaker: 'Priya',
    role: 'passenger3',
    text: 'Yeah, the scenery here is really beautiful. Hard to believe we just flew halfway around the world.',
    lookTarget: 'left',
  },
  {
    id: 'gps-keepleft',
    atProgress: 0.62,
    speaker: 'Car GPS',
    role: 'gps',
    text: 'Keep left to stay on Interstate 29 South.',
    lookTarget: 'road',
  },
  {
    id: 'gps-exit26',
    atProgress: 0.72,
    speaker: 'Car GPS',
    role: 'gps',
    text: 'Take exit 26 towards Vermillion.',
    lookTarget: 'road',
  },
  {
    id: 'drv-soon',
    atProgress: 0.8,
    speaker: 'David (Driver)',
    role: 'driver',
    text: "We'll be reaching Vermillion soon. Just turning onto Cherry Street in a few minutes.",
    lookTarget: 'mirror',
  },
  {
    id: 'p1-cozy',
    atProgress: 0.87,
    speaker: 'Maya',
    role: 'passenger1',
    text: 'I can already see the little town lights coming up. Feels good to almost be home.',
    lookTarget: 'road',
  },
  {
    id: 'gps-dest',
    atProgress: 0.93,
    speaker: 'Car GPS',
    role: 'gps',
    text: 'You are approaching your destination.',
    lookTarget: 'road',
  },
];

export function computeRoadTripTelemetry(
  progressRaw: number,
  cameraMode: DriveCameraMode,
  activeSpeaker: RoadTripSpeakerRole | null,
  totalTimeSec: number,
): RoadTripTelemetry {
  const progress = Math.max(0, Math.min(1, progressRaw));
  const seg =
    ROAD_TRIP_SEGMENTS.find((s) => progress >= s.start && progress < s.end) ??
    ROAD_TRIP_SEGMENTS[ROAD_TRIP_SEGMENTS.length - 1];

  const localT = (progress - seg.start) / Math.max(0.001, seg.end - seg.start);
  const speedMph = Math.round(
    seg.targetSpeedMph +
      Math.sin(progress * Math.PI * 6) * 2.2 -
      (progress > 0.94 ? (progress - 0.94) * 240 : 0),
  );
  const clampedMph = Math.max(12, speedMph);
  const speedKmh = Math.round(clampedMph * 1.60934);
  const rpm = Math.round(1350 + (clampedMph / 75) * 1850 + Math.sin(totalTimeSec * 1.7) * 65);

  const steeringAngleRad =
    seg.steeringBias + Math.sin(totalTimeSec * 0.65) * 0.045 + Math.sin(totalTimeSec * 1.9) * 0.012;

  const blinker: BlinkerState =
    seg.blinker !== 'none' && localT < 0.72 ? seg.blinker : 'none';

  const remainingFrac = Math.max(0, 1 - progress);
  const distanceRemainingMi = Number((TOTAL_DRIVE_MILES * remainingFrac).toFixed(1));
  const distanceRemainingKm = Math.round(TOTAL_DRIVE_KM * remainingFrac);
  const etaMinutes = Math.max(0, Math.round(TOTAL_DRIVE_MINUTES * remainingFrac));

  const nextDist = Math.max(0.1, seg.nextDistStartMi * (1 - localT * 0.85));
  const nextDistLabel =
    nextDist < 0.3 ? `${Math.round(nextDist * 5280 / 100) * 100} ft` : `${nextDist.toFixed(1)} mi`;

  return {
    progress,
    speedMph: clampedMph,
    speedKmh,
    rpm,
    steeringAngleRad,
    blinker,
    roadName: seg.roadName,
    nextInstruction: seg.nextInstruction,
    nextDistLabel,
    distanceRemainingMi,
    distanceRemainingKm,
    etaMinutes,
    seatbeltAlert: progress < 0.055,
    cameraMode,
    isInterior: cameraMode !== 'exterior',
    activeSpeaker,
  };
}
