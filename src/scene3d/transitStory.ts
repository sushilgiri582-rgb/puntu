import * as THREE from 'three';
import { buildHuman, buildRoadSedan } from './models';
import { TextureBundle3D } from './textures';

export interface TransitPaCue {
  key: string;
  speaker: string;
  text: string;
  side: 'left' | 'right' | 'both';
}

export interface TransitStoryStatus {
  subStepIndex: number;
  subStepTotal: number;
  progress: number;
  completed: boolean;
  label: string;
  paCue: TransitPaCue | null;
}

export interface TransitPavilionRig {
  root: THREE.Group;
  update: (totalTime: number, seqTime: number) => TransitStoryStatus;
}

export interface VermillionArrivalRig {
  root: THREE.Group;
  update: (totalTime: number, seqTime: number) => TransitStoryStatus;
}

export interface SpatialPaSpeakerNode {
  waveMesh: THREE.Mesh;
  side: 'left' | 'right';
  ledMat: THREE.MeshBasicMaterial;
}

export const TRANSIT_SEQUENCE_DURATION = 52.0;
export const VERMILLION_ARRIVAL_DURATION = 16.0;

interface BoardRow {
  flight: string;
  dest: string;
  time: string;
  gate: string;
  status: string;
  col: string;
}

function getTransitBoardPages(hubCode: 'DXB' | 'ORD'): BoardRow[][] {
  if (hubCode === 'DXB') {
    return [
      [
        { flight: 'EK 235', dest: 'CHICAGO (ORD)', time: '09:55 GST', gate: 'B14', status: 'BOARDING', col: '#34d399' },
        { flight: 'FZ 574', dest: 'KATHMANDU (KTM)', time: '02:55 GST', gate: 'T2', status: 'ARRIVED', col: '#93c5fd' },
        { flight: 'EK 201', dest: 'NEW YORK (JFK)', time: '08:30 GST', gate: 'A08', status: 'ON TIME', col: '#fcd34d' },
        { flight: 'EK 131', dest: 'LONDON (LHR)', time: '10:40 GST', gate: 'B04', status: 'CHECK-IN', col: '#e2e8f0' },
      ],
      [
        { flight: 'EK 235', dest: 'CHICAGO (ORD)', time: '09:55 GST', gate: 'B14', status: 'SHUTTLE', col: '#34d399' },
        { flight: 'EK 215', dest: 'LOS ANGELES', time: '08:55 GST', gate: 'A12', status: 'ON TIME', col: '#fcd34d' },
        { flight: 'EK 073', dest: 'PARIS (CDG)', time: '11:10 GST', gate: 'C07', status: 'ON TIME', col: '#e2e8f0' },
        { flight: 'UA 2113', dest: 'SIOUX FALLS', time: '20:08 CDT', gate: 'ORD', status: 'ONWARD', col: '#93c5fd' },
      ],
    ];
  }
  return [
    [
      { flight: 'UA 2113', dest: 'SIOUX FALLS', time: '20:08 CDT', gate: 'B12', status: 'BOARDING', col: '#34d399' },
      { flight: 'EK 235', dest: 'DUBAI (DXB)', time: '15:45 CDT', gate: 'T5', status: 'ARRIVED', col: '#93c5fd' },
      { flight: 'UA 882', dest: 'DENVER (DEN)', time: '19:20 CDT', gate: 'B07', status: 'ON TIME', col: '#fcd34d' },
      { flight: 'AA 90', dest: 'LONDON (LHR)', time: '21:15 CDT', gate: 'K11', status: 'CHECK-IN', col: '#e2e8f0' },
    ],
    [
      { flight: 'UA 2113', dest: 'SIOUX FALLS', time: '20:08 CDT', gate: 'B12', status: 'SHUTTLE', col: '#34d399' },
      { flight: 'UA 412', dest: 'MINNEAPOLIS', time: '20:45 CDT', gate: 'C18', status: 'ON TIME', col: '#fcd34d' },
      { flight: 'DL 1042', dest: 'ATLANTA (ATL)', time: '21:30 CDT', gate: 'E04', status: 'ON TIME', col: '#e2e8f0' },
      { flight: 'I-29 S', dest: 'VERMILLION SD', time: '65 MI', gate: 'FSD', status: 'TRANSFER', col: '#93c5fd' },
    ],
  ];
}

function getTransitPaRotation(hubCode: 'DXB' | 'ORD'): Array<{ start: number; end: number; cue: TransitPaCue }> {
  if (hubCode === 'DXB') {
    return [
      {
        start: 1.0,
        end: 8.6,
        cue: {
          key: 'dxb-pa-baggage',
          speaker: 'Dubai Intl PA · Left Speaker',
          text: 'Welcome to Dubai International Airport. Baggage from FZ 574 is unloading on Carousel 2. Please keep your belongings with you.',
          side: 'left',
        },
      },
      {
        start: 9.8,
        end: 16.8,
        cue: {
          key: 'dxb-pa-checkin',
          speaker: 'Dubai Terminal 3 PA · Right Speaker',
          text: 'Boarding pass & check-in reminder: passengers connecting to Emirates EK 235 for Chicago, keep your passport and ticket ready.',
          side: 'right',
        },
      },
      {
        start: 18.2,
        end: 26.4,
        cue: {
          key: 'dxb-pa-lounge',
          speaker: 'Dubai Gate B14 PA · Left Speaker',
          text: 'Gate call: Emirates EK 235 to Chicago O’Hare departs at 09:55 GST from Gate B14. Please remain near the lounge.',
          side: 'left',
        },
      },
      {
        start: 27.6,
        end: 34.4,
        cue: {
          key: 'dxb-pa-meetup',
          speaker: 'Dubai Concourse PA · Right Speaker',
          text: 'Courtesy notice: welcoming friends and photo guests may gather by the meetup sign before shuttle boarding opens.',
          side: 'right',
        },
      },
      {
        start: 35.4,
        end: 40.8,
        cue: {
          key: 'dxb-pa-gate',
          speaker: 'Dubai Gate B14 PA · Both Sides',
          text: 'Final boarding call EK 235 to Chicago: apron shuttle bus is now loading outside Gate B14.',
          side: 'both',
        },
      },
    ];
  }
  return [
    {
      start: 1.0,
      end: 8.6,
      cue: {
        key: 'ord-pa-baggage',
        speaker: "O'Hare Intl PA · Left Speaker",
        text: "Welcome to Chicago O'Hare International Airport. Luggage from Emirates EK 235 is arriving on Carousel 4. Please keep your belongings with you.",
        side: 'left',
      },
    },
    {
      start: 9.8,
      end: 16.8,
      cue: {
        key: 'ord-pa-checkin',
        speaker: "O'Hare Terminal 1 PA · Right Speaker",
        text: 'Transfer check-in open for United UA 2113 to Sioux Falls. Please have your boarding pass and ID ready for scanning.',
        side: 'right',
      },
    },
    {
      start: 18.2,
      end: 26.4,
      cue: {
        key: 'ord-pa-lounge',
        speaker: "O'Hare Gate B12 PA · Left Speaker",
        text: 'Gate call: United flight UA 2113 to Sioux Falls Regional departs at 20:08 CDT from Gate B12. Thank you for your patience.',
        side: 'left',
      },
    },
    {
      start: 27.6,
      end: 34.4,
      cue: {
        key: 'ord-pa-meetup',
        speaker: "O'Hare Concourse PA · Right Speaker",
        text: 'Friendly reminder: please keep luggage attended while taking photos and greeting fellow travelers at the concourse.',
        side: 'right',
      },
    },
    {
      start: 35.4,
      end: 40.8,
      cue: {
        key: 'ord-pa-gate',
        speaker: "O'Hare Gate B12 PA · Both Sides",
        text: 'Final boarding call UA 2113 to Sioux Falls: apron shuttle transfer is now loading at Gate B12.',
        side: 'both',
      },
    },
  ];
}

