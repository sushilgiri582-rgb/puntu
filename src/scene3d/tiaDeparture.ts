import * as THREE from 'three';
import { buildHuman, buildRoadSedan } from './models';
import { TextureBundle3D } from './textures';

export interface DepartureCrowdMember {
  obj: THREE.Group;
  mode: 'wave' | 'photo' | 'phone' | 'idle' | 'seated' | 'seatedPhone';
  phase: number;
  flashSprite?: THREE.Sprite;
  phoneGlow?: THREE.MeshBasicMaterial;
}

export interface TiaDeparturePaCue {
  key: string;
  speaker: string;
  text: string;
  side: 'left' | 'right' | 'both';
}

export interface SpatialPaSpeaker {
  mesh: THREE.Mesh;
  side: 'left' | 'right';
  ledMat: THREE.MeshBasicMaterial;
}

export interface TiaDepartureRig {
  root: THREE.Group;
  taxi: THREE.Group;
  taxiBrakes: THREE.MeshBasicMaterial;
  crowd: DepartureCrowdMember[];
  photoTraveler: THREE.Group;
  photoFlashSprite: THREE.Sprite;
  trolleyTraveller: THREE.Group;
  xrayBag: THREE.Mesh;
  paWaves: SpatialPaSpeaker[];
  departureBoardTex: THREE.CanvasTexture;
  departureBoardCanvas: HTMLCanvasElement;
  boardingPulseMat: THREE.MeshBasicMaterial;
  transferBus: THREE.Group;
  lastBoardTick: number;
  update: (totalTime: number, seqTime: number, dt: number) => TiaDepartureStatus;
}

export interface TiaDepartureStatus {
  stageIndex: number;
  subStepIndex: number;
  subStepTotal: number;
  progress: number;
  completed: boolean;
  label: string;
  paCue: TiaDeparturePaCue | null;
}

export const TIA_SEQUENCE_DURATION = 104.0;

const TIA_STAGES: Array<{ start: number; end: number; label: string }> = [
  { start: 0.0, end: 7.5, label: 'TIA 1/13 · Luggage Packing, Zipping & Tagging' },
  { start: 7.5, end: 15.0, label: 'TIA 2/13 · Welcome Main Gate & Parking' },
  { start: 15.0, end: 22.0, label: 'TIA 3/13 · Taxi Arrives at Drop-Off Curb' },
  { start: 22.0, end: 32.0, label: 'TIA 4/13 · Family Goodbye & Group Photo Moment' },
  { start: 32.0, end: 39.5, label: 'TIA 5/13 · Luggage Trolley Walk' },
  { start: 39.5, end: 47.0, label: 'TIA 6/13 · Check-In & Weight Check (23.4 kg)' },
  { start: 47.0, end: 54.5, label: 'TIA 7/13 · Baggage & Security X-Ray Screening' },
  { start: 54.5, end: 62.0, label: 'TIA 8/13 · Immigration Passport Control' },
  { start: 62.0, end: 69.0, label: 'TIA 9/13 · Ticket & Boarding Pass Check' },
  { start: 69.0, end: 77.5, label: 'TIA 10/13 · Waiting Lounge & Rotating PA Calls' },
  { start: 77.5, end: 84.0, label: 'TIA 11/13 · Himalayan Java, Restaurant & Mart' },
  { start: 84.0, end: 90.0, label: 'TIA 12/13 · Gate 2 Boarding & Shuttle Loading' },
  { start: 90.0, end: 104.0, label: 'TIA 13/13 · Apron Shuttle Ride to EK 2154 / FZ 574' },
];

const TIA_PA_ROTATION: Array<{ start: number; end: number; cue: TiaDeparturePaCue }> = [
  {
    start: 22.8,
    end: 30.8,
    cue: {
      key: 'tia-pa-photo',
      speaker: 'TIA Outdoor PA · Left Speaker',
      text: 'Welcome to Tribhuvan Intl. Please keep your belongings with you at all times. कृपया आफ्नो सामान आफ्नै साथमा राख्नुहोला।',
      side: 'left',
    },
  },
  {
    start: 40.5,
    end: 47.0,
    cue: {
      key: 'tia-pa-checkin',
      speaker: 'TIA Hall PA · Right Speaker',
      text: 'Check-in open for EK 2154 / FZ 574 to Dubai (DXB). Please verify baggage weight before proceeding to security.',
      side: 'right',
    },
  },
  {
    start: 48.2,
    end: 55.2,
    cue: {
      key: 'tia-pa-security',
      speaker: 'TIA Security PA · Left Speaker',
      text: 'Baggage reminder: place electronics and cabin bags in X-ray trays. कृपया सुरक्षा जाँचमा सहयोग गर्नुहोला।',
      side: 'left',
    },
  },
  {
    start: 62.2,
    end: 68.8,
    cue: {
      key: 'tia-pa-bpass',
      speaker: 'TIA Gate Check PA · Both Sides',
      text: 'Boarding pass check: please keep your passport and boarding pass ready for scanning ahead of the waiting lounge.',
      side: 'both',
    },
  },
  {
    start: 69.8,
    end: 77.2,
    cue: {
      key: 'tia-pa-lounge-1',
      speaker: 'TIA Lounge PA · Left Speaker',
      text: 'Gate call: EK 2154 / FZ 574 to Dubai departs 23:55 NPT from Gate 2. Please keep your belongings with you.',
      side: 'left',
    },
  },
  {
    start: 78.2,
    end: 83.8,
    cue: {
      key: 'tia-pa-lounge-2',
      speaker: 'TIA Concourse PA · Right Speaker',
      text: 'Courtesy notice: Himalayan Java, dining, and duty-free are open. Onward flight EK 235 to Chicago is on time.',
      side: 'right',
    },
  },
  {
    start: 84.5,
    end: 89.8,
    cue: {
      key: 'tia-pa-gate2',
      speaker: 'TIA Gate 2 PA · Both Sides',
      text: 'Final call Gate 2: apron shuttle bus is loading for Stand 2 aircraft boarding. सुरक्षित यात्राको शुभकामना।',
      side: 'both',
    },
  },
];

function getActivePaCue(seqTime: number): TiaDeparturePaCue | null {
  // Cleanly stop all terminal PA announcements once shuttle transfer begins (t >= 90s)
  if (seqTime >= 90.0) return null;
  const hit = TIA_PA_ROTATION.find((entry) => seqTime >= entry.start && seqTime < entry.end);
  return hit ? hit.cue : null;
}

export function getTiaDepartureStatus(seqTime: number): TiaDepartureStatus {
  const clamped = Math.max(0, Math.min(TIA_SEQUENCE_DURATION, seqTime));
  const completed = seqTime >= TIA_SEQUENCE_DURATION;
  const idx = TIA_STAGES.findIndex((s) => clamped >= s.start && clamped < s.end);
  const safeIdx = completed ? TIA_STAGES.length - 1 : idx >= 0 ? idx : 0;
  return {
    stageIndex: safeIdx,
    subStepIndex: safeIdx + 1,
    subStepTotal: TIA_STAGES.length,
    progress: clamped / TIA_SEQUENCE_DURATION,
    completed,
    label: TIA_STAGES[safeIdx].label,
    paCue: getActivePaCue(clamped),
  };
}

