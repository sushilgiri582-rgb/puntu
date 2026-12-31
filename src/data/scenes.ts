import ktmGateImg from '../assets/images/scene_ktm_gate_1798721904430.jpg';
import ktmTakeoffImg from '../assets/images/scene_ktm_takeoff_1798721904507.jpg';
import dubaiTransitImg from '../assets/images/scene_dubai_transit_1798721905728.jpg';
import aboveCloudsImg from '../assets/images/scene_above_clouds_1798721906007.jpg';
import chicagoOrdImg from '../assets/images/scene_chicago_ord_1798721919869.jpg';
import siouxFallsImg from '../assets/images/scene_sioux_falls_fsd_1798721920607.jpg';
import eveningDriveImg from '../assets/images/scene_evening_drive_1798721921052.jpg';
import doorstepArrivalImg from '../assets/images/scene_doorstep_arrival_1798721921129.jpg';

export type KenBurnsStyle = 'kb-zoom-in' | 'kb-zoom-out' | 'kb-pan-right' | 'kb-pan-left';

export interface JourneyScene {
  id: number;
  locationBadge: string;
  title: string;
  flightLine: string;
  detailLine: string;
  caption: string;
  /** IANA timezone for live ticking badge clock */
  timezone: string;
  tzLabel: string;
  tzOffset: string;
  /** Replace with any custom .mp4 path/URL to render a looping video instead of the image. */
  videoUrl?: string;
  /** Local imported image asset (swap freely with any custom image URL or import). */
  imageUrl: string;
  kenBurns: KenBurnsStyle;
  isDoorstep?: boolean;
}

export const SCENE_DURATION_MS = 7000;

/**
 * Clean SCENES config array — easily plug in custom .mp4 video clips (`videoUrl`)
 * or AI-generated images (`imageUrl`) for any of the 8 journey stops.
 */
export const SCENES: JourneyScene[] = [
  {
    id: 1,
    locationBadge: 'Kathmandu, Nepal · KTM',
    title: 'Tribhuvan International Airport',
    flightLine: 'Flight EK 2154 (operated by flydubai FZ 574)',
    detailLine: 'Boarding Gate · Departs 23:55 NPT (UTC+5:45)',
    caption: 'Every great story begins under the quiet glow of Kathmandu night.',
    timezone: 'Asia/Kathmandu',
    tzLabel: 'NPT',
    tzOffset: 'UTC+5:45',
    imageUrl: ktmGateImg,
    kenBurns: 'kb-zoom-in',
  },
  {
    id: 2,
    locationBadge: 'Kathmandu Valley · Airborne',
    title: 'Night Takeoff from Kathmandu',
    flightLine: 'Boeing 737-800 (Winglets) · Duration 04h 45m',
    detailLine: 'Rising over shimmering city valley lights',
    caption: 'Carrying memories of home high above the sleeping Himalayas.',
    timezone: 'Asia/Kathmandu',
    tzLabel: 'NPT',
    tzOffset: 'UTC+5:45',
    imageUrl: ktmTakeoffImg,
    kenBurns: 'kb-pan-right',
  },
  {
    id: 3,
    locationBadge: 'Dubai, UAE · DXB',
    title: 'Dubai International Airport',
    flightLine: 'Transit Stop · Terminal 2 → Terminal 3',
    detailLine: 'Landed 02:55 GST (UTC+4) · Next flight EK 235 at 09:55 GST',
    caption: 'Desert dawn glows across glass arches between two worlds.',
    timezone: 'Asia/Dubai',
    tzLabel: 'GST',
    tzOffset: 'UTC+4',
    imageUrl: dubaiTransitImg,
    kenBurns: 'kb-zoom-out',
  },
  {
    id: 4,
    locationBadge: 'DXB → ORD · High Altitude',
    title: 'Above the Clouds',
    flightLine: 'Emirates EK 235 · Boeing 777-300ER',
    detailLine: 'Duration 14h 50m · Time zone shifts GST → CDT (UTC-5)',
    caption: 'Chasing the horizon beneath a velvet canopy of stars.',
    timezone: 'America/Chicago',
    tzLabel: 'CDT',
    tzOffset: 'UTC-5',
    imageUrl: aboveCloudsImg,
    kenBurns: 'kb-pan-left',
  },
  {
    id: 5,
    locationBadge: 'Chicago, USA · ORD',
    title: "Chicago O'Hare International Airport",
    flightLine: 'Transit Stop · Terminal 5 → Terminal 1',
    detailLine: 'Landed 15:45 CDT · Next flight UA 2113 at 20:08 CDT',
    caption: 'Golden light touches Lake Michigan as the final hop draws near.',
    timezone: 'America/Chicago',
    tzLabel: 'CDT',
    tzOffset: 'UTC-5',
    imageUrl: chicagoOrdImg,
    kenBurns: 'kb-zoom-in',
  },
  {
    id: 6,
    locationBadge: 'Sioux Falls, SD · FSD',
    title: 'Sioux Falls Regional Airport / Joe Foss Field',
    flightLine: 'United Airlines UA 2113 · Boeing 737-800',
    detailLine: 'Duration 01h 52m · Arrives 22:00 CDT',
    caption: 'Wheels touch down beneath wide South Dakota winter skies.',
    timezone: 'America/Chicago',
    tzLabel: 'CDT',
    tzOffset: 'UTC-5',
    imageUrl: siouxFallsImg,
    kenBurns: 'kb-pan-right',
  },
  {
    id: 7,
    locationBadge: 'South Dakota · On the Road',
    title: 'Evening Car Drive to Vermillion, SD',
    flightLine: '65 miles south from FSD · ~1h 2m drive',
    detailLine: 'Following open twilight plains toward E Cherry Street',
    caption: 'Quiet highway, warm headlights, and home waiting just ahead.',
    timezone: 'America/Chicago',
    tzLabel: 'CDT',
    tzOffset: 'UTC-5',
    imageUrl: eveningDriveImg,
    kenBurns: 'kb-zoom-out',
  },
  {
    id: 8,
    locationBadge: 'Vermillion, SD · Arrived',
    title: 'Arrival at Doorstep',
    flightLine: '208 E Cherry Street, Apt 101',
    detailLine: 'Vermillion, SD 57069, USA',
    caption: 'Across oceans and time zones — right here at the front door.',
    timezone: 'America/Chicago',
    tzLabel: 'CDT',
    tzOffset: 'UTC-5',
    imageUrl: doorstepArrivalImg,
    kenBurns: 'kb-zoom-in',
    isDoorstep: true,
  },
];

export const LOGIN_CONFIG = {
  username: 'Sanju',
  password: 'Sushil',
  title: 'Unlock Your Surprise',
  subtitle: '208 E Cherry Street, Apt 101 · Vermillion, SD 57069 · New Year 2027',
};