function getActiveTransitPaCue(hubCode: 'DXB' | 'ORD', seqTime: number): TransitPaCue | null {
  // Cleanly stop all terminal PA calls once the apron shuttle departs (t >= 41.0s)
  if (seqTime >= 41.0) return null;
  const list = getTransitPaRotation(hubCode);
  const hit = list.find((entry) => seqTime >= entry.start && seqTime < entry.end);
  return hit ? hit.cue : null;
}

function makeCanvasSign(
  title: string,
  subtitle: string,
  bg: string,
  accent: string,
  textColor = '#f8fafc',
  w = 640,
  h = 160,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = accent;
  ctx.fillRect(0, 0, w, 10);
  ctx.fillRect(0, h - 8, w, 8);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = textColor;
  ctx.font = `700 ${Math.round(h * 0.34)}px "Plus Jakarta Sans", system-ui, sans-serif`;
  ctx.fillText(title, w / 2, h * 0.42);
  ctx.fillStyle = accent;
  ctx.font = `600 ${Math.round(h * 0.18)}px "JetBrains Mono", monospace`;
  ctx.fillText(subtitle, w / 2, h * 0.74);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function addSignBoard(
  parent: THREE.Group,
  tex: THREE.CanvasTexture,
  w: number,
  h: number,
  x: number,
  y: number,
  z: number,
  poleHeight = 0,
): void {
  const frame = new THREE.Mesh(
    new THREE.BoxGeometry(w + 0.24, h + 0.24, 0.14),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.65, roughness: 0.35 }),
  );
  frame.position.set(x, y, z);
  const mat = new THREE.MeshStandardMaterial({
    map: tex,
    emissive: 0xffffff,
    emissiveMap: tex,
    emissiveIntensity: 0.34,
    roughness: 0.35,
  });
  const front = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  front.position.set(x, y, z + 0.08);
  const back = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  back.rotation.y = Math.PI;
  back.position.set(x, y, z - 0.08);
  parent.add(frame, front, back);

  if (poleHeight > 0) {
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.75, roughness: 0.32 });
    const legL = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, poleHeight, 8), poleMat);
    legL.position.set(x - w * 0.38, y - h * 0.5 - poleHeight * 0.5, z);
    const legR = legL.clone();
    legR.position.x = x + w * 0.38;
    parent.add(legL, legR);
  }
}

function buildSpatialPaPillar(side: 'left' | 'right'): {
  group: THREE.Group;
  node: SpatialPaSpeakerNode;
} {
  const group = new THREE.Group();
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.82, roughness: 0.28 });
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 3.3, 10), poleMat);
  pole.position.y = 1.65;

  const box = new THREE.Mesh(
    new THREE.BoxGeometry(0.46, 0.62, 0.28),
    new THREE.MeshStandardMaterial({ color: 0x111827, metalness: 0.55, roughness: 0.4 }),
  );
  box.position.y = 3.2;

  const ledMat = new THREE.MeshBasicMaterial({
    color: side === 'left' ? 0xfcd34d : 0x38bdf8,
    transparent: true,
    opacity: 0.16,
  });
  const led = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.1, 0.04), ledMat);
  led.position.set(0, 3.4, 0.15);

  const waveMesh = new THREE.Mesh(
    new THREE.RingGeometry(0.22, 0.32, 24),
    new THREE.MeshBasicMaterial({
      color: side === 'left' ? 0xfcd34d : 0x7dd3fc,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  waveMesh.position.set(0, 3.16, 0.18);

  group.add(pole, box, led, waveMesh);
  return { group, node: { waveMesh, side, ledMat } };
}

function buildCompactBench(color: number): THREE.Group {
  const g = new THREE.Group();
  const metal = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.78, roughness: 0.32 });
  const cushion = new THREE.MeshStandardMaterial({ color, roughness: 0.6 });
  const seat = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.14, 0.58), cushion);
  seat.position.set(0, 0.44, 0);
  const back = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.48, 0.12), cushion);
  back.position.set(0, 0.72, -0.24);
  [-1.25, 0, 1.25].forEach((lx) => {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.42, 0.44), metal);
    leg.position.set(lx, 0.21, 0);
    g.add(leg);
  });
  g.add(seat, back);
  return g;
}