function makeSignTexture(
  title: string,
  subtitle: string | undefined,
  bg: string,
  accent: string,
  textColor = '#f8fafc',
  w = 768,
  h = 192,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = accent;
  ctx.fillRect(0, 0, w, 12);
  ctx.fillRect(0, h - 8, w, 8);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = textColor;
  ctx.font = subtitle ? `700 ${Math.round(h * 0.34)}px "Plus Jakarta Sans", system-ui, sans-serif` : `700 ${Math.round(h * 0.4)}px "Plus Jakarta Sans", system-ui, sans-serif`;
  ctx.fillText(title, w / 2, subtitle ? h * 0.42 : h * 0.52);

  if (subtitle) {
    ctx.fillStyle = accent;
    ctx.font = `600 ${Math.round(h * 0.17)}px "JetBrains Mono", monospace`;
    ctx.fillText(subtitle, w / 2, h * 0.74);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function drawDepartureBoard(canvas: HTMLCanvasElement, page: number, seqTime = 0): void {
  const ctx = canvas.getContext('2d')!;
  const w = canvas.width;
  const h = canvas.height;
  ctx.fillStyle = '#071121';
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = '#d4a853';
  ctx.fillRect(0, 0, w, 10);
  ctx.fillStyle = '#0f2342';
  ctx.fillRect(0, 10, w, 52);

  // Live advancing Nepal clock (22:48 -> 23:18 NPT across departure sequence)
  const totalMin = 22 * 60 + 48 + Math.floor((Math.max(0, seqTime) / TIA_SEQUENCE_DURATION) * 30);
  const hh = String(Math.floor(totalMin / 60) % 24).padStart(2, '0');
  const mm = String(totalMin % 60).padStart(2, '0');
  const pageIdx = page % 2;

  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fcd34d';
  ctx.font = '700 23px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('DEPARTURES · TRIBHUVAN INT’L (KTM)', 22, 36);

  const paActive = seqTime < 90 && getActivePaCue(seqTime) !== null;
  ctx.textAlign = 'right';
  ctx.fillStyle = paActive ? '#34d399' : '#e2e8f0';
  ctx.font = '700 19px "JetBrains Mono", monospace';
  ctx.fillText(`${hh}:${mm} NPT · P${pageIdx + 1}/2${paActive ? ' · PA' : ''}`, w - 22, 36);

  const ekStatus =
    seqTime >= 90 ? 'BUS EN ROUTE' : seqTime >= 84 ? 'BUS LOADING' : seqTime >= 69 ? 'BOARDING' : 'CHECK-IN';

  const pages = [
    [
      { flight: 'EK 2154 / FZ 574', dest: 'DUBAI (DXB)', time: '23:55', gate: 'G2', status: ekStatus, col: '#fcd34d' },
      { flight: 'EK 235 (CONN)', dest: 'CHICAGO (ORD)', time: '09:55', gate: 'T3', status: 'ON TIME', col: '#6ee7b7' },
      { flight: 'QR 647', dest: 'DOHA (DOH)', time: '01:20', gate: 'G4', status: 'CHECK-IN', col: '#93c5fd' },
    ],
    [
      { flight: 'EK 2154 / FZ 574', dest: 'DUBAI (DXB)', time: '23:55', gate: 'G2', status: ekStatus, col: '#fcd34d' },
      { flight: 'AI 214', dest: 'NEW DELHI (DEL)', time: '00:40', gate: 'G3', status: 'ON TIME', col: '#6ee7b7' },
      { flight: 'TG 320', dest: 'BANGKOK (BKK)', time: '01:55', gate: 'G1', status: 'SCHEDULED', col: '#93c5fd' },
    ],
  ];

  pages[pageIdx].forEach((r, i) => {
    const y = 92 + i * 44;
    ctx.fillStyle = i === 0 ? 'rgba(252,211,77,0.13)' : 'rgba(255,255,255,0.03)';
    ctx.fillRect(14, y - 18, w - 28, 36);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 20px "JetBrains Mono", monospace';
    ctx.fillText(r.flight, 24, y + 1);

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '600 18px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(r.dest, 260, y + 1);

    ctx.fillStyle = '#93c5fd';
    ctx.font = '700 19px "JetBrains Mono", monospace';
    ctx.fillText(r.time, 440, y + 1);

    ctx.fillStyle = '#fcd34d';
    ctx.font = '700 19px "JetBrains Mono", monospace';
    ctx.fillText(r.gate, 530, y + 1);

    ctx.textAlign = 'right';
    ctx.fillStyle = r.col;
    ctx.font = '700 18px "JetBrains Mono", monospace';
    ctx.fillText(r.status, w - 24, y + 1);
  });

  // Slow, calm, readable ticker lines holding ~8.5 seconds each (2.8x slower than before)
  const tickers = [
    'PLEASE KEEP YOUR BELONGINGS WITH YOU AT ALL TIMES · कृपया सामान साथमा राख्नुहोला',
    'EK 2154 / FZ 574 TO DUBAI — GATE 2 · KEEP PASSPORT & BOARDING PASS READY',
    'SECURITY CHECK: ELECTRONICS & CABIN BAGS IN X-RAY TRAYS · THANK YOU',
    'ONWARD CONNECTION EK 235 (DXB → ORD) TERMINAL 3 · ON TIME',
  ];
  ctx.fillStyle = '#132645';
  ctx.fillRect(0, h - 40, w, 40);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fde68a';
  ctx.font = '600 15px "JetBrains Mono", monospace';
  ctx.fillText(tickers[page % tickers.length], w / 2, h - 20);

  // Subtle calm progress bar showing page hold dwell
  const dwellFrac = (Math.max(0, seqTime) % 8.5) / 8.5;
  ctx.fillStyle = 'rgba(252,211,77,0.42)';
  ctx.fillRect(0, h - 4, w * dwellFrac, 4);
}

function addOverheadSign(
  parent: THREE.Group,
  tex: THREE.CanvasTexture,
  w: number,
  h: number,
  x: number,
  y: number,
  z: number,
  pillarHeight = 0,
): THREE.Group {
  const g = new THREE.Group();
  const housing = new THREE.Mesh(
    new THREE.BoxGeometry(w + 0.35, h + 0.3, 0.24),
    new THREE.MeshStandardMaterial({ color: 0x161f2e, metalness: 0.72, roughness: 0.35 }),
  );
  const faceMat = new THREE.MeshStandardMaterial({
    map: tex,
    roughness: 0.36,
    emissive: 0xffffff,
    emissiveMap: tex,
    emissiveIntensity: 0.24,
  });
  const front = new THREE.Mesh(new THREE.PlaneGeometry(w, h), faceMat);
  front.position.z = 0.13;
  const back = new THREE.Mesh(new THREE.PlaneGeometry(w, h), faceMat);
  back.position.z = -0.13;
  back.rotation.y = Math.PI;
  g.add(housing, front, back);

  if (pillarHeight > 0) {
    const postMat = new THREE.MeshStandardMaterial({ color: 0x2a3548, metalness: 0.8, roughness: 0.32 });
    const pL = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, pillarHeight, 8), postMat);
    pL.position.set(-w * 0.4, -h * 0.5 - pillarHeight / 2, 0);
    const pR = pL.clone();
    pR.position.x = w * 0.4;
    g.add(pL, pR);
  }

  g.position.set(x, y, z);
  parent.add(g);
  return g;
}

function buildLuggageTrolleyWithSuitcases(): THREE.Group {
  const g = new THREE.Group();
  const steel = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.88, roughness: 0.22 });
  const darkWheel = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85 });

  // Base frame flush on ground wheels
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.06, 1.05), steel);
  base.position.y = 0.16;
  g.add(base);

  [
    [-0.28, -0.4],
    [0.28, -0.4],
    [-0.28, 0.4],
    [0.28, 0.4],
  ].forEach(([wx, wz]) => {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.05, 10), darkWheel);
    w.rotation.z = Math.PI / 2;
    w.position.set(wx, 0.08, wz);
    g.add(w);
  });

  // Upright handle posts & crossbar facing traveler (-Z side pushes forward toward +Z)
  [-0.29, 0.29].forEach((px) => {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.92, 8), steel);
    post.position.set(px, 0.6, -0.48);
    g.add(post);
  });
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.62, 8), steel);
  handle.rotation.z = Math.PI / 2;
  handle.position.set(0, 1.05, -0.48);
  g.add(handle);

  // Stacked hard-shell suitcases
  const caseA = new THREE.Mesh(
    new THREE.BoxGeometry(0.56, 0.42, 0.72),
    new THREE.MeshStandardMaterial({ color: 0x1f4f82, roughness: 0.35, metalness: 0.25 }),
  );
  caseA.position.set(0, 0.4, 0.06);
  caseA.castShadow = true;
  const caseB = new THREE.Mesh(
    new THREE.BoxGeometry(0.46, 0.28, 0.56),
    new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.42, metalness: 0.15 }),
  );
  caseB.position.set(0, 0.75, 0.04);
  caseB.castShadow = true;
  const carry = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.22, 0.32),
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.78 }),
  );
  carry.position.set(0, 0.99, -0.02);
  g.add(caseA, caseB, carry);

  return g;
}

function buildAirportBench(seatColor = 0x1e3a5f): THREE.Group {
  const g = new THREE.Group();
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.85, roughness: 0.28 });
  const padMat = new THREE.MeshStandardMaterial({ color: seatColor, roughness: 0.72 });

  const beam = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.1, 0.12), frameMat);
  beam.position.set(0, 0.38, 0);
  g.add(beam);

  [-1.4, 1.4].forEach((lx) => {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.4, 0.52), frameMat);
    leg.position.set(lx, 0.2, 0);
    g.add(leg);
  });

  [-1.1, -0.37, 0.37, 1.1].forEach((sx) => {
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.09, 0.52), padMat);
    seat.position.set(sx, 0.46, 0.04);
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.52, 0.09), padMat);
    back.position.set(sx, 0.74, -0.2);
    back.rotation.x = -0.14;
    g.add(seat, back);
  });

  return g;
}

/**
 * Ground-flush seated passenger sitting squarely on an airport bench cushion
 * (seat top at y = 0.505, shoes resting cleanly on y = 0.0 with bent knees).
 */
function buildSeatedPassenger(seed: number, holdingPhone = false): THREE.Group {
  const g = new THREE.Group();
  const skinTones = [0xd8a882, 0xbc8660, 0x92603f, 0xe4ba9a, 0xc7926c];
  const hairTones = [0x1b1614, 0x2b1f18, 0x453224, 0x161414];
  const coats = [0x243852, 0x7c2d12, 0x2d4537, 0x4c1d95, 0x92400e, 0x1f2633, 0x1d4ed8, 0x9f1239, 0x334155];
  const pantsColors = [0x1a202c, 0x262a34, 0x2b3340, 0x3b3530];

  const skinMat = new THREE.MeshStandardMaterial({ color: skinTones[seed % skinTones.length], roughness: 0.72 });
  const hairMat = new THREE.MeshStandardMaterial({ color: hairTones[seed % hairTones.length], roughness: 0.88 });
  const torsoMat = new THREE.MeshStandardMaterial({ color: coats[seed % coats.length], roughness: 0.82 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: pantsColors[seed % pantsColors.length], roughness: 0.88 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0x181a1f, roughness: 0.55 });

  // Horizontal thighs resting flush on cushion (y = 0.505) + vertical calves + floor shoes
  [-0.105, 0.105].forEach((lx) => {
    const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.135, 0.12, 0.42), pantsMat);
    thigh.position.set(lx, 0.56, 0.16);
    thigh.castShadow = true;
    const calf = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.48, 0.13), pantsMat);
    calf.position.set(lx, 0.3, 0.34);
    calf.castShadow = true;
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.08, 0.22), shoeMat);
    shoe.position.set(lx, 0.04, 0.4);
    g.add(thigh, calf, shoe);
  });

  // Torso, neck, head & hair
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.32, 6, 10), torsoMat);
  torso.scale.set(1.06, 1, 0.74);
  torso.position.set(0, 0.86, 0.02);
  torso.castShadow = true;
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.1, 8), skinMat);
  neck.position.set(0, 1.14, 0.03);
  const headGroup = new THREE.Group();
  headGroup.name = 'head';
  headGroup.position.set(0, 1.28, 0.04);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 12), skinMat);
  head.castShadow = true;
  const hair = new THREE.Mesh(
    new THREE.SphereGeometry(0.125, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.58),
    hairMat,
  );
  hair.position.y = 0.02;
  headGroup.add(head, hair);

  // Arms resting comfortably toward lap (or holding glowing phone)
  const makeArm = (name: string, x: number) => {
    const p = new THREE.Group();
    p.name = name;
    p.position.set(x, 1.09, 0.02);
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.048, 0.38, 4, 8), torsoMat);
    arm.position.y = -0.22;
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 8), skinMat);
    hand.position.y = -0.46;
    p.add(arm, hand);
    p.rotation.x = holdingPhone ? -0.92 : -0.52;
    return p;
  };
  const armL = makeArm('armL', -0.23);
  const armR = makeArm('armR', 0.23);
  if (holdingPhone) {
    const phone = new THREE.Mesh(
      new THREE.BoxGeometry(0.09, 0.15, 0.02),
      new THREE.MeshBasicMaterial({ color: 0xbae6fd }),
    );
    phone.position.set(-0.04, -0.46, 0.08);
    armR.add(phone);
    headGroup.rotation.x = 0.24;
  }

  g.add(torso, neck, headGroup, armL, armR);
  return g;
}

