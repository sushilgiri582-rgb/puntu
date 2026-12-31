export type CameraMode = 'auto' | 'chase' | 'runway' | 'tower' | 'wing';

export type ChapterId =
  | 'ktm-street'
  | 'ktm-airport'
  | 'flight-1'
  | 'dubai'
  | 'flight-2'
  | 'chicago'
  | 'flight-3'
  | 'road-trip'
  | 'drive'
  | 'door'
  | 'celebration';

export interface FlightTelemetry {
  phase: string;
  speedKt: number;
  altitudeFt: number;
  headingDeg: number;
  gearDown: boolean;
  progress: number;
}

export interface ChapterMeta {
  id: ChapterId;
  index: number;
  shortLabel: string;
  title: string;
  subtitle: string;
  airportName?: string;
  airportCity?: string;
  airlineLine?: string;
  operatingLine?: string;
  aircraftType?: string;
  announcement?: string;
  landmarks?: string[];
  isFlight?: boolean;
  isRoadTrip?: boolean;
  isStreetView?: boolean;
  hasDoor?: boolean;
  isFinale?: boolean;
}

export interface FlightLeg {
  id: string;
  code: string;
  operatedBy?: string;
  airline: string;
  aircraft: string;
  fromCode: string;
  fromCity: string;
  fromAirport: string;
  fromTerminal: string;
  toCode: string;
  toCity: string;
  toAirport: string;
  toTerminal: string;
  depTimeLabel: string;
  arrTimeLabel: string;
  dateLabel: string;
  durationLabel: string;
  cabin: string;
  baggage: string;
  meal: string;
  accent: string;
  note: string;
}

export const HISTORICAL_TICKET_META = {
  passengers: ['Sanju Parajuli', 'Phur Lhamu Sherpa'],
  issuedDate: '01 May 2025',
  co2PerPerson: '889.32 kg/person',
  note: 'Recreated cinematically from the August 2025 historical ticket itinerary. Not live flight tracking.',
};

export const HISTORICAL_FLIGHTS: FlightLeg[] = [
  {
    id: 'leg-1',
    code: 'EK 2154',
    operatedBy: 'Operated by flydubai FZ 574',
    airline: 'Emirates / flydubai',
    aircraft: 'Boeing 737-800 (Winglets)',
    fromCode: 'KTM',
    fromCity: 'Kathmandu',
    fromAirport: 'Tribhuvan International Airport',
    fromTerminal: 'International Terminal',
    toCode: 'DXB',
    toCity: 'Dubai',
    toAirport: 'Dubai International Airport',
    toTerminal: 'Terminal 2',
    dateLabel: 'Tue 12 Aug 2025',
    depTimeLabel: '12 Aug · 23:55',
    arrTimeLabel: '13 Aug · 02:55',
    durationLabel: '04:45',
    cabin: 'Economy',
    baggage: '2 PC',
    meal: 'Meal included',
    accent: '#2B7FE0',
    note: 'Marketed as Emirates EK 2154 · Operated by flydubai FZ 574',
  },
  {
    id: 'leg-2',
    code: 'EK 235',
    airline: 'Emirates',
    aircraft: 'Boeing 777-300ER',
    fromCode: 'DXB',
    fromCity: 'Dubai',
    fromAirport: 'Dubai International Airport',
    fromTerminal: 'Terminal 3',
    toCode: 'ORD',
    toCity: 'Chicago',
    toAirport: "O'Hare International Airport",
    toTerminal: 'Terminal 5 (Intl)',
    dateLabel: 'Wed 13 Aug 2025',
    depTimeLabel: '13 Aug · 09:55',
    arrTimeLabel: '13 Aug · 15:45',
    durationLabel: '14:50',
    cabin: 'Economy',
    baggage: '2 PC',
    meal: 'Meal included',
    accent: '#D4A853',
    note: 'Emirates widebody crossing from Terminal 3 to Chicago Terminal 5',
  },
  {
    id: 'leg-3',
    code: 'UA 2113',
    airline: 'United Airlines',
    aircraft: 'Boeing 737-800',
    fromCode: 'ORD',
    fromCity: 'Chicago',
    fromAirport: "O'Hare International Airport",
    fromTerminal: 'Terminal 1',
    toCode: 'FSD',
    toCity: 'Sioux Falls',
    toAirport: 'Sioux Falls Regional Airport',
    toTerminal: 'Joe Foss Field',
    dateLabel: 'Wed 13 Aug 2025',
    depTimeLabel: '13 Aug · 20:08',
    arrTimeLabel: '13 Aug · 22:00',
    durationLabel: '01:52',
    cabin: 'Economy',
    baggage: '2 PC',
    meal: 'No meal service',
    accent: '#7CA8E8',
    note: 'United Airlines winter arrival into Joe Foss Field, Sioux Falls, SD',
  },
];