function buildSeatedFigure(seed: number, holdingPhone: boolean): THREE.Group {
  const g = new THREE.Group();
  const shirtPalette = [0x3b82f6, 0xe11d48, 0x10b981, 0xf59e0b, 0x8b5cf6, 0x475569, 0x0ea5e9];
  const skinPalette = [0xe8c4a0, 0xd4a57c, 0xc68e62, 0xf0d2b4];
  const torsoMat = new THREE.MeshStandardMaterial({ color: shirtPalette[seed % shirtPalette.length], roughness: 0.74 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: seed % 2 === 0 ? 0x1f2937 : 0x334155, roughness: 0.85 });
  const skinMat = new THREE.MeshStandardMaterial({ color: skinPalette[seed % skinPalette.length], roughness: 0.65 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x1c1714, roughness: 0.85 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.7 });

  const hips = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.12, 0.24), pantsMat);
  hips.position.set(0, 0.56, 0.02);
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.145, 0.3, 6, 10), torsoMat);
  torso.scale.set(1.06, 1, 0.72);
  torso.position.set(0, 0.84, -0.02);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.115, 12, 12), skinMat);
  head.name = 'head';
  head.position.set(0, 1.21, -0.02);
  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.119, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.58), hairMat);
  hair.position.set(0, 1.23, -0.03);
  g.add(hips, torso, head, hair);

  [-0.09, 0.09].forEach((lx) => {
    const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.1, 0.32), pantsMat);
    thigh.position.set(lx, 0.52, 0.15);
    const shin = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.44, 0.1), pantsMat);
    shin.position.set(lx, 0.24, 0.28);
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.075, 0.2), shoeMat);
    shoe.position.set(lx, 0.038, 0.32);
    g.add(thigh, shin, shoe);
  });

  const makeArm = (name: string, x: number, raised: boolean) => {
    const p = new THREE.Group();
    p.name = name;
    p.position.set(x, 1.0, 0);
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.044, 0.32, 4, 8), torsoMat);
    arm.position.y = -0.18;
    p.add(arm);
    if (raised) {
      p.rotation.x = -0.92;
      const phone = new THREE.Mesh(
        new THREE.BoxGeometry(0.09, 0.16, 0.02),
        new THREE.MeshBasicMaterial({ color: 0x7dd3fc }),
      );
      phone.position.set(0, -0.38, 0.06);
      p.add(phone);
    } else {
      p.rotation.x = -0.45;
    }
    g.add(p);
  };
  makeArm('armL', -0.21, false);
  makeArm('armR', 0.21, holdingPhone);
  return g;
}

function buildTaggedSuitcase(color: number, tagColor = 0xfcd34d): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(0.56, 0.38, 0.78),
    new THREE.MeshPhysicalMaterial({ color, roughness: 0.34, metalness: 0.26, clearcoat: 0.45 }),
  );
  body.position.y = 0.21;
  body.castShadow = true;
  const strap = new THREE.Mesh(
    new THREE.BoxGeometry(0.58, 0.06, 0.14),
    new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.8 }),
  );
  strap.position.y = 0.41;
  const handle = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.08, 0.05),
    new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.8, roughness: 0.25 }),
  );
  handle.position.set(0, 0.44, 0);
  const tag = new THREE.Mesh(
    new THREE.BoxGeometry(0.11, 0.02, 0.18),
    new THREE.MeshBasicMaterial({ color: tagColor }),
  );
  tag.position.set(0.14, 0.44, 0.16);
  g.add(body, strap, handle, tag);
  return g;
}

/**
 * Slow-scrolling multi-page departure/boarding board (8.5s per page, dwell bar,
 * readable ticker matching the TIA departure board experience).
 */
function drawTransitBoard(
  canvas: HTMLCanvasElement,
  hubCode: 'DXB' | 'ORD',
  airportLabel: string,
  countdownSec: number,
  ready: boolean,
  seqTime = 0,
): void {
  const ctx = canvas.getContext('2d')!;
  const w = canvas.width;
  const h = canvas.height;
  ctx.fillStyle = '#071121';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#fcd34d';
  ctx.fillRect(0, 0, w, 10);

  const pages = getTransitBoardPages(hubCode);
  const pageIdx = Math.floor(Math.max(0, seqTime) / 8.5) % pages.length;

  ctx.textAlign = 'left';
  ctx.fillStyle = '#f8fafc';
  ctx.font = '700 24px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(`${airportLabel.toUpperCase()} · DEPARTURES`, 22, 42);

  ctx.textAlign = 'right';
  const secs = Math.max(0, Math.ceil(countdownSec));
  const statusHead = ready ? 'BOARDING NOW' : `GATE IN 00:${String(secs).padStart(2, '0')}`;
  ctx.fillStyle = ready ? '#34d399' : '#fcd34d';
  ctx.font = '700 20px "JetBrains Mono", monospace';
  ctx.fillText(statusHead, w - 22, 42);

  ctx.fillStyle = '#0f2342';
  ctx.fillRect(0, 56, w, 26);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#93c5fd';
  ctx.font = '600 13px "JetBrains Mono", monospace';
  ctx.fillText('FLIGHT', 22, 74);
  ctx.fillText('DESTINATION', 148, 74);
  ctx.fillText('TIME', 356, 74);
  ctx.fillText('GATE', 488, 74);
  ctx.textAlign = 'right';
  ctx.fillText('STATUS', w - 22, 74);

  pages[pageIdx].forEach((r, i) => {
    const y = 108 + i * 38;
    ctx.fillStyle = i === 0 ? 'rgba(252,211,77,0.13)' : 'rgba(255,255,255,0.03)';
    ctx.fillRect(14, y - 16, w - 28, 32);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 17px "JetBrains Mono", monospace';
    ctx.fillText(r.flight, 22, y + 6);

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '600 16px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(r.dest, 148, y + 6);

    ctx.fillStyle = '#93c5fd';
    ctx.font = '700 16px "JetBrains Mono", monospace';
    ctx.fillText(r.time, 356, y + 6);

    ctx.fillStyle = '#fcd34d';
    ctx.font = '700 16px "JetBrains Mono", monospace';
    ctx.fillText(r.gate, 488, y + 6);

    ctx.textAlign = 'right';
    ctx.fillStyle = r.col;
    ctx.font = '700 15px "JetBrains Mono", monospace';
    ctx.fillText(r.status, w - 22, y + 6);
  });

  const notes =
    hubCode === 'DXB'
      ? [
          'PLEASE KEEP YOUR BELONGINGS WITH YOU AT ALL TIMES',
          'EK 235 TO CHICAGO · KEEP PASSPORT & BOARDING PASS READY',
          'APRON SHUTTLE BUS LOADS OUTSIDE GATE B14 FOR BOARDING',
        ]
      : [
          'PLEASE KEEP YOUR BELONGINGS WITH YOU AT ALL TIMES',
          'UA 2113 TO SIOUX FALLS · HAVE BOARDING PASS & ID READY',
          'APRON SHUTTLE BUS LOADS OUTSIDE GATE B12 FOR BOARDING',
        ];
  const noteIdx = Math.floor(Math.max(0, seqTime) / 8.5) % notes.length;
  ctx.fillStyle = '#0f2342';
  ctx.fillRect(0, h - 42, w, 42);
  ctx.fillStyle = '#fde68a';
  ctx.textAlign = 'center';
  ctx.font = '600 15px "JetBrains Mono", monospace';
  ctx.fillText(notes[noteIdx], w / 2, h - 16);

  const dwellFrac = (Math.max(0, seqTime) % 8.5) / 8.5;
  ctx.fillStyle = 'rgba(252,211,77,0.48)';
  ctx.fillRect(0, h - 4, w * dwellFrac, 4);
}