function buildConcourseKiosk(
  title: string,
  subtitle: string,
  bodyHex: number,
  accentHex: string,
  counterHex: number,
  w = 7.4,
): THREE.Group {
  const g = new THREE.Group();
  const tex = makeSignTexture(title, subtitle, '#111827', accentHex, '#f8fafc', 512, 144);

  const shell = new THREE.Mesh(
    new THREE.BoxGeometry(w, 3.6, 3.8),
    new THREE.MeshStandardMaterial({ color: bodyHex, roughness: 0.65 }),
  );
  shell.position.set(0, 1.8, -1.2);
  shell.castShadow = true;
  shell.receiveShadow = true;

  const interior = new THREE.Mesh(
    new THREE.BoxGeometry(w - 0.6, 2.5, 0.14),
    new THREE.MeshStandardMaterial({
      color: 0xffe4b5,
      emissive: 0xffc66d,
      emissiveIntensity: 0.24,
      roughness: 0.3,
    }),
  );
  interior.position.set(0, 1.55, 0.72);

  const counter = new THREE.Mesh(
    new THREE.BoxGeometry(w - 0.8, 1.02, 0.9),
    new THREE.MeshStandardMaterial({ color: counterHex, roughness: 0.45 }),
  );
  counter.position.set(0, 0.51, 1.35);
  counter.castShadow = true;

  const awning = new THREE.Mesh(
    new THREE.BoxGeometry(w + 0.3, 0.26, 2.0),
    new THREE.MeshStandardMaterial({ color: new THREE.Color(accentHex), roughness: 0.52 }),
  );
  awning.position.set(0, 3.1, 1.15);
  awning.rotation.x = 0.12;

  const signPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(w - 0.6, 1.2),
    new THREE.MeshStandardMaterial({
      map: tex,
      emissive: 0xffffff,
      emissiveMap: tex,
      emissiveIntensity: 0.24,
      roughness: 0.36,
    }),
  );
  signPlane.position.set(0, 4.15, 0.79);
  const signBack = signPlane.clone();
  signBack.rotation.y = Math.PI;
  signBack.position.set(0, 4.15, 0.64);

  const signFrame = new THREE.Mesh(
    new THREE.BoxGeometry(w - 0.35, 1.38, 0.12),
    new THREE.MeshStandardMaterial({ color: 0x1a2230, metalness: 0.75, roughness: 0.35 }),
  );
  signFrame.position.set(0, 4.15, 0.715);

  g.add(shell, interior, counter, awning, signFrame, signPlane, signBack);
  return g;
}

function buildMobileBoardingStairs(): THREE.Group {
  const g = new THREE.Group();
  const frameMat = new THREE.MeshStandardMaterial({ color: 0xdce3ec, metalness: 0.65, roughness: 0.35 });
  const railMat = new THREE.MeshStandardMaterial({ color: 0xd98a2b, roughness: 0.4 });
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x181c24, roughness: 0.85 });

  // Wheeled base chassis
  const base = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.24, 5.2), frameMat);
  base.position.set(0, 0.36, 0);
  g.add(base);

  [
    [-0.95, -2.0],
    [0.95, -2.0],
    [-0.95, 2.0],
    [0.95, 2.0],
  ].forEach(([wx, wz]) => {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.18, 12), wheelMat);
    w.rotation.z = Math.PI / 2;
    w.position.set(wx, 0.24, wz);
    g.add(w);
  });

  // Angled steps climbing toward aircraft door (+Z)
  for (let i = 0; i < 11; i++) {
    const k = i / 10;
    const step = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.08, 0.34), frameMat);
    step.position.set(0, 0.56 + k * 2.55, -2.1 + k * 3.8);
    g.add(step);
  }
  const landing = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.14, 1.3), frameMat);
  landing.position.set(0, 3.16, 2.25);
  g.add(landing);

  [-0.86, 0.86].forEach((rx) => {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 4.9), railMat);
    rail.position.set(rx, 2.48, -0.2);
    rail.rotation.x = -0.58;
    g.add(rail);
  });

  return g;
}

/**
 * Builds the complete, cleanly spaced Tribhuvan International Airport (TIA)
 * landside departure boulevard, open-front check-flow hall, concourse cafes,
 * live PA departure board, and airside transfer shuttle leading to EK 2154 / FZ 574.
 *
 * Coordinate budget (ZERO overlap with terminal z=-52..-32 or perimeter road z=-60):
 * - z = -166: Welcome main gate archway
 * - z = -156..-124: Approach road + left/right parking bays + taxi drop-off zone
 * - z = -124..-114: Sidewalk photo spot & waving family/friends crowd
 * - z = -112..-84: Open-front Departure Hall (Trolley, Check-in kg, Security, Immigration, Boarding Pass)
 * - z = -82..-68: Waiting Area + PA Board (left), Himalayan Java / Restaurant / Mart (right), Gate 2 call
 * - z = -29..-11: Airside Transfer Shuttle Bus gliding right up to EK 2154 / FZ 574 boarding stairs
 */