export const PRIVATE_DESTINATION = {
  line1: '208 E Cherry Street, Apt 101',
  line2: 'Vermillion, South Dakota 57069',
  country: 'USA',
};

export const CHAPTERS: ChapterMeta[] = [
  {
    id: 'ktm-street',
    index: 0,
    shortLabel: 'Nepal Streets',
    title: 'Kathmandu, Nepal',
    subtitle: 'Explore real 360° Google Street View locations before continuing to Tribhuvan Airport',
    airportName: 'KATHMANDU, NEPAL',
    airportCity: 'REAL GOOGLE STREET VIEW',
    isStreetView: true,
  },
  {
    id: 'ktm-airport',
    index: 1,
    shortLabel: 'Kathmandu',
    title: 'Tribhuvan International Airport',
    subtitle: 'Live apron traffic, buses, baggage carts, walking passengers & Himalayas',
    airportName: 'TRIBHUVAN INTERNATIONAL AIRPORT',
    airportCity: 'KATHMANDU, NEPAL',
    airlineLine: 'EK 2154 — Emirates',
    operatingLine: 'Operated by flydubai FZ 574',
    aircraftType: 'Boeing 737-800',
    announcement:
      'Attention passengers. Emirates flight EK 2154, operated by flydubai flight FZ 574, is preparing for departure to Dubai.',
    landmarks: [
      'TRIBHUVAN INTERNATIONAL AIRPORT — KATHMANDU',
      'BOUDHANATH STUPA — KATHMANDU',
      'HIMALAYAN JAVA — KATHMANDU',
    ],
  },
  {
    id: 'flight-1',
    index: 2,
    shortLabel: 'KTM → DXB',
    title: 'EK 2154 · Operated by flydubai FZ 574',
    subtitle: 'Pushback, taxi onto runway, takeoff rotation, gear retract & Himalayan climb',
    airportName: 'TRIBHUVAN INTERNATIONAL AIRPORT',
    airportCity: 'KATHMANDU, NEPAL',
    airlineLine: 'EK 2154 — Emirates',
    operatingLine: 'Operated by flydubai FZ 574',
    aircraftType: 'Boeing 737-800 (Winglets)',
    landmarks: ['TRIBHUVAN INTERNATIONAL AIRPORT — KATHMANDU', 'HIMALAYAS — NEPAL'],
    isFlight: true,
  },
  {
    id: 'dubai',
    index: 3,
    shortLabel: 'Dubai',
    title: 'Dubai International Airport',
    subtitle: 'Terminal 2 arrival, Terminal 3 transfer, live apron & Burj Khalifa skyline',
    airportName: 'DUBAI INTERNATIONAL AIRPORT',
    airportCity: 'DUBAI, UNITED ARAB EMIRATES',
    airlineLine: 'EK 235 — Emirates',
    aircraftType: 'Boeing 777-300ER',
    announcement:
      'Welcome to Dubai International Airport. Connecting passengers travelling to Chicago, please proceed to your departure gate for Emirates flight EK 235.',
    landmarks: [
      'DUBAI INTERNATIONAL AIRPORT',
      'BURJ KHALIFA — DUBAI',
      'THE DUBAI MALL — DUBAI',
    ],
  },
  {
    id: 'flight-2',
    index: 4,
    shortLabel: 'DXB → ORD',
    title: 'EK 235 — Emirates',
    subtitle: 'Boeing 777-300ER widebody taxi, takeoff & climb beneath polar stars and aurora',
    airportName: 'DUBAI INTERNATIONAL AIRPORT',
    airportCity: 'DUBAI, UNITED ARAB EMIRATES',
    airlineLine: 'EK 235 — Emirates',
    aircraftType: 'Boeing 777-300ER',
    landmarks: ['DUBAI INTERNATIONAL AIRPORT', 'BURJ KHALIFA — DUBAI'],
    isFlight: true,
  },
  {
    id: 'chicago',
    index: 5,
    shortLabel: 'Chicago',
    title: "O'Hare International Airport",
    subtitle: 'Terminal 5 arrival to Terminal 1 gate, skytrain, snow & live operations',
    airportName: "O'HARE INTERNATIONAL AIRPORT",
    airportCity: 'CHICAGO, USA',
    airlineLine: 'UA 2113 — United Airlines',
    aircraftType: 'Boeing 737-800',
    announcement:
      "Welcome to Chicago O'Hare International Airport. Passengers connecting to Sioux Falls, please check your departure information.",
    landmarks: [
      "O'HARE INTERNATIONAL AIRPORT — CHICAGO",
      'WILLIS TOWER — CHICAGO',
    ],
  },
  {
    id: 'flight-3',
    index: 6,
    shortLabel: 'ORD → FSD',
    title: 'UA 2113 — United Airlines',
    subtitle: 'Boeing 737-800 taxi, winter takeoff, climb & Sioux Falls arrival',
    airportName: 'SIOUX FALLS REGIONAL AIRPORT',
    airportCity: 'SOUTH DAKOTA, USA',
    airlineLine: 'UA 2113 — United Airlines',
    aircraftType: 'Boeing 737-800',
    landmarks: [
      'SIOUX FALLS REGIONAL AIRPORT',
      'DOWNTOWN SIOUX FALLS — SOUTH DAKOTA',
    ],
    isFlight: true,
  },
  {
    id: 'road-trip',
    index: 7,
    shortLabel: 'Road Trip',
    title: 'Sioux Falls to Vermillion',
    subtitle: 'Inside the American SUV · I-29 South, Exit 26, live GPS, driver & passenger dialogue',
    airportName: 'I-29 SOUTH · EXIT 26',
    airportCity: 'SIOUX FALLS TO VERMILLION, SOUTH DAKOTA',
    landmarks: [
      'SIOUX FALLS REGIONAL AIRPORT — SOUTH DAKOTA',
      'INTERSTATE 29 SOUTH — SOUTH DAKOTA',
      'EXIT 26 · VERMILLION, SOUTH DAKOTA',
    ],
    isRoadTrip: true,
  },
  {
    id: 'drive',
    index: 8,
    shortLabel: 'Vermillion',
    title: 'Real Street View Arrival',
    subtitle: 'Official Google Street View approach to 208 E Cherry Street, Vermillion, SD',
    airportName: 'VERMILLION',
    airportCity: 'SOUTH DAKOTA, USA · REAL STREET VIEW',
    landmarks: [
      'UNIVERSITY OF SOUTH DAKOTA — VERMILLION',
      'DOWNTOWN VERMILLION — SOUTH DAKOTA',
    ],
    isStreetView: true,
  },
  {
    id: 'door',
    index: 9,
    shortLabel: 'Entrance',
    title: '208 E Cherry Street, Apt 101',
    subtitle: 'Vermillion, South Dakota 57069 · Cinematic entrance scene',
    airportName: 'VERMILLION',
    airportCity: 'SOUTH DAKOTA, USA',
    hasDoor: true,
  },
  {
    id: 'celebration',
    index: 10,
    shortLabel: '2027 Finale',
    title: 'Happy New Year 2027',
    subtitle: 'A new year, a new beginning',
    isFinale: true,
  },
];

export const DOOR_CREDENTIALS = {
  username: 'Sushil',
  password: 'Sanju',
};

export const CAMERA_MODES: Array<{ id: CameraMode; label: string }> = [
  { id: 'auto', label: 'Auto' },
  { id: 'chase', label: 'Chase' },
  { id: 'runway', label: 'Runway' },
  { id: 'tower', label: 'Explore' },
  { id: 'wing', label: 'Wing' },
];