/**
 * Reusable Glass Apron Shuttle Bus with driver + visible seated/standing passengers.
 */
function buildGlassShuttleBus(
  bannerTitle: string,
  bannerSub: string,
  accentHex: number,
): {
  group: THREE.Group;
  riders: THREE.Group[];
  beacon: THREE.Mesh;
} {
  const bus = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, metalness: 0.3, roughness: 0.36 });
  const accentMat = new THREE.MeshStandardMaterial({ color: accentHex, metalness: 0.35, roughness: 0.38 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.72, metalness: 0.25 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xdbeafe,
    transparent: true,
    opacity: 0.28,
    roughness: 0.08,
    metalness: 0.2,
    depthWrite: false,
  });

  // Lower chassis deck & roof
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.76, 0.86, 9.6), bodyMat);
  chassis.position.set(0, 0.72, 0);
  chassis.castShadow = true;
  const trim = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.24, 9.64), accentMat);
  trim.position.set(0, 0.82, 0);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(2.78, 0.22, 9.62), bodyMat);
  roof.position.set(0, 2.86, 0);
  roof.castShadow = true;

  // Transparent cabin glass walls so passengers riding inside are clearly visible
  const glassL = new THREE.Mesh(new THREE.PlaneGeometry(9.2, 1.68), glassMat);
  glassL.rotation.y = -Math.PI / 2;
  glassL.position.set(-1.38, 1.96, 0);
  const glassR = glassL.clone();
  glassR.rotation.y = Math.PI / 2;
  glassR.position.set(1.38, 1.96, 0);
  const windshield = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.68), glassMat);
  windshield.position.set(0, 1.96, 4.78);
  const rearGlass = windshield.clone();
  rearGlass.rotation.y = Math.PI;
  rearGlass.position.set(0, 1.96, -4.78);

  // Subtle corner pillars
  [-1.34, 1.34].forEach((px) => {
    [-4.68, -1.6, 1.6, 4.68].forEach((pz) => {
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.72, 0.12), darkMat);
      p.position.set(px, 1.96, pz);
      bus.add(p);
    });
  });

  // Wheels flush on apron y = 0
  const wheelGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.28, 14);
  wheelGeo.rotateZ(Math.PI / 2);
  [
    [-1.32, 0.42, 3.0],
    [1.32, 0.42, 3.0],
    [-1.32, 0.42, -2.9],
    [1.32, 0.42, -2.9],
  ].forEach(([wx, wy, wz]) => {
    const wh = new THREE.Mesh(wheelGeo, darkMat);
    wh.position.set(wx, wy, wz);
    bus.add(wh);
  });

  // Headlights & amber roof beacon
  [-0.92, 0.92].forEach((hx) => {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.16, 0.08), new THREE.MeshBasicMaterial({ color: 0xfff3d0 }));
    hl.position.set(hx, 0.88, 4.82);
    bus.add(hl);
  });
  const beacon = new THREE.Mesh(
    new THREE.SphereGeometry(0.14, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xffa629 }),
  );
  beacon.position.set(0, 3.06, 3.6);

  // Destination banners on front & sides
  const bannerTex = makeCanvasSign(bannerTitle, bannerSub, '#0f172a', '#fcd34d', '#ffffff', 512, 112);
  const frontBanner = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 0.46), new THREE.MeshBasicMaterial({ map: bannerTex }));
  frontBanner.position.set(0, 2.74, 4.82);
  const sideL = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 0.42), new THREE.MeshBasicMaterial({ map: bannerTex }));
  sideL.rotation.y = -Math.PI / 2;
  sideL.position.set(-1.42, 1.02, 0);
  const sideR = sideL.clone();
  sideR.rotation.y = Math.PI / 2;
  sideR.position.set(1.42, 1.02, 0);

  bus.add(chassis, trim, roof, glassL, glassR, windshield, rearGlass, beacon, frontBanner, sideL, sideR);

  // Driver + 8 visible seated/standing passengers
  const driver = buildSeatedFigure(70, false);
  driver.scale.setScalar(0.84);
  driver.position.set(-0.6, 0.85, 3.4);
  bus.add(driver);

  const riders: THREE.Group[] = [];
  const slots: Array<{ x: number; z: number; seated: boolean; seed: number }> = [
    { x: -0.76, z: 2.0, seated: true, seed: 31 },
    { x: 0.76, z: 1.9, seated: true, seed: 32 },
    { x: -0.76, z: 0.6, seated: true, seed: 33 },
    { x: 0.76, z: 0.5, seated: true, seed: 34 },
    { x: 0.0, z: 1.2, seated: false, seed: 35 },
    { x: -0.76, z: -0.9, seated: true, seed: 36 },
    { x: 0.76, z: -1.0, seated: true, seed: 37 },
    { x: 0.0, z: -0.4, seated: false, seed: 38 },
  ];
  slots.forEach((slot) => {
    const p = slot.seated ? buildSeatedFigure(slot.seed, false) : buildHuman('passenger', slot.seed);
    p.scale.setScalar(0.82);
    p.position.set(slot.x, slot.seated ? 0.86 : 0.85, slot.z);
    p.visible = false;
    bus.add(p);
    riders.push(p);
  });

  return { group: bus, riders, beacon };
}

/**
 * Reusable 6-stage 3D Transit & Arrival Pavilion matching the full TIA experience pattern
 * for BOTH Dubai International Airport (DXB) and Chicago O'Hare (ORD):
 * - Stage 1 (0..9s):   Baggage Claim Carousel & Unpacking Suitcases
 * - Stage 2 (9..17.5s): Check-In & Boarding Pass Check
 * - Stage 3 (17.5..27s): Transit Waiting Lounge, Slow 8.5s Board & Spatial PA
 * - Stage 4 (27..35s):  Photo Stop, Friendly Greetings, Handshakes & Warm Hugs
 * - Stage 5 (35..41s):  Gate Boarding & Glass Apron Shuttle Loading
 * - Stage 6 (41..52s):  Apron Shuttle Ride with Passengers to the Parked Airliner
 */