export function buildTiaDepartureSequence(tex: TextureBundle3D): TiaDepartureRig {
  const root = new THREE.Group();
  root.name = 'tia-departure-sequence';

  const brickMat = new THREE.MeshStandardMaterial({
    map: tex.nepaliBrick,
    bumpMap: tex.nepaliBrickBump,
    bumpScale: 0.06,
    roughness: 0.78,
  });
  const eaveMat = new THREE.MeshStandardMaterial({ color: 0x261d18, roughness: 0.72 });
  const asphaltMat = new THREE.MeshStandardMaterial({ color: 0x252b35, roughness: 0.84 });
  const sidewalkMat = new THREE.MeshStandardMaterial({ color: 0x9aa3b0, roughness: 0.82 });
  const curbYellow = new THREE.MeshStandardMaterial({ color: 0xd9a12b, roughness: 0.65 });
  const tileFloorMat = new THREE.MeshStandardMaterial({ color: 0xcbd2dc, roughness: 0.42, metalness: 0.12 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xaad0f5,
    metalness: 0.35,
    roughness: 0.08,
    transparent: true,
    opacity: 0.32,
  });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x3b495e, metalness: 0.78, roughness: 0.32 });

  // =========================================================================
  // 0. PRE-DEPARTURE LUGGAGE PACKING COURTYARD (x = 12.2, z = -170)
  // =========================================================================
  const packPad = new THREE.Mesh(new THREE.BoxGeometry(10.5, 0.14, 7.6), sidewalkMat);
  packPad.position.set(12.2, 0.07, -170.5);
  packPad.receiveShadow = true;
  root.add(packPad);

  const packTable = new THREE.Mesh(
    new THREE.BoxGeometry(3.4, 0.78, 1.8),
    new THREE.MeshStandardMaterial({ color: 0x4b3626, roughness: 0.7 }),
  );
  packTable.position.set(12.2, 0.53, -170.5);
  packTable.castShadow = true;
  root.add(packTable);

  // Open hardshell suitcase base + folded clothes inside
  const suitBase = new THREE.Mesh(
    new THREE.BoxGeometry(1.15, 0.24, 0.8),
    new THREE.MeshPhysicalMaterial({ color: 0x1e3a8a, roughness: 0.34, metalness: 0.25, clearcoat: 0.5 }),
  );
  suitBase.position.set(12.0, 1.04, -170.5);
  const foldedClothesA = new THREE.Mesh(
    new THREE.BoxGeometry(0.46, 0.14, 0.56),
    new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.85 }),
  );
  foldedClothesA.position.set(11.74, 1.15, -170.5);
  const foldedClothesB = new THREE.Mesh(
    new THREE.BoxGeometry(0.44, 0.14, 0.56),
    new THREE.MeshStandardMaterial({ color: 0xe11d48, roughness: 0.85 }),
  );
  foldedClothesB.position.set(12.26, 1.15, -170.5);
  root.add(suitBase, foldedClothesA, foldedClothesB);

  // Hinged suitcase lid closing smoothly over the clothes
  const packLidPivot = new THREE.Group();
  packLidPivot.position.set(12.0, 1.16, -170.9);
  const packLid = new THREE.Mesh(
    new THREE.BoxGeometry(1.15, 0.18, 0.8),
    new THREE.MeshPhysicalMaterial({ color: 0x1e40af, roughness: 0.32, metalness: 0.28, clearcoat: 0.55 }),
  );
  packLid.position.set(0, 0.09, 0.4);
  packLidPivot.add(packLid);
  root.add(packLidPivot);

  // Animated brass zipper pull sliding along the front rim
  const packZipper = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, 0.08, 0.1),
    new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.9, roughness: 0.2 }),
  );
  packZipper.position.set(11.48, 1.18, -170.06);
  root.add(packZipper);

  // Baggage tags (KTM -> DXB -> ORD -> FSD) popping cleanly onto the packed suitcase handle
  const packTagMat = new THREE.MeshBasicMaterial({ color: 0xfcd34d });
  const packTag = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.05, 0.18), packTagMat);
  packTag.position.set(12.25, 1.24, -170.02);
  packTag.scale.set(0.01, 0.01, 0.01);
  root.add(packTag);

  const readyCase = new THREE.Mesh(
    new THREE.BoxGeometry(0.54, 0.72, 0.38),
    new THREE.MeshPhysicalMaterial({ color: 0x9f1239, roughness: 0.36, metalness: 0.24, clearcoat: 0.42 }),
  );
  readyCase.position.set(13.5, 0.5, -170.4);
  root.add(readyCase);

  const packer = buildHuman('passenger', 27);
  packer.position.set(12.0, 0.14, -171.8);
  packer.rotation.y = 0;
  root.add(packer);

  const packSignTex = makeSignTexture(
    'LUGGAGE PACKING & TAGGING',
    'ZIPPED · KTM → DXB → ORD → FSD',
    '#0f172a',
    '#fcd34d',
    '#f8fafc',
    640,
    144,
  );
  addOverheadSign(root, packSignTex, 4.8, 1.12, 12.2, 3.6, -171.4, 2.2);

  // =========================================================================
  // 1. ENTRY WELCOME GATE, PARKING & TAXI DROP-OFF (z = -168 .. -124)
  // =========================================================================
  const approachRoad = new THREE.Mesh(new THREE.PlaneGeometry(14.6, 56), asphaltMat);
  approachRoad.rotation.x = -Math.PI / 2;
  approachRoad.position.set(0, 0.04, -140);
  approachRoad.receiveShadow = true;
  root.add(approachRoad);

  // Dashed lane divider
  const dashMat = new THREE.MeshBasicMaterial({ color: 0xeab846 });
  for (let z = -166; z <= -116; z += 5) {
    const dash = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 2.5), dashMat);
    dash.rotation.x = -Math.PI / 2;
    dash.position.set(0, 0.05, z);
    root.add(dash);
  }

  // Grand TIA "WELCOME" main gate archway at z = -166
  const gateGroup = new THREE.Group();
  [-11.2, 11.2].forEach((px) => {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(2.6, 8.2, 2.6), brickMat);
    pillar.position.set(px, 4.1, 0);
    pillar.castShadow = true;
    const cap = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.75, 3.8), eaveMat);
    cap.position.set(px, 8.45, 0);
    gateGroup.add(pillar, cap);
  });
  const beam = new THREE.Mesh(new THREE.BoxGeometry(26.5, 2.1, 2.2), brickMat);
  beam.position.set(0, 7.6, 0);
  beam.castShadow = true;
  const beamCap = new THREE.Mesh(new THREE.BoxGeometry(28.5, 0.65, 3.4), eaveMat);
  beamCap.position.set(0, 8.9, 0);
  gateGroup.add(beam, beamCap);

  const welcomeTex = makeSignTexture(
    'WELCOME · TRIBHUVAN INT’L AIRPORT',
    'KATHMANDU, NEPAL · DEPARTURES',
    '#1f1612',
    '#fcd34d',
    '#fff8e7',
    1024,
    200,
  );
  addOverheadSign(gateGroup, welcomeTex, 18.5, 2.4, 0, 7.6, 1.15);
  gateGroup.position.set(0, 0, -166);
  root.add(gateGroup);

  // Left & Right Parking Bays (x = ±17, z = -156 .. -130)
  [-17.5, 17.5].forEach((bx, sideIdx) => {
    const bayPad = new THREE.Mesh(new THREE.PlaneGeometry(14.5, 28), asphaltMat);
    bayPad.rotation.x = -Math.PI / 2;
    bayPad.position.set(bx, 0.036, -143);
    bayPad.receiveShadow = true;
    root.add(bayPad);

    // Parking stall paint lines
    for (let z = -155; z <= -131; z += 4.8) {
      const line = new THREE.Mesh(
        new THREE.PlaneGeometry(6.2, 0.14),
        new THREE.MeshBasicMaterial({ color: 0xdbeafe }),
      );
      line.rotation.x = -Math.PI / 2;
      line.position.set(bx, 0.048, z);
      root.add(line);
    }

    // Spaced parked sedans (3 left, 3 right — 4.8m spacing, zero touching)
    const colors = [0x2f63a8, 0xc83e32, 0xe2e8f0, 0x3b4859, 0x2d6b47, 0x7c3aed];
    [0, 1, 2].forEach((slot) => {
      const car = buildRoadSedan(colors[(sideIdx * 3 + slot) % colors.length]);
      car.position.set(bx + (sideIdx === 0 ? -1.4 : 1.4), 0, -152.6 + slot * 9.6);
      car.rotation.y = sideIdx === 0 ? -Math.PI / 2 : Math.PI / 2;
      root.add(car);
    });
  });

  // Yellow "TAXI DROP-OFF" painted lane & curb sign at z = -132..-122
  const dropZone = new THREE.Mesh(
    new THREE.PlaneGeometry(4.4, 11.5),
    new THREE.MeshBasicMaterial({ color: 0xd9a12b, transparent: true, opacity: 0.28, depthWrite: false }),
  );
  dropZone.rotation.x = -Math.PI / 2;
  dropZone.position.set(-4.6, 0.048, -126.5);
  root.add(dropZone);

  const dropSignTex = makeSignTexture('TAXI DROP-OFF', 'DEPARTURE CURB', '#111827', '#fcd34d', '#f8fafc', 512, 144);
  addOverheadSign(root, dropSignTex, 4.0, 1.15, -9.2, 3.3, -126.5, 2.75);

  // Hero Kathmandu Taxi (white body + yellow roof/stripe + glowing TAXI sign + brake lights)
  const taxi = buildRoadSedan(0xf8fafc);
  const taxiStripe = new THREE.Mesh(
    new THREE.BoxGeometry(1.9, 0.14, 4.3),
    new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.32 }),
  );
  taxiStripe.position.set(0, 0.62, 0);
  const taxiCap = new THREE.Mesh(
    new THREE.BoxGeometry(0.72, 0.24, 0.34),
    new THREE.MeshBasicMaterial({ color: 0xfef08a }),
  );
  taxiCap.position.set(0, 1.62, -0.32);
  const taxiBrakes = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  [-0.64, 0.64].forEach((bx) => {
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 0.08), taxiBrakes);
    tl.position.set(bx, 0.72, -2.23);
    taxi.add(tl);
  });
  taxi.add(taxiStripe, taxiCap);
  // Rotate PI so sedan front (-Z local) faces +Z (driving from Welcome Gate toward terminal!)
  taxi.rotation.y = Math.PI;
  taxi.position.set(-3.2, 0, -162);
  root.add(taxi);

  // =========================================================================
  // 2. PHOTO SPOT, TAXI GROUP PHOTO MOMENT & DENSE FAMILY CROWD (z = -129 .. -113)
  // =========================================================================
  // Expanded left & right sidewalks for lush, spacious 44-NPC family/friends goodbye crowd
  [-13.8, 13.8].forEach((sx) => {
    const walk = new THREE.Mesh(new THREE.BoxGeometry(12.8, 0.16, 19.8), sidewalkMat);
    walk.position.set(sx, 0.08, -121.2);
    walk.receiveShadow = true;
    const curb = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.18, 19.8), curbYellow);
    curb.position.set(sx < 0 ? -7.45 : 7.45, 0.09, -121.2);
    root.add(walk, curb);
  });

  // Subtle photo-spot floor frame right beside the taxi drop-off curb
  const photoMat = new THREE.Mesh(
    new THREE.PlaneGeometry(4.8, 3.6),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.2, depthWrite: false }),
  );
  photoMat.rotation.x = -Math.PI / 2;
  photoMat.position.set(-9.6, 0.17, -125.2);
  root.add(photoMat);

  const photoSpotTex = makeSignTexture('FAMILY PHOTO SPOT', 'DEPARTURE GOODBYES', '#0f172a', '#38bdf8', '#f8fafc', 512, 144);
  addOverheadSign(root, photoSpotTex, 4.2, 1.15, 13.8, 2.95, -122.4, 2.3);

  const crowd: DepartureCrowdMember[] = [];
  const flashMatProto = () =>
    new THREE.SpriteMaterial({
      map: tex.glowSprite,
      color: 0xffffff,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

  // Hero Traveler stepping out of the taxi for the Family Photo Moment, then heading into hall
  const photoTraveler = buildHuman('passenger', 27);
  photoTraveler.position.set(-6.0, 0.16, -125.4);
  photoTraveler.rotation.y = Math.PI * 0.15;
  root.add(photoTraveler);

  // Dedicated Photographer relative holding smartphone aimed at the group photo semi-circle
  const photographer = buildHuman('passenger', 19);
  photographer.position.set(-8.6, 0.16, -120.8);
  photographer.rotation.y = Math.PI * 0.88;
  const pArmR = photographer.getObjectByName('armR');
  const photoFlashSprite = new THREE.Sprite(flashMatProto());
  if (pArmR) {
    pArmR.rotation.x = -1.38;
    const phone = new THREE.Mesh(
      new THREE.BoxGeometry(0.11, 0.2, 0.025),
      new THREE.MeshBasicMaterial({ color: 0xe0f2fe }),
    );
    phone.position.set(0, -0.58, 0.11);
    pArmR.add(phone);
    photoFlashSprite.position.set(0, -0.56, 0.24);
    photoFlashSprite.scale.set(1.6, 1.6, 1);
    pArmR.add(photoFlashSprite);
  }
  root.add(photographer);

  // Expanded, cleanly spaced outdoor family & friends goodbye crowd (44 animated NPCs!)
  const crowdConfigs: Array<{
    x: number;
    z: number;
    face: number;
    mode: 'wave' | 'photo' | 'phone' | 'idle';
    seed: number;
  }> = [
    // Close semi-circle gathered with the traveler for the Taxi Drop-Off Family Photo Moment
    { x: -10.8, z: -125.8, face: 0.28, mode: 'wave', seed: 1 },
    { x: -9.5, z: -126.2, face: 0.08, mode: 'idle', seed: 2 },
    { x: -8.3, z: -125.6, face: -0.18, mode: 'wave', seed: 3 },
    { x: -11.4, z: -124.2, face: 0.55, mode: 'idle', seed: 4 },
    { x: -12.6, z: -125.2, face: 0.35, mode: 'wave', seed: 5 },

    // Left outer sidewalk extended family/friends crowd (spaced cleanly, clear of curb)
    { x: -13.8, z: -128.4, face: 1.0, mode: 'wave', seed: 43 },
    { x: -15.8, z: -128.2, face: 0.95, mode: 'phone', seed: 44 },
    { x: -17.6, z: -127.2, face: 1.05, mode: 'wave', seed: 45 },
    { x: -13.8, z: -127.0, face: 1.1, mode: 'phone', seed: 6 },
    { x: -15.4, z: -125.6, face: 0.9, mode: 'wave', seed: 7 },
    { x: -17.2, z: -124.6, face: 1.15, mode: 'photo', seed: 46 },
    { x: -18.5, z: -122.8, face: 1.25, mode: 'wave', seed: 47 },
    { x: -14.0, z: -123.6, face: 1.25, mode: 'photo', seed: 8 },
    { x: -15.8, z: -122.0, face: 1.3, mode: 'wave', seed: 9 },
    { x: -12.4, z: -121.2, face: 1.15, mode: 'wave', seed: 10 },
    { x: -17.6, z: -120.4, face: 1.35, mode: 'idle', seed: 48 },
    { x: -14.2, z: -119.4, face: 1.42, mode: 'phone', seed: 11 },
    { x: -16.2, z: -118.2, face: 1.38, mode: 'wave', seed: 49 },
    { x: -11.0, z: -118.4, face: 1.35, mode: 'wave', seed: 12 },
    { x: -13.4, z: -116.8, face: 1.48, mode: 'photo', seed: 13 },
    { x: -17.4, z: -116.4, face: 1.42, mode: 'wave', seed: 50 },
    { x: -9.8, z: -115.6, face: 1.45, mode: 'wave', seed: 14 },
    { x: -12.8, z: -114.2, face: 1.5, mode: 'idle', seed: 15 },
    { x: -15.6, z: -114.0, face: 1.46, mode: 'wave', seed: 51 },
    { x: -18.2, z: -113.6, face: 1.4, mode: 'photo', seed: 52 },

    // Right sidewalk friends & waving relatives (19 varied NPCs, clear walkway)
    { x: 9.2, z: -129.0, face: -1.4, mode: 'wave', seed: 53 },
    { x: 11.6, z: -128.6, face: -1.3, mode: 'wave', seed: 54 },
    { x: 14.4, z: -128.4, face: -1.25, mode: 'phone', seed: 55 },
    { x: 17.2, z: -127.4, face: -1.18, mode: 'wave', seed: 56 },
    { x: 9.2, z: -127.2, face: -1.45, mode: 'wave', seed: 16 },
    { x: 11.4, z: -126.4, face: -1.35, mode: 'photo', seed: 17 },
    { x: 13.8, z: -126.0, face: -1.2, mode: 'phone', seed: 18 },
    { x: 16.6, z: -125.0, face: -1.22, mode: 'wave', seed: 57 },
    { x: 9.6, z: -124.2, face: -1.48, mode: 'wave', seed: 19 },
    { x: 12.2, z: -124.0, face: -1.32, mode: 'idle', seed: 20 },
    { x: 14.8, z: -123.0, face: -1.22, mode: 'wave', seed: 21 },
    { x: 17.8, z: -121.8, face: -1.2, mode: 'photo', seed: 58 },
    { x: 9.4, z: -120.4, face: -1.5, mode: 'photo', seed: 22 },
    { x: 11.8, z: -119.2, face: -1.42, mode: 'phone', seed: 23 },
    { x: 14.2, z: -118.0, face: -1.28, mode: 'wave', seed: 24 },
    { x: 17.0, z: -117.2, face: -1.24, mode: 'wave', seed: 59 },
    { x: 9.8, z: -115.8, face: -1.52, mode: 'wave', seed: 25 },
    { x: 12.6, z: -114.8, face: -1.38, mode: 'photo', seed: 26 },
    { x: 15.8, z: -114.2, face: -1.32, mode: 'wave', seed: 60 },
  ];

  crowdConfigs.forEach((cfg, idx) => {
    const h = buildHuman('passenger', cfg.seed);
    h.position.set(cfg.x, 0.16, cfg.z);
    h.rotation.y = cfg.face;

    let flashSprite: THREE.Sprite | undefined;
    let phoneGlow: THREE.MeshBasicMaterial | undefined;

    if (cfg.mode === 'photo' || cfg.mode === 'phone') {
      const armR = h.getObjectByName('armR');
      if (armR) {
        armR.rotation.x = cfg.mode === 'photo' ? -1.35 : -0.92;
        phoneGlow = new THREE.MeshBasicMaterial({ color: cfg.mode === 'photo' ? 0xbae6fd : 0x7dd3fc });
        const phone = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.2, 0.02), phoneGlow);
        phone.position.set(0, -0.58, 0.1);
        armR.add(phone);

        if (cfg.mode === 'photo') {
          flashSprite = new THREE.Sprite(flashMatProto());
          flashSprite.position.set(0, -0.56, 0.22);
          flashSprite.scale.set(1.4, 1.4, 1);
          armR.add(flashSprite);
        }
      }
    }

    root.add(h);
    crowd.push({ obj: h, mode: cfg.mode, phase: idx * 0.92, flashSprite, phoneGlow });
  });

  // =========================================================================
  // 3. OPEN-FRONT TERMINAL CHECK FLOW (z = -112 .. -84, 5 SPACED STATIONS)
  // =========================================================================
  const hallFloor = new THREE.Mesh(new THREE.BoxGeometry(52, 0.16, 28), tileFloorMat);
  hallFloor.position.set(0, 0.08, -98);
  hallFloor.receiveShadow = true;
  root.add(hallFloor);

  // Subtle architectural glass-and-steel vaulted roof canopy (open sides for clear viewing!)
  const canopy = new THREE.Mesh(
    new THREE.BoxGeometry(54, 0.45, 30),
    new THREE.MeshStandardMaterial({ color: 0x263244, metalness: 0.68, roughness: 0.36 }),
  );
  canopy.position.set(0, 9.6, -98);
  canopy.castShadow = true;
  root.add(canopy);

  const skylight = new THREE.Mesh(new THREE.PlaneGeometry(46, 12), glassMat);
  skylight.rotation.x = -Math.PI / 2;
  skylight.position.set(0, 9.36, -98);
  root.add(skylight);

  // Outer perimeter steel columns only (x = ±25.5 so interior stations are 100% unobstructed)
  [-25.5, 25.5].forEach((cx) => {
    [-110.5, -98, -85.5].forEach((cz) => {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 9.5, 10), steelMat);
      col.position.set(cx, 4.75, cz);
      col.castShadow = true;
      root.add(col);
    });
  });

  // Station 1: Luggage Trolley Walk (animated traveler pushing trolley z=-109.5 → -87)
  const trolleyTraveller = new THREE.Group();
  const walkerHuman = buildHuman('passenger', 11);
  walkerHuman.position.set(0, 0, -0.78);
  const trolley = buildLuggageTrolleyWithSuitcases();
  trolley.position.set(0, 0, 0.35);
  trolleyTraveller.add(walkerHuman, trolley);
  trolleyTraveller.position.set(-2.2, 0.16, -108.5);
  root.add(trolleyTraveller);

  const trolleyTex = makeSignTexture('LUGGAGE TROLLEY', 'WALK TO CHECK-IN', '#0f172a', '#93c5fd', '#f8fafc', 512, 128);
  addOverheadSign(root, trolleyTex, 4.8, 1.1, -2.2, 5.2, -109.5);

  // Station 2: Check-in & Weight Check (kg) at x = -12, z = -103.5
  const checkinGroup = new THREE.Group();
  const desk = new THREE.Mesh(
    new THREE.BoxGeometry(6.8, 1.05, 1.45),
    new THREE.MeshStandardMaterial({ color: 0x3b2a1e, roughness: 0.55 }),
  );
  desk.position.set(0, 0.525, 0);
  desk.castShadow = true;
  const scaleBed = new THREE.Mesh(
    new THREE.BoxGeometry(1.4, 0.16, 1.1),
    new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.8, roughness: 0.3 }),
  );
  scaleBed.position.set(1.8, 0.08, 1.1);
  const scaleBag = new THREE.Mesh(
    new THREE.BoxGeometry(0.68, 0.46, 0.86),
    new THREE.MeshStandardMaterial({ color: 0x9f1239, roughness: 0.4 }),
  );
  scaleBag.position.set(1.8, 0.39, 1.1);
  const kgTex = makeSignTexture('23.4 kg', 'MAX 30 kg · OK', '#052e16', '#34d399', '#ecfdf5', 384, 144);
  const kgMat = new THREE.MeshStandardMaterial({ map: kgTex, emissive: 0xffffff, emissiveMap: kgTex, emissiveIntensity: 0.38 });
  const kgScreen = new THREE.Mesh(new THREE.PlaneGeometry(1.35, 0.55), kgMat);
  kgScreen.position.set(1.8, 1.45, 0.22);
  const kgScreenBack = new THREE.Mesh(new THREE.PlaneGeometry(1.35, 0.55), kgMat);
  kgScreenBack.rotation.y = Math.PI;
  kgScreenBack.position.set(1.8, 1.45, 0.14);
  const kgFrame = new THREE.Mesh(
    new THREE.BoxGeometry(1.42, 0.62, 0.06),
    new THREE.MeshStandardMaterial({ color: 0x111827, metalness: 0.7, roughness: 0.35 }),
  );
  kgFrame.position.set(1.8, 1.45, 0.18);
  const kgStand = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.4, 0.08), steelMat);
  kgStand.position.set(1.8, 1.18, 0.18);
  const agent = buildHuman('staff', 9);
  agent.position.set(-0.9, 0, -1.2);
  checkinGroup.add(desk, scaleBed, scaleBag, kgFrame, kgScreen, kgScreenBack, kgStand, agent);
  checkinGroup.position.set(-12.5, 0.16, -103.5);
  root.add(checkinGroup);

  const checkinTex = makeSignTexture('CHECK-IN & WEIGHT', 'SCALE READING · KG', '#0f172a', '#fcd34d', '#f8fafc', 512, 132);
  addOverheadSign(root, checkinTex, 5.4, 1.25, -12.5, 5.2, -103.5);

  // Station 3: Baggage / Security Screening (x = 0, z = -97)
  const secGroup = new THREE.Group();
  const xrayBody = new THREE.Mesh(
    new THREE.BoxGeometry(2.1, 1.7, 2.8),
    new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.55, roughness: 0.42 }),
  );
  xrayBody.position.set(-2.6, 0.85, 0);
  xrayBody.castShadow = true;
  const belt = new THREE.Mesh(
    new THREE.BoxGeometry(1.15, 0.12, 5.6),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.9 }),
  );
  belt.position.set(-2.6, 0.8, 0);
  const xrayBag = new THREE.Mesh(
    new THREE.BoxGeometry(0.55, 0.36, 0.72),
    new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.4 }),
  );
  xrayBag.position.set(-2.6, 1.04, -2.1);

  // Walk-through metal detector arch
  const archMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.5, roughness: 0.35 });
  const aL = new THREE.Mesh(new THREE.BoxGeometry(0.28, 2.6, 0.85), archMat);
  aL.position.set(1.2, 1.3, 0);
  const aR = aL.clone();
  aR.position.x = 2.8;
  const aTop = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.36, 0.9), archMat);
  aTop.position.set(2.0, 2.62, 0);
  const clearLed = new THREE.Mesh(
    new THREE.BoxGeometry(1.1, 0.14, 0.12),
    new THREE.MeshBasicMaterial({ color: 0x22c55e }),
  );
  clearLed.position.set(2.0, 2.62, -0.46);
  const secOfficer = buildHuman('staff', 14);
  secOfficer.position.set(4.1, 0, -0.4);
  secOfficer.rotation.y = -Math.PI * 0.45;
  secGroup.add(xrayBody, belt, xrayBag, aL, aR, aTop, clearLed, secOfficer);
  secGroup.position.set(0.5, 0.16, -97);
  root.add(secGroup);

  const secTex = makeSignTexture('SECURITY SCREENING', 'X-RAY & BAGGAGE CHECK', '#111827', '#38bdf8', '#f8fafc', 512, 132);
  addOverheadSign(root, secTex, 5.6, 1.25, 0.5, 5.2, -97);

  // Station 4: Immigration Booths (x = 12.5, z = -91)
  const immGroup = new THREE.Group();
  [-2.2, 2.2].forEach((bx, idx) => {
    const booth = new THREE.Mesh(
      new THREE.BoxGeometry(2.6, 1.15, 1.8),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.48 }),
    );
    booth.position.set(bx, 0.575, 0);
    booth.castShadow = true;
    const screen = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.45, 0.08), glassMat);
    screen.position.set(bx, 1.85, 0.8);
    const officer = buildHuman('staff', 17 + idx);
    officer.position.set(bx, 0, -0.5);
    immGroup.add(booth, screen, officer);
  });
  immGroup.position.set(12.5, 0.16, -91);
  root.add(immGroup);

  const immTex = makeSignTexture('IMMIGRATION', 'PASSPORT CONTROL', '#0f172a', '#a78bfa', '#f8fafc', 512, 132);
  addOverheadSign(root, immTex, 5.0, 1.25, 12.5, 5.2, -91);

  // Station 5: Ticket / Boarding Pass Check (x = 0, z = -85.5)
  const passGroup = new THREE.Group();
  [-1.3, 1.3].forEach((px) => {
    const pod = new THREE.Mesh(
      new THREE.BoxGeometry(0.58, 1.18, 1.2),
      new THREE.MeshStandardMaterial({ color: 0x1e3a5f, metalness: 0.5, roughness: 0.32 }),
    );
    pod.position.set(px, 0.59, 0);
    const led = new THREE.Mesh(
      new THREE.BoxGeometry(0.38, 0.08, 0.24),
      new THREE.MeshBasicMaterial({ color: 0x10b981 }),
    );
    led.position.set(px, 1.21, 0.2);
    passGroup.add(pod, led);
  });
  const passAgent = buildHuman('staff', 20);
  passAgent.position.set(2.9, 0, -0.6);
  passAgent.rotation.y = -Math.PI * 0.4;
  passGroup.add(passAgent);
  passGroup.position.set(0, 0.16, -85.5);
  root.add(passGroup);

  const passTex = makeSignTexture('BOARDING PASS CHECK', 'TICKET & GATE SCAN', '#0f172a', '#34d399', '#f8fafc', 512, 132);
  addOverheadSign(root, passTex, 5.4, 1.25, 0, 5.2, -85.5);

  // =========================================================================
  // 4. ANNOUNCEMENTS, WAITING AREA, CONCOURSE SHOPS & GATE 2 (z = -82 .. -68)
  // =========================================================================
  const concoursePad = new THREE.Mesh(new THREE.BoxGeometry(62, 0.12, 15), tileFloorMat);
  concoursePad.position.set(0, 0.06, -75.5);
  concoursePad.receiveShadow = true;
  root.add(concoursePad);

  // Family & Departure Waiting Lounge (left: x = -23 .. -6, z = -82 .. -71) — 4 bench rows, 18 seated + 12 standing!
  const benchPositions: Array<[number, number, number]> = [
    [-19.2, -73.0, 0x1e3a5f],
    [-12.6, -73.0, 0x284366],
    [-19.2, -76.2, 0x284366],
    [-12.6, -76.2, 0x1e3a5f],
    [-19.2, -79.4, 0x1e3a5f],
    [-12.6, -79.4, 0x284366],
  ];
  const seatSlots = [-1.1, -0.37, 0.37, 1.1];
  benchPositions.forEach(([bx, bz, col], bIdx) => {
    const row = buildAirportBench(col);
    row.position.set(bx, 0.12, bz);
    root.add(row);

    // Populate 3 out of 4 seats naturally per bench (18 realistic seated passengers with varied poses!)
    seatSlots.forEach((ox, sIdx) => {
      if ((bIdx + sIdx) % 4 === 1) return;
      const hasPhone = (bIdx * 3 + sIdx) % 2 === 0;
      const sitter = buildSeatedPassenger(bIdx * 5 + sIdx + 1, hasPhone);
      sitter.position.set(bx + ox, 0.12, bz + 0.04);
      root.add(sitter);
      crowd.push({
        obj: sitter,
        mode: hasPhone ? 'seatedPhone' : 'seated',
        phase: (bIdx * 4 + sIdx) * 0.77,
      });
    });
  });

  // Standing passengers waiting by departure board, Gate 2 queue, and browsing cafes/marts (12 NPCs, clear aisles!)
  const waitingStanding: Array<{
    x: number;
    z: number;
    face: number;
    mode: 'wave' | 'phone' | 'idle';
    seed: number;
  }> = [
    { x: -16.0, z: -71.6, face: 0.1, mode: 'phone', seed: 31 },
    { x: -9.8, z: -72.0, face: -0.2, mode: 'idle', seed: 32 },
    { x: -21.8, z: -74.6, face: 1.2, mode: 'wave', seed: 33 },
    { x: -8.6, z: -75.0, face: -0.6, mode: 'phone', seed: 34 },
    { x: -15.8, z: -77.8, face: 0.0, mode: 'idle', seed: 35 },
    { x: -3.2, z: -72.6, face: 0.25, mode: 'phone', seed: 36 },
    { x: -2.0, z: -71.0, face: 0.05, mode: 'idle', seed: 37 },
    { x: 2.2, z: -71.4, face: -0.2, mode: 'wave', seed: 38 },
    { x: 5.8, z: -72.4, face: 3.1, mode: 'idle', seed: 39 },
    { x: 7.9, z: -72.2, face: 2.9, mode: 'phone', seed: 40 },
    { x: 15.8, z: -72.6, face: 3.05, mode: 'idle', seed: 41 },
    { x: 24.4, z: -72.4, face: 3.0, mode: 'phone', seed: 42 },
  ];
  waitingStanding.forEach((cfg, idx) => {
    const h = buildHuman('passenger', cfg.seed);
    h.position.set(cfg.x, 0.12, cfg.z);
    h.rotation.y = cfg.face;
    if (cfg.mode === 'phone') {
      const armR = h.getObjectByName('armR');
      if (armR) {
        armR.rotation.x = -0.9;
        const phone = new THREE.Mesh(
          new THREE.BoxGeometry(0.1, 0.18, 0.02),
          new THREE.MeshBasicMaterial({ color: 0x7dd3fc }),
        );
        phone.position.set(0, -0.56, 0.09);
        armR.add(phone);
      }
    }
    root.add(h);
    crowd.push({ obj: h, mode: cfg.mode, phase: (idx + 20) * 0.88 });
  });

  // Live Departure Board & PA Announcement Pillars
  const departureBoardCanvas = document.createElement('canvas');
  departureBoardCanvas.width = 768;
  departureBoardCanvas.height = 256;
  drawDepartureBoard(departureBoardCanvas, 0);
  const departureBoardTex = new THREE.CanvasTexture(departureBoardCanvas);
  departureBoardTex.colorSpace = THREE.SRGBColorSpace;
  addOverheadSign(root, departureBoardTex, 8.2, 2.75, -14.5, 4.9, -70.5, 2.2);

  const paWaves: SpatialPaSpeaker[] = [];
  const addSpatialPaSpeaker = (px: number, pz: number, side: 'left' | 'right', height = 4.2) => {
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.17, height, 10), steelMat);
    pillar.position.set(px, height / 2, pz);
    const horn = new THREE.Mesh(
      new THREE.ConeGeometry(0.32, 0.52, 12),
      new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.85, roughness: 0.25 }),
    );
    horn.position.set(px, height - 0.1, pz + 0.35);
    horn.rotation.x = Math.PI * 0.48;
    horn.rotation.z = side === 'left' ? -0.3 : 0.3;
    const ledMat = new THREE.MeshBasicMaterial({
      color: 0xfcd34d,
      transparent: true,
      opacity: 0.2,
    });
    const led = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 10), ledMat);
    led.position.set(px, height + 0.14, pz + 0.12);
    root.add(pillar, horn, led);

    const wave = new THREE.Mesh(
      new THREE.RingGeometry(0.36, 0.46, 24),
      new THREE.MeshBasicMaterial({
        color: 0xfcd34d,
        transparent: true,
        opacity: 0.0,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    wave.position.set(px, height - 0.1, pz + 0.72);
    root.add(wave);
    paWaves.push({ mesh: wave, side, ledMat });
  };

  // Spatial left & right PA speaker pairs along Photo Zone, Check/Security Hall, and Waiting Lounge/Concourse
  addSpatialPaSpeaker(-19.6, -121.0, 'left', 4.1);
  addSpatialPaSpeaker(19.6, -121.0, 'right', 4.1);
  addSpatialPaSpeaker(-23.8, -96.5, 'left', 4.8);
  addSpatialPaSpeaker(23.8, -96.5, 'right', 4.8);
  addSpatialPaSpeaker(-19.6, -70.5, 'left', 4.2);
  addSpatialPaSpeaker(-9.4, -70.5, 'right', 4.2);
  addSpatialPaSpeaker(22.2, -71.2, 'right', 4.2);

  // Concourse Cafes, Restaurants & Marts (right: x = 6.5, 16.0, 25.0 — spaced clearly!)
  const javaKiosk = buildConcourseKiosk('HIMALAYAN JAVA', 'COFFEE & BAKERY', 0x3b2618, '#f59e0b', 0x5c3d28, 7.4);
  javaKiosk.position.set(6.5, 0.12, -76.5);
  const restKiosk = buildConcourseKiosk('RESTAURANT', 'NEPALI & INT’L DINING', 0x45201a, '#f97316', 0x7c2d12, 7.4);
  restKiosk.position.set(16.0, 0.12, -76.5);
  const martKiosk = buildConcourseKiosk('AIRPORT MART', 'SNACKS & DUTY FREE', 0x1e2c42, '#38bdf8', 0x334155, 7.4);
  martKiosk.position.set(25.0, 0.12, -76.5);
  root.add(javaKiosk, restKiosk, martKiosk);

  // Waiting Room Boarding Call Gate Portal (Gate 2) right before the perimeter road
  const gate2Tex = makeSignTexture('GATE 2 · BOARDING CALL', 'EK 2154 / FZ 574 → DUBAI', '#0f172a', '#fcd34d', '#f8fafc', 640, 144);
  addOverheadSign(root, gate2Tex, 6.2, 1.35, 0, 4.2, -68.8, 3.4);
  const boardingPulseMat = new THREE.MeshBasicMaterial({
    color: 0xfcd34d,
    transparent: true,
    opacity: 0.45,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const gateRing = new THREE.Mesh(new THREE.RingGeometry(1.15, 1.38, 32), boardingPulseMat);
  gateRing.rotation.x = -Math.PI / 2;
  gateRing.position.set(0, 0.14, -69.5);
  root.add(gateRing);

  // =========================================================================
  // 5. PANORAMIC GLASS APRON SHUTTLE BUS, BOARDING QUEUE & STAIRS TO AIRCRAFT
  // =========================================================================
  const transferBus = new THREE.Group();
  transferBus.name = 'tia-transfer-shuttle';
  const busShellMat = new THREE.MeshPhysicalMaterial({
    color: 0xe6ecf4,
    roughness: 0.28,
    metalness: 0.2,
    clearcoat: 0.6,
  });
  const busAccentMat = new THREE.MeshStandardMaterial({ color: 0x1f62b5, roughness: 0.35, metalness: 0.22 });
  const busTrimMat = new THREE.MeshStandardMaterial({ color: 0x1b2029, roughness: 0.55 });
  const busWindowMat = new THREE.MeshPhysicalMaterial({
    color: 0x7db3e8,
    roughness: 0.08,
    metalness: 0.15,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
  });
  const busFloor = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.42, 9.8), busTrimMat);
  busFloor.position.y = 0.64;
  busFloor.castShadow = true;
  const busSkirt = new THREE.Mesh(new THREE.BoxGeometry(2.86, 0.44, 9.85), busAccentMat);
  busSkirt.position.y = 1.04;
  const busRoof = new THREE.Mesh(new THREE.BoxGeometry(2.86, 0.28, 9.8), busShellMat);
  busRoof.position.y = 2.86;
  busRoof.castShadow = true;
  const busFrontWall = new THREE.Mesh(new THREE.BoxGeometry(2.82, 0.9, 0.3), busShellMat);
  busFrontWall.position.set(0, 0.95, 4.78);
  const busRearWall = new THREE.Mesh(new THREE.BoxGeometry(2.82, 2.02, 0.24), busShellMat);
  busRearWall.position.set(0, 1.82, -4.78);
  // Translucent panoramic glass walls so passengers inside seats & aisle are clearly visible!
  const busGlassLeft = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.38, 8.9), busWindowMat);
  busGlassLeft.position.set(-1.39, 2.04, 0.1);
  const busGlassRight = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.38, 8.9), busWindowMat);
  busGlassRight.position.set(1.39, 2.04, 0.1);
  const busWindshield = new THREE.Mesh(new THREE.BoxGeometry(2.64, 1.36, 0.08), busWindowMat);
  busWindshield.position.set(0, 2.02, 4.86);
  transferBus.add(busFloor, busSkirt, busRoof, busFrontWall, busRearWall, busGlassLeft, busGlassRight, busWindshield);

  // Subtle window mullions & warm interior ceiling strip
  for (let mz = -3.8; mz <= 3.8; mz += 1.9) {
    [-1.4, 1.4].forEach((mx) => {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.09, 1.5, 0.09), busTrimMat);
      post.position.set(mx, 2.04, mz);
      transferBus.add(post);
    });
  }
  const busInteriorLight = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.06, 8.4),
    new THREE.MeshBasicMaterial({ color: 0xffe8b8 }),
  );
  busInteriorLight.position.set(0, 2.68, -0.1);
  transferBus.add(busInteriorLight);

  // Wheels
  const bwGeo = new THREE.CylinderGeometry(0.46, 0.46, 0.34, 18);
  bwGeo.rotateZ(Math.PI / 2);
  const bwMat = new THREE.MeshStandardMaterial({ color: 0x161a20, roughness: 0.88 });
  [
    [-1.36, 0.46, 2.9],
    [1.36, 0.46, 2.9],
    [-1.36, 0.46, -2.9],
    [1.36, 0.46, -2.9],
  ].forEach(([wx, wy, wz]) => {
    const wh = new THREE.Mesh(bwGeo, bwMat);
    wh.position.set(wx, wy, wz);
    transferBus.add(wh);
  });

  // Headlights & amber roof beacon
  [-0.95, 0.95].forEach((hx) => {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.16, 0.08), new THREE.MeshBasicMaterial({ color: 0xfff3d0 }));
    hl.position.set(hx, 0.9, 4.95);
    transferBus.add(hl);
  });
  const busBeacon = new THREE.Mesh(
    new THREE.SphereGeometry(0.14, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xffa629 }),
  );
  busBeacon.position.set(0, 3.06, 3.8);
  transferBus.add(busBeacon);

  // Side & front destination banners
  const busLabelTex = makeSignTexture('TRANSFER · EK 2154', 'GATE 2 → STAND 2 AIRCRAFT', '#0f172a', '#fcd34d', '#ffffff', 512, 112);
  const busLabelFront = new THREE.Mesh(new THREE.PlaneGeometry(2.35, 0.48), new THREE.MeshBasicMaterial({ map: busLabelTex }));
  busLabelFront.position.set(0, 2.74, 4.93);
  const busLabelSideL = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 0.44), new THREE.MeshBasicMaterial({ map: busLabelTex }));
  busLabelSideL.rotation.y = -Math.PI / 2;
  busLabelSideL.position.set(-1.45, 1.04, 0);
  const busLabelSideR = busLabelSideL.clone();
  busLabelSideR.rotation.y = Math.PI / 2;
  busLabelSideR.position.set(1.45, 1.04, 0);
  transferBus.add(busLabelFront, busLabelSideL, busLabelSideR);

  // Interior driver + 10 visible passengers filling seats & center aisle (revealed as Gate 2 boards!)
  const busDriver = buildSeatedPassenger(70, false);
  busDriver.scale.setScalar(0.84);
  busDriver.position.set(-0.62, 0.85, 3.55);
  transferBus.add(busDriver);

  const busRiders: THREE.Group[] = [];
  const riderSlots: Array<{ x: number; z: number; seated: boolean; seed: number }> = [
    { x: -0.78, z: 2.1, seated: true, seed: 71 },
    { x: 0.78, z: 2.0, seated: true, seed: 72 },
    { x: -0.78, z: 0.7, seated: true, seed: 73 },
    { x: 0.78, z: 0.6, seated: true, seed: 74 },
    { x: 0.0, z: 1.35, seated: false, seed: 75 },
    { x: -0.78, z: -0.8, seated: true, seed: 76 },
    { x: 0.78, z: -0.9, seated: true, seed: 77 },
    { x: 0.0, z: -0.2, seated: false, seed: 78 },
    { x: -0.78, z: -2.4, seated: true, seed: 79 },
    { x: 0.78, z: -2.5, seated: true, seed: 80 },
  ];
  riderSlots.forEach((slot) => {
    const p = slot.seated ? buildSeatedPassenger(slot.seed, false) : buildHuman('passenger', slot.seed);
    p.scale.setScalar(0.82);
    p.position.set(slot.x, slot.seated ? 0.86 : 0.85, slot.z);
    p.visible = false;
    transferBus.add(p);
    busRiders.push(p);
  });

  // Smooth CatmullRomCurve3 apron tarmac route: Gate 2 curb -> east apron road -> past tanker -> aircraft stairs
  const shuttleRoute = new THREE.CatmullRomCurve3(
    [
      new THREE.Vector3(0.0, 0, -33.5),
      new THREE.Vector3(14.0, 0, -33.5),
      new THREE.Vector3(25.5, 0, -28.0),
      new THREE.Vector3(27.5, 0, -17.2),
      new THREE.Vector3(18.5, 0, -12.8),
      new THREE.Vector3(7.6, 0, -12.8),
    ],
    false,
    'catmullrom',
    0.45,
  );
  const _busPt = new THREE.Vector3();
  const _busTan = new THREE.Vector3();

  transferBus.position.set(0, 0, -33.5);
  transferBus.rotation.y = Math.PI / 2;
  root.add(transferBus);

  // Boarding passengers walking out from Gate 2 queue into the waiting shuttle bus
  const boardingQueue: THREE.Group[] = [];
  for (let i = 0; i < 6; i++) {
    const bp = buildHuman('passenger', 81 + i);
    bp.position.set(-1.0 + (i % 2) * 0.8, 0.12, -39.5 - i * 1.4);
    bp.visible = false;
    root.add(bp);
    boardingQueue.push(bp);
  }

  // Disembarking passengers stepping off the shuttle & climbing up mobile stairs into EK 2154
  const stairWalkers: THREE.Group[] = [];
  for (let i = 0; i < 4; i++) {
    const sw = buildHuman('passenger', 88 + i);
    sw.visible = false;
    root.add(sw);
    stairWalkers.push(sw);
  }

  // Mobile boarding stairs positioned cleanly beside hero Boeing 737-800 forward left door
  const stairs = buildMobileBoardingStairs();
  stairs.position.set(3.4, 0, -10.8);
  stairs.rotation.y = -Math.PI * 0.52;
  root.add(stairs);

  const update = (totalTime: number, seqTime: number, _dt: number): TiaDepartureStatus => {
    // Strictly non-looping finite forward time — NEVER wraps backward or traps on a step
    const t = Math.max(0, Math.min(TIA_SEQUENCE_DURATION, seqTime));

    // 0. Pre-Departure Luggage Packing Beat (t = 0..7.5s)
    const lidCloseK = THREE.MathUtils.smoothstep(t, 1.4, 3.8);
    packLidPivot.rotation.x = THREE.MathUtils.lerp(-1.85, 0, lidCloseK);
    const zipK = THREE.MathUtils.smoothstep(t, 3.6, 5.4);
    packZipper.position.x = THREE.MathUtils.lerp(11.48, 12.52, zipK);
    const tagScale = THREE.MathUtils.smoothstep(t, 5.1, 6.2);
    const ts = Math.max(0.01, tagScale);
    packTag.scale.set(ts, ts, ts);
    const pkAR = packer.getObjectByName('armR');
    const pkAL = packer.getObjectByName('armL');
    if (pkAR && pkAL) {
      const workWave = t < 6.4 ? Math.sin(totalTime * 2.8) * 0.14 : 0;
      pkAR.rotation.x = -0.85 + workWave;
      pkAL.rotation.x = -0.85 - workWave;
    }

    // 1. Taxi glides steadily through Welcome Gate past parking to Taxi Drop-Off curb (t = 7.5..21.5s)
    if (t < 7.5) {
      taxi.position.set(-3.2, 0, -162);
      taxi.rotation.y = Math.PI;
      taxiBrakes.color.setHex(0x6b1515);
    } else if (t < 20.5) {
      const k = THREE.MathUtils.smoothstep(t, 7.5, 20.0);
      taxi.position.set(-3.2, 0, THREE.MathUtils.lerp(-162, -125.8, k));
      taxi.rotation.y = Math.PI;
      taxiBrakes.color.setHex(t > 16.5 ? 0xff2222 : 0x6b1515);
    } else if (t < 92.0) {
      taxi.position.set(-3.2, 0, -125.8);
      taxiBrakes.color.setHex(0xff3333);
    } else {
      const k = THREE.MathUtils.smoothstep(t, 92.0, 102.0);
      taxi.position.set(-3.2, 0, THREE.MathUtils.lerp(-125.8, -116.5, k));
      taxiBrakes.color.setHex(0x6b1515);
    }

    // 2. Traveler exits taxi -> relaxed Family Goodbye & Photo Moment (t = 22.0..32.0s) -> walks into hall
    if (t < 20.5) {
      photoTraveler.visible = false;
      photoTraveler.position.set(-6.0, 0.16, -125.4);
      (photoFlashSprite.material as THREE.SpriteMaterial).opacity = 0;
    } else if (t < 23.0) {
      photoTraveler.visible = true;
      const k = THREE.MathUtils.smoothstep(t, 20.5, 22.8);
      photoTraveler.position.set(
        THREE.MathUtils.lerp(-6.0, -9.2, k),
        0.16,
        THREE.MathUtils.lerp(-125.4, -124.8, k),
      );
      photoTraveler.rotation.y = THREE.MathUtils.lerp(-Math.PI * 0.45, 0.1, k);
      const stride = Math.sin(totalTime * 2.9) * 0.28 * (1 - k * 0.8);
      const tL = photoTraveler.getObjectByName('legL');
      const tR = photoTraveler.getObjectByName('legR');
      if (tL && tR) {
        tL.rotation.x = stride;
        tR.rotation.x = -stride;
      }
      (photoFlashSprite.material as THREE.SpriteMaterial).opacity = 0;
    } else if (t < 31.8) {
      photoTraveler.visible = true;
      photoTraveler.position.set(-9.2, 0.16, -124.8);
      photoTraveler.rotation.y = 0.08;
      const tL = photoTraveler.getObjectByName('legL');
      const tR = photoTraveler.getObjectByName('legR');
      const tAR = photoTraveler.getObjectByName('armR');
      if (tL && tR) {
        tL.rotation.x = 0;
        tR.rotation.x = 0;
      }
      if (tAR) {
        tAR.rotation.x = -1.6 + Math.sin(totalTime * 2.2) * 0.12;
      }
      // Three gentle camera flash pulses across the relaxed 10s Family Photo hold
      const p1 = Math.max(0, 1 - Math.abs(t - 24.8) / 0.3);
      const p2 = Math.max(0, 1 - Math.abs(t - 27.6) / 0.3);
      const p3 = Math.max(0, 1 - Math.abs(t - 30.2) / 0.3);
      const flash = Math.max(p1, p2, p3);
      (photoFlashSprite.material as THREE.SpriteMaterial).opacity = flash * 0.9;
      const fs = 0.9 + flash * 2.2;
      photoFlashSprite.scale.set(fs, fs, 1);
    } else {
      photoTraveler.visible = true;
      const k = THREE.MathUtils.smoothstep(t, 31.8, 38.5);
      photoTraveler.position.set(
        THREE.MathUtils.lerp(-9.2, -2.2, k),
        0.16,
        THREE.MathUtils.lerp(-124.8, -110.5, k),
      );
      photoTraveler.rotation.y = THREE.MathUtils.lerp(0.08, 0.35, k);
      const stride = Math.sin(totalTime * 3.0) * 0.28 * (k < 0.98 ? 1 : 0);
      const tL = photoTraveler.getObjectByName('legL');
      const tR = photoTraveler.getObjectByName('legR');
      const tAR = photoTraveler.getObjectByName('armR');
      if (tL && tR) {
        tL.rotation.x = stride;
        tR.rotation.x = -stride;
      }
      if (tAR) tAR.rotation.x = -stride * 0.45;
      (photoFlashSprite.material as THREE.SpriteMaterial).opacity = 0;
    }

    // 3. Calm, steady 44-NPC goodbye crowd & interior lounge motion
    crowd.forEach((m) => {
      const armL = m.obj.getObjectByName('armL');
      const armR = m.obj.getObjectByName('armR');
      const head = m.obj.getObjectByName('head');
      if (m.mode === 'wave') {
        if (armR) {
          armR.rotation.x = -2.35 + Math.sin(totalTime * 2.3 + m.phase) * 0.14;
          armR.rotation.z = -0.32 + Math.sin(totalTime * 2.5 + m.phase) * 0.22;
        }
        if (armL) armL.rotation.x = Math.sin(totalTime * 1.1 + m.phase) * 0.05;
      } else if (m.mode === 'photo' && m.flashSprite) {
        const cycle = (totalTime + m.phase * 1.3) % 6.2;
        const flash = cycle < 0.16 ? 1 - cycle / 0.16 : 0;
        (m.flashSprite.material as THREE.SpriteMaterial).opacity = flash * 0.72;
        const fs = 0.75 + flash * 1.35;
        m.flashSprite.scale.set(fs, fs, 1);
      } else if (m.mode === 'phone' || m.mode === 'seatedPhone') {
        if (head) head.rotation.y = Math.sin(totalTime * 0.7 + m.phase) * 0.08;
        if (armR) armR.rotation.z = Math.sin(totalTime * 0.9 + m.phase) * 0.03;
      } else if (m.mode === 'seated') {
        if (head) head.rotation.y = Math.sin(totalTime * 0.55 + m.phase) * 0.14;
      } else if (m.mode === 'idle') {
        if (armL) armL.rotation.x = Math.sin(totalTime * 0.9 + m.phase) * 0.04;
        if (armR) armR.rotation.x = -Math.sin(totalTime * 0.9 + m.phase) * 0.04;
      }
    });

    // 4. Unhurried Luggage Trolley Walk gliding across check-in -> security -> immigration -> boarding pass
    const trolleyK = THREE.MathUtils.smoothstep(t, 32.0, 68.5);
    const tz = THREE.MathUtils.lerp(-109.5, -86.2, trolleyK);
    trolleyTraveller.position.set(-2.2, 0.16, tz);
    const movingTrolley = t >= 32.0 && t <= 68.5;
    const lL = walkerHuman.getObjectByName('legL');
    const lR = walkerHuman.getObjectByName('legR');
    if (lL && lR) {
      const stride = movingTrolley ? Math.sin(totalTime * 2.9) * 0.28 : 0;
      lL.rotation.x = stride;
      lR.rotation.x = -stride;
    }

    // Smooth, unhurried X-ray security belt animated suitcase loop
    const bagK = (totalTime * 0.22) % 1;
    xrayBag.position.z = THREE.MathUtils.lerp(-2.2, 2.2, bagK);

    // 5. Spatial left/right PA speaker rings (quiet once shuttle leaves!) & slow 8.5s departure board
    const activePa = getActivePaCue(t);
    paWaves.forEach((sp, idx) => {
      const lit =
        activePa !== null && (activePa.side === 'both' || activePa.side === sp.side);
      const wp = (totalTime * 0.34 + idx * 0.37) % 1;
      const sc = lit ? 1 + wp * 2.8 : 1;
      sp.mesh.scale.set(sc, sc, 1);
      (sp.mesh.material as THREE.MeshBasicMaterial).opacity = lit ? (1 - wp) * 0.42 : 0;
      sp.ledMat.opacity = lit ? 0.55 + Math.sin(totalTime * 2.4) * 0.25 : 0.14;
    });
    boardingPulseMat.opacity = t < 90 ? 0.22 + Math.sin(totalTime * 1.6) * 0.12 : 0.08;

    // Update departure board ~2.8x slower (8.5s per page, calm progress tick every 0.85s)
    const boardPage = Math.floor(t / 8.5);
    const boardTick = Math.floor(t / 0.85);
    if (boardTick !== rig.lastBoardTick) {
      rig.lastBoardTick = boardTick;
      drawDepartureBoard(departureBoardCanvas, boardPage, t);
      departureBoardTex.needsUpdate = true;
    }

    // 6. Gate 2 Shuttle Loading (t = 84..90s): queue walks in, riders visibly fill seats & aisle
    boardingQueue.forEach((bp, i) => {
      if (t >= 83.5 && t < 90.0) {
        const localK = THREE.MathUtils.clamp((t - (83.6 + i * 0.65)) / 2.2, 0, 1);
        bp.visible = localK > 0 && localK < 0.99;
        bp.position.set(
          THREE.MathUtils.lerp(-0.8 + (i % 2) * 0.8, 0.0, localK),
          0.12,
          THREE.MathUtils.lerp(-40.5, -34.2, localK),
        );
        bp.rotation.y = 0;
        const bL = bp.getObjectByName('legL');
        const bR = bp.getObjectByName('legR');
        if (bL && bR) {
          const st = Math.sin(totalTime * 4.4 + i) * 0.32;
          bL.rotation.x = st;
          bR.rotation.x = -st;
        }
      } else {
        bp.visible = false;
      }
    });

    busRiders.forEach((rider, idx) => {
      const boardAt = 84.5 + idx * 0.45;
      const disembarkAt = 100.0 + idx * 0.38;
      if (t < 99.8) {
        rider.visible = t >= boardAt;
      } else {
        // Passengers gradually exit at aircraft stairs during final moments
        rider.visible = idx >= 4 && t < disembarkAt + 1.5;
      }
    });

    // 7. Full Visible Apron Shuttle Ride along CatmullRomCurve3 (t = 90.0..100.2s)
    busBeacon.visible = Math.sin(totalTime * 6.5) > 0.1;
    if (t < 90.0) {
      shuttleRoute.getPointAt(0, _busPt);
      shuttleRoute.getTangentAt(0, _busTan);
      transferBus.position.copy(_busPt);
      transferBus.rotation.y = Math.atan2(_busTan.x, _busTan.z);
    } else if (t < 100.2) {
      const rawK = (t - 90.0) / 10.2;
      const k = rawK * rawK * (3 - 2 * rawK);
      shuttleRoute.getPointAt(k, _busPt);
      shuttleRoute.getTangentAt(k, _busTan);
      transferBus.position.copy(_busPt);
      transferBus.rotation.y = Math.atan2(_busTan.x, _busTan.z);
    } else {
      shuttleRoute.getPointAt(1, _busPt);
      shuttleRoute.getTangentAt(1, _busTan);
      transferBus.position.copy(_busPt);
      transferBus.rotation.y = Math.atan2(_busTan.x, _busTan.z);
    }

    // 8. Disembarking passengers walk from shuttle door up mobile boarding stairs to EK 2154!
    stairWalkers.forEach((sw, i) => {
      if (t >= 99.8) {
        const k = THREE.MathUtils.clamp((t - (99.9 + i * 0.55)) / 2.6, 0, 1);
        sw.visible = k > 0 && k < 0.99;
        if (k < 0.35) {
          const w = k / 0.35;
          sw.position.set(THREE.MathUtils.lerp(6.8, 4.9, w), 0.12, THREE.MathUtils.lerp(-12.2, -10.8, w));
          sw.rotation.y = -Math.PI * 0.65;
        } else {
          const w = (k - 0.35) / 0.65;
          sw.position.set(
            THREE.MathUtils.lerp(4.9, 1.4, w),
            THREE.MathUtils.lerp(0.2, 3.15, w),
            THREE.MathUtils.lerp(-10.8, -9.9, w),
          );
          sw.rotation.y = -Math.PI * 0.55;
        }
        const sL = sw.getObjectByName('legL');
        const sR = sw.getObjectByName('legR');
        if (sL && sR) {
          const st = Math.sin(totalTime * 4.4 + i) * 0.32;
          sL.rotation.x = st;
          sR.rotation.x = -st;
        }
      } else {
        sw.visible = false;
      }
    });

    return getTiaDepartureStatus(seqTime);
  };

  const rig: TiaDepartureRig = {
    root,
    taxi,
    taxiBrakes,
    crowd,
    photoTraveler,
    photoFlashSprite,
    trolleyTraveller,
    xrayBag,
    paWaves,
    departureBoardTex,
    departureBoardCanvas,
    boardingPulseMat,
    transferBus,
    lastBoardTick: -1,
    update,
  };
  return rig;
}