export function buildTransitPavilion(opts: {
  hubCode: 'DXB' | 'ORD';
  airportLabel: string;
  flightLine: string;
  accentHex: number;
  shuttleDir: -1 | 1;
  tex: TextureBundle3D;
}): TransitPavilionRig {
  const root = new THREE.Group();
  root.name = `transit-pavilion-${opts.hubCode.toLowerCase()}`;

  const pad = new THREE.Mesh(
    new THREE.BoxGeometry(28, 0.16, 17),
    new THREE.MeshStandardMaterial({ color: 0xc8d1de, roughness: 0.48, metalness: 0.1 }),
  );
  pad.position.set(0, 0.08, 0);
  pad.receiveShadow = true;
  root.add(pad);

  const canopy = new THREE.Mesh(
    new THREE.BoxGeometry(29, 0.34, 18),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.68, roughness: 0.35 }),
  );
  canopy.position.set(0, 5.4, 0);
  canopy.castShadow = true;
  root.add(canopy);

  const steelMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.8, roughness: 0.3 });
  [-13.2, 13.2].forEach((px) => {
    [-7.6, 7.6].forEach((pz) => {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 5.3, 10), steelMat);
      col.position.set(px, 2.75, pz);
      root.add(col);
    });
  });

  // Spatial Left/Right PA speaker pillars across the pavilion
  const paNodes: SpatialPaSpeakerNode[] = [];
  [
    { x: -12.4, z: 3.6, side: 'left' as const },
    { x: -3.2, z: 5.2, side: 'left' as const },
    { x: 4.8, z: 5.2, side: 'right' as const },
    { x: 12.4, z: 3.6, side: 'right' as const },
  ].forEach((cfg) => {
    const { group, node } = buildSpatialPaPillar(cfg.side);
    group.position.set(cfg.x, 0.16, cfg.z);
    root.add(group);
    paNodes.push(node);
  });

  // --- ZONE A (left): Baggage Claim Carousel + Unpacking Open-Lid Suitcase ---
  const beltBase = new THREE.Mesh(
    new THREE.TorusGeometry(2.55, 0.46, 10, 32),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85 }),
  );
  beltBase.rotation.x = Math.PI / 2;
  beltBase.scale.set(1.25, 0.8, 1);
  beltBase.position.set(-8.2, 0.56, -1.8);
  root.add(beltBase);

  const centerIsland = new THREE.Mesh(
    new THREE.CylinderGeometry(1.75, 1.85, 0.9, 20),
    new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.35, roughness: 0.5 }),
  );
  centerIsland.scale.set(1.25, 1, 0.72);
  centerIsland.position.set(-8.2, 0.52, -1.8);
  root.add(centerIsland);

  const claimSignTex = makeCanvasSign('BAGGAGE CLAIM', `${opts.airportLabel} · UNLOAD`, '#0f172a', '#38bdf8');
  addSignBoard(root, claimSignTex, 4.4, 1.1, -8.2, 3.85, -1.8, 2.3);

  const carouselBags: Array<{ mesh: THREE.Group; phase: number }> = [];
  const bagColors = [0x9f1239, 0x1d4ed8, 0x0f766e, 0xd97706, 0x374151];
  for (let i = 0; i < 5; i++) {
    const b = buildTaggedSuitcase(bagColors[i % bagColors.length], i % 2 === 0 ? 0xfcd34d : 0x38bdf8);
    root.add(b);
    carouselBags.push({ mesh: b, phase: (i / 5) * Math.PI * 2 });
  }

  // Open-lid unpacking suitcase on luggage stand next to carousel
  const unpackStand = new THREE.Mesh(
    new THREE.BoxGeometry(1.3, 0.55, 0.9),
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.6 }),
  );
  unpackStand.position.set(-10.8, 0.44, 1.8);
  const unpackBase = new THREE.Mesh(
    new THREE.BoxGeometry(0.84, 0.24, 0.58),
    new THREE.MeshStandardMaterial({ color: 0x9f1239, roughness: 0.38 }),
  );
  unpackBase.position.set(-10.8, 0.84, 1.8);
  const unpackLidPivot = new THREE.Group();
  unpackLidPivot.position.set(-10.8, 0.96, 1.51);
  const unpackLid = new THREE.Mesh(
    new THREE.BoxGeometry(0.84, 0.08, 0.58),
    new THREE.MeshStandardMaterial({ color: 0x881337, roughness: 0.38 }),
  );
  unpackLid.position.set(0, 0.04, 0.29);
  unpackLidPivot.add(unpackLid);
  root.add(unpackStand, unpackBase, unpackLidPivot);

  const claimingTraveler = buildHuman('passenger', 12);
  claimingTraveler.position.set(-8.2, 0.16, 1.3);
  claimingTraveler.rotation.y = Math.PI;
  root.add(claimingTraveler);

  // --- ZONE A2 (front-left center): Check-In & Boarding Pass Scan Desk ---
  const desk = new THREE.Mesh(
    new THREE.BoxGeometry(2.9, 1.04, 0.9),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.35 }),
  );
  desk.position.set(-3.4, 0.68, 2.2);
  const scannerPad = new THREE.Mesh(
    new THREE.BoxGeometry(0.46, 0.08, 0.4),
    new THREE.MeshBasicMaterial({ color: 0x34d399 }),
  );
  scannerPad.position.set(-2.9, 1.24, 2.2);
  const checkSignTex = makeCanvasSign(
    'BOARDING PASS',
    opts.hubCode === 'DXB' ? 'EK 235 · GATE B14' : 'UA 2113 · GATE B12',
    '#0f172a',
    '#34d399',
  );
  addSignBoard(root, checkSignTex, 3.2, 0.85, -3.4, 2.85, 1.85, 1.2);
  const agent = buildHuman('staff', 44);
  agent.position.set(-3.4, 0.16, 1.2);
  agent.rotation.y = 0;
  const checkTraveler = buildHuman('passenger', 19);
  checkTraveler.position.set(-3.4, 0.16, 3.3);
  checkTraveler.rotation.y = Math.PI;
  root.add(desk, scannerPad, agent, checkTraveler);

  // --- ZONE B (center): Transit Waiting Lounge + Slow 8.5s Departure Board ---
  const boardCanvas = document.createElement('canvas');
  boardCanvas.width = 640;
  boardCanvas.height = 300;
  drawTransitBoard(boardCanvas, opts.hubCode, opts.airportLabel, 10, false, 0);
  const boardTex = new THREE.CanvasTexture(boardCanvas);
  boardTex.colorSpace = THREE.SRGBColorSpace;
  addSignBoard(root, boardTex, 6.2, 2.9, 1.2, 3.65, -4.8, 1.8);

  const seated: THREE.Group[] = [];
  [
    [-0.9, -0.6],
    [3.5, -0.6],
    [1.3, 2.3],
  ].forEach(([bx, bz], bIdx) => {
    const bench = buildCompactBench(opts.accentHex);
    bench.position.set(bx, 0.16, bz);
    root.add(bench);
    [-1.05, 0, 1.05].forEach((ox, sIdx) => {
      if (bIdx === 2 && sIdx === 1) return;
      const sitter = buildSeatedFigure(bIdx * 4 + sIdx + 3, (bIdx + sIdx) % 2 === 0);
      sitter.position.set(bx + ox, 0.16, bz + 0.04);
      root.add(sitter);
      seated.push(sitter);
    });
  });

  // --- ZONE C (right): Photo Stop, Friendly Greetings, Handshakes & Warm Hugs ---
  const meetSignTex = makeCanvasSign('PHOTO & MEETUP', 'GREETINGS · NEW FRIENDS', '#0f172a', '#fcd34d');
  addSignBoard(root, meetSignTex, 4.4, 1.05, 9.2, 3.8, -2.0, 2.3);

  const hugPairA = buildHuman('passenger', 21);
  const hugPairB = buildHuman('passenger', 24);
  hugPairA.position.set(8.2, 0.16, 1.2);
  hugPairB.position.set(9.7, 0.16, 1.2);
  hugPairA.rotation.y = Math.PI / 2;
  hugPairB.rotation.y = -Math.PI / 2;

  const greeterFriend = buildHuman('passenger', 28);
  greeterFriend.position.set(11.1, 0.16, 0.1);
  greeterFriend.rotation.y = -Math.PI * 0.65;

  const photoFriend = buildHuman('passenger', 39);
  photoFriend.position.set(9.0, 0.16, 3.6);
  photoFriend.rotation.y = Math.PI;
  const photoFlash = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: opts.tex.glowSprite,
      color: 0xffffff,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  photoFlash.position.set(9.0, 1.65, 3.2);
  photoFlash.scale.set(1.2, 1.2, 1);
  root.add(hugPairA, hugPairB, greeterFriend, photoFriend, photoFlash);

  // --- ZONE D (curb -> aircraft): Gate Sign, Loading Queue & Glass Apron Shuttle ---
  const gateCode = opts.hubCode === 'DXB' ? 'GATE B14' : 'GATE B12';
  const gateSignTex = makeCanvasSign(
    gateCode,
    opts.hubCode === 'DXB' ? 'SHUTTLE TO EK 235' : 'SHUTTLE TO UA 2113',
    '#0f172a',
    '#34d399',
  );
  addSignBoard(root, gateSignTex, 4.0, 0.96, 6.2, 3.4, 7.6, 2.0);

  const busRig = buildGlassShuttleBus(
    opts.hubCode === 'DXB' ? 'TRANSFER · EK 235' : 'TRANSFER · UA 2113',
    opts.hubCode === 'DXB' ? 'GATE B14 → AIRCRAFT' : 'GATE B12 → AIRCRAFT',
    opts.accentHex,
  );
  root.add(busRig.group);

  // Smooth CatmullRomCurve3 tarmac shuttle transfer from pavilion curb to parked hero airliner near world (0, 0, -5)
  const shuttleRoute = new THREE.CatmullRomCurve3(
    [
      new THREE.Vector3(6.2, 0, 10.6),
      new THREE.Vector3(16.0 * opts.shuttleDir, 0, 11.4),
      new THREE.Vector3(34.0 * opts.shuttleDir, 0, 8.2),
      new THREE.Vector3(48.0 * opts.shuttleDir, 0, 1.0),
      new THREE.Vector3(54.5 * opts.shuttleDir, 0, -5.5),
    ],
    false,
    'catmullrom',
    0.45,
  );
  const _busPt = new THREE.Vector3();
  const _busTan = new THREE.Vector3();

  const loadingQueue: THREE.Group[] = [];
  for (let i = 0; i < 6; i++) {
    const bp = buildHuman('passenger', 60 + i);
    bp.position.set(5.6 + (i % 2) * 0.9, 0.16, 4.6 + Math.floor(i / 2) * 1.1);
    bp.visible = false;
    root.add(bp);
    loadingQueue.push(bp);
  }

  let lastBoardKey = -1;

  const update = (totalTime: number, seqTime: number): TransitStoryStatus => {
    const t = Math.max(0, Math.min(TRANSIT_SEQUENCE_DURATION, seqTime));
    const completed = seqTime >= TRANSIT_SEQUENCE_DURATION;

    // Carousel suitcases glide steadily
    carouselBags.forEach((item) => {
      const ang = item.phase + totalTime * 0.55;
      item.mesh.position.set(
        -8.2 + Math.cos(ang) * 3.15,
        0.92,
        -1.8 + Math.sin(ang) * 2.02,
      );
      item.mesh.rotation.y = -ang;
    });

    // Unpacking suitcase opens smoothly during Stage 1 (0..9s)
    const unpackK = THREE.MathUtils.smoothstep(t, 1.8, 4.4);
    unpackLidPivot.rotation.x = THREE.MathUtils.lerp(0, -1.75, unpackK);

    // Claiming traveler reaches toward belt
    const caR = claimingTraveler.getObjectByName('armR');
    if (caR) caR.rotation.x = -0.55 + Math.sin(totalTime * 1.8) * 0.22;

    // Boarding pass check scan animation during Stage 2 (9..17.5s)
    const scanK = THREE.MathUtils.smoothstep(t, 10.5, 13.5);
    checkTraveler.position.z = THREE.MathUtils.lerp(3.5, 2.75, scanK);
    const ctR = checkTraveler.getObjectByName('armR');
    if (ctR) ctR.rotation.x = t >= 9.0 && t < 17.5 ? -1.15 + Math.sin(totalTime * 2.2) * 0.1 : 0;

    // Seated crowd idle motion
    seated.forEach((s, idx) => {
      const head = s.getObjectByName('head');
      if (head) head.rotation.y = Math.sin(totalTime * 0.6 + idx * 1.1) * 0.14;
    });

    // Slow departure/boarding board (8.5s per page, 0.85s dwell progress tick)
    const countdown = t < 17.5 ? 10 : Math.max(0, 35.0 - t);
    const ready = t >= 35.0;
    const displaySec = Math.ceil(countdown / 2) * 2;
    const boardTick = Math.floor(t / 0.85);
    if (boardTick !== lastBoardKey) {
      lastBoardKey = boardTick;
      drawTransitBoard(boardCanvas, opts.hubCode, opts.airportLabel, displaySec, ready, t);
      boardTex.needsUpdate = true;
    }

    // Spatial PA speaker rings pulse on active left/right side
    const paCue = getActiveTransitPaCue(opts.hubCode, t);
    paNodes.forEach((sp, idx) => {
      const lit = paCue !== null && (paCue.side === 'both' || paCue.side === sp.side);
      const wp = (totalTime * 0.36 + idx * 0.35) % 1;
      const sc = lit ? 1 + wp * 2.6 : 1;
      sp.waveMesh.scale.set(sc, sc, 1);
      (sp.waveMesh.material as THREE.MeshBasicMaterial).opacity = lit ? (1 - wp) * 0.44 : 0;
      sp.ledMat.opacity = lit ? 0.55 + Math.sin(totalTime * 2.5) * 0.25 : 0.14;
    });

    // Photo flashes + wave -> handshake -> warm hug sway at Zone C (27..35s)
    const p1 = Math.max(0, 1 - Math.abs(t - 28.4) / 0.28);
    const p2 = Math.max(0, 1 - Math.abs(t - 30.2) / 0.28);
    const flash = Math.max(p1, p2);
    (photoFlash.material as THREE.SpriteMaterial).opacity = flash * 0.88;
    const fs = 0.9 + flash * 1.9;
    photoFlash.scale.set(fs, fs, 1);

    const approachK = THREE.MathUtils.smoothstep(t, 27.5, 30.5);
    hugPairA.position.x = THREE.MathUtils.lerp(8.2, 8.75, approachK);
    hugPairB.position.x = THREE.MathUtils.lerp(9.7, 9.15, approachK);
    const aL = hugPairA.getObjectByName('armL');
    const aR = hugPairA.getObjectByName('armR');
    const bL = hugPairB.getObjectByName('armL');
    const bR = hugPairB.getObjectByName('armR');
    if (t < 27.5) {
      if (aR) aR.rotation.x = -2.1 + Math.sin(totalTime * 2.2) * 0.18;
      if (bL) bL.rotation.x = -2.1 + Math.sin(totalTime * 2.2 + 0.5) * 0.18;
      if (aL) aL.rotation.x = 0;
      if (bR) bR.rotation.x = 0;
      hugPairA.rotation.z = 0;
      hugPairB.rotation.z = 0;
    } else if (t < 30.8) {
      // Friendly handshake
      if (aR) aR.rotation.x = -1.25 + Math.sin(totalTime * 4.0) * 0.1;
      if (bR) bR.rotation.x = -1.25 - Math.sin(totalTime * 4.0) * 0.1;
    } else {
      // Warm hug embrace + gentle sway
      const sway = Math.sin(totalTime * 1.9) * 0.04;
      hugPairA.rotation.z = sway;
      hugPairB.rotation.z = -sway;
      if (aL) { aL.rotation.x = -1.35; aL.rotation.z = -0.35; }
      if (aR) { aR.rotation.x = -1.35; aR.rotation.z = 0.35; }
      if (bL) { bL.rotation.x = -1.35; bL.rotation.z = -0.35; }
      if (bR) { bR.rotation.x = -1.35; bR.rotation.z = 0.35; }
    }
    const gArm = greeterFriend.getObjectByName('armR');
    if (gArm) gArm.rotation.x = -2.2 + Math.sin(totalTime * 2.5) * 0.2;

    // Gate boarding queue walks into waiting glass shuttle bus (35..41s)
    loadingQueue.forEach((bp, i) => {
      if (t >= 34.5 && t < 41.0) {
        const localK = THREE.MathUtils.clamp((t - (34.6 + i * 0.65)) / 2.2, 0, 1);
        bp.visible = localK > 0 && localK < 0.99;
        bp.position.set(
          THREE.MathUtils.lerp(5.5 + (i % 2) * 0.9, 6.2, localK),
          0.16,
          THREE.MathUtils.lerp(4.6, 10.2, localK),
        );
        bp.rotation.y = 0;
        const bL2 = bp.getObjectByName('legL');
        const bR2 = bp.getObjectByName('legR');
        if (bL2 && bR2) {
          const st = Math.sin(totalTime * 4.4 + i) * 0.32;
          bL2.rotation.x = st;
          bR2.rotation.x = -st;
        }
      } else {
        bp.visible = false;
      }
    });

    // Passengers visibly fill seats & aisle inside the glass shuttle bus
    busRig.riders.forEach((rider, idx) => {
      rider.visible = t >= 35.2 + idx * 0.52;
    });

    // Smooth one-way apron shuttle ride with passengers (41..52s) — zero instant teleport!
    busRig.beacon.visible = Math.sin(totalTime * 6.5) > 0.1;
    const driveRaw = THREE.MathUtils.clamp((t - 41.0) / 10.0, 0, 1);
    const driveK = driveRaw * driveRaw * (3 - 2 * driveRaw);
    shuttleRoute.getPointAt(driveK, _busPt);
    shuttleRoute.getTangentAt(driveK, _busTan);
    busRig.group.position.copy(_busPt);
    busRig.group.rotation.y = Math.atan2(_busTan.x, _busTan.z);

    if (t < 9.0) {
      return {
        subStepIndex: 1,
        subStepTotal: 6,
        progress: t / TRANSIT_SEQUENCE_DURATION,
        completed,
        label: `${opts.airportLabel} 1/6 · Baggage Claim & Unpacking Suitcases`,
        paCue,
      };
    }
    if (t < 17.5) {
      return {
        subStepIndex: 2,
        subStepTotal: 6,
        progress: t / TRANSIT_SEQUENCE_DURATION,
        completed,
        label: `${opts.airportLabel} 2/6 · Check-In & Boarding Pass Check`,
        paCue,
      };
    }
    if (t < 27.0) {
      return {
        subStepIndex: 3,
        subStepTotal: 6,
        progress: t / TRANSIT_SEQUENCE_DURATION,
        completed,
        label: `${opts.airportLabel} 3/6 · Transit Waiting Lounge · Gate in 00:${String(displaySec).padStart(2, '0')}`,
        paCue,
      };
    }
    if (t < 35.0) {
      return {
        subStepIndex: 4,
        subStepTotal: 6,
        progress: t / TRANSIT_SEQUENCE_DURATION,
        completed,
        label: `${opts.airportLabel} 4/6 · Photo Stop, Handshakes & Warm Hugs`,
        paCue,
      };
    }
    if (t < 41.0) {
      return {
        subStepIndex: 5,
        subStepTotal: 6,
        progress: t / TRANSIT_SEQUENCE_DURATION,
        completed,
        label: `${opts.airportLabel} 5/6 · ${gateCode} Boarding & Shuttle Loading`,
        paCue,
      };
    }
    return {
      subStepIndex: 6,
      subStepTotal: 6,
      progress: t / TRANSIT_SEQUENCE_DURATION,
      completed,
      label: `${opts.airportLabel} 6/6 · Apron Shuttle Transfer to Aircraft`,
      paCue: null,
    };
  };

  return { root, update };
}

/**
 * Vermillion Arrival Courtyard beside 208 E Cherry Street, Apt 101:
 * Parked SUV, unloaded tagged suitcases on the snowy walkway,
 * friendly greetings/handshakes, and warm welcome hugs before knocking on the door.
 */
export function buildVermillionArrivalStory(): VermillionArrivalRig {
  const root = new THREE.Group();
  root.name = 'vermillion-arrival-story';

  const suv = buildRoadSedan(0x1f2f46);
  suv.scale.set(1.18, 1.24, 1.15);
  suv.position.set(-5.8, 0, 5.2);
  suv.rotation.y = Math.PI * 0.16;
  root.add(suv);

  const bag1 = buildTaggedSuitcase(0x8b1e24, 0xfcd34d);
  bag1.position.set(-2.9, 0.02, 4.9);
  bag1.rotation.y = 0.25;
  const bag2 = buildTaggedSuitcase(0x1e3a5f, 0x38bdf8);
  bag2.position.set(-2.25, 0.02, 4.5);
  bag2.rotation.y = -0.18;
  root.add(bag1, bag2);

  const welcomeTex = makeCanvasSign('WELCOME HOME', 'VERMILLION, SD · APT 101', '#0c1528', '#fcd34d', '#f8fafc', 512, 132);
  addSignBoard(root, welcomeTex, 2.8, 0.72, 4.0, 1.65, 4.4, 1.25);

  const traveler = buildHuman('passenger', 27);
  const host = buildHuman('passenger', 5);
  const friend = buildHuman('passenger', 14);
  traveler.position.set(-1.3, 0, 4.2);
  traveler.rotation.y = Math.PI * 0.42;
  host.position.set(1.2, 0, 3.8);
  host.rotation.y = -Math.PI * 0.45;
  friend.position.set(2.35, 0, 4.4);
  friend.rotation.y = -Math.PI * 0.58;
  root.add(traveler, host, friend);

  const update = (totalTime: number, seqTime: number): TransitStoryStatus => {
    const t = Math.max(0, Math.min(VERMILLION_ARRIVAL_DURATION, seqTime));
    const completed = seqTime >= VERMILLION_ARRIVAL_DURATION;

    const walkK = THREE.MathUtils.smoothstep(t, 1.0, 5.2);
    traveler.position.x = THREE.MathUtils.lerp(-1.3, 0.35, walkK);
    host.position.x = THREE.MathUtils.lerp(1.2, 0.72, walkK);
    traveler.position.z = THREE.MathUtils.lerp(4.2, 3.9, walkK);

    const tL = traveler.getObjectByName('armL');
    const tR = traveler.getObjectByName('armR');
    const hL = host.getObjectByName('armL');
    const hR = host.getObjectByName('armR');
    const fR = friend.getObjectByName('armR');

    if (fR) fR.rotation.x = -2.15 + Math.sin(totalTime * 2.2) * 0.16;

    if (t < 4.5) {
      if (tR) tR.rotation.x = -1.9 + Math.sin(totalTime * 2.2) * 0.15;
      if (hR) hR.rotation.x = -1.9 + Math.sin(totalTime * 2.2 + 0.6) * 0.15;
    } else if (t < 7.2) {
      if (tR) tR.rotation.x = -1.25 + Math.sin(totalTime * 3.8) * 0.08;
      if (hR) hR.rotation.x = -1.25 - Math.sin(totalTime * 3.8) * 0.08;
    } else {
      const sway = Math.sin(totalTime * 1.7) * 0.035;
      traveler.rotation.z = sway;
      host.rotation.z = -sway;
      if (tL) { tL.rotation.x = -1.35; tL.rotation.z = -0.35; }
      if (tR) { tR.rotation.x = -1.35; tR.rotation.z = 0.35; }
      if (hL) { hL.rotation.x = -1.35; hL.rotation.z = -0.35; }
      if (hR) { hR.rotation.x = -1.35; hR.rotation.z = 0.35; }
    }

    if (t < 4.5) {
      return {
        subStepIndex: 1,
        subStepTotal: 3,
        progress: t / VERMILLION_ARRIVAL_DURATION,
        completed,
        label: 'Vermillion 1/3 · Unloading Tagged Suitcases from SUV',
        paCue: null,
      };
    }
    if (t < 7.2) {
      return {
        subStepIndex: 2,
        subStepTotal: 3,
        progress: t / VERMILLION_ARRIVAL_DURATION,
        completed,
        label: 'Vermillion 2/3 · Friendly Greetings & Handshakes',
        paCue: null,
      };
    }
    return {
      subStepIndex: 3,
      subStepTotal: 3,
      progress: t / VERMILLION_ARRIVAL_DURATION,
      completed,
      label: 'Vermillion 3/3 · Warm Welcome Hugs · Knock to Unlock Apt 101',
      paCue: null,
    };
  };

  return { root, update };
}
