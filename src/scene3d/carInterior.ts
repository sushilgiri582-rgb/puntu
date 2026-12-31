import * as THREE from 'three';
import {
  BlinkerState,
  RoadTripSpeakerRole,
  RoadTripTelemetry,
} from '../data/roadTrip';
import { TextureBundle3D } from './textures';

export interface CabinPersonRig {
  role: RoadTripSpeakerRole;
  root: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  jaw: THREE.Mesh;
  leftEyelid: THREE.Mesh;
  rightEyelid: THREE.Mesh;
  baseHeadYaw: number;
  baseHeadPitch: number;
  baseTorsoY: number;
  blinkOffset: number;
  leftHand?: THREE.Object3D;
  rightHand?: THREE.Object3D;
}

export interface RealisticCarRig {
  group: THREE.Group;
  bodyGroup: THREE.Group;
  wheels: THREE.Object3D[];
  steeringWheel: THREE.Group;
  turnStalk: THREE.Group;
  leftMirrorSignalMat: THREE.MeshBasicMaterial;
  rightMirrorSignalMat: THREE.MeshBasicMaterial;
  headlightLeftMat: THREE.MeshBasicMaterial;
  headlightRightMat: THREE.MeshBasicMaterial;
  taillightLeftMat: THREE.MeshBasicMaterial;
  taillightRightMat: THREE.MeshBasicMaterial;
  cabinLight: THREE.PointLight;
  people: CabinPersonRig[];
  leftGripLocal: THREE.Object3D;
  rightGripLocal: THREE.Object3D;
  clusterCanvas: HTMLCanvasElement;
  clusterCtx: CanvasRenderingContext2D;
  clusterTex: THREE.CanvasTexture;
  navCanvas: HTMLCanvasElement;
  navCtx: CanvasRenderingContext2D;
  navTex: THREE.CanvasTexture;
  update: (
    dt: number,
    totalTime: number,
    telemetry: RoadTripTelemetry,
    musicOn: boolean,
  ) => void;
}

function makeLeatherTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#262930';
  ctx.fillRect(0, 0, 256, 256);

  // Fine perforated grain
  for (let y = 0; y < 256; y += 6) {
    for (let x = 0; x < 256; x += 6) {
      ctx.fillStyle = (x + y) % 12 === 0 ? 'rgba(0,0,0,0.22)' : 'rgba(255,255,255,0.025)';
      ctx.fillRect(x, y, 2, 2);
    }
  }
  // Subtle horizontal bolster stitching
  ctx.strokeStyle = 'rgba(210,185,150,0.28)';
  ctx.setLineDash([4, 5]);
  ctx.lineWidth = 1.5;
  [64, 128, 192].forEach((y) => {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y);
    ctx.stroke();
  });

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  return tex;
}

function makeFabricTexture(baseHex: string, weaveHex: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = weaveHex;
  for (let y = 0; y < 128; y += 4) {
    for (let x = 0; x < 128; x += 4) {
      if ((x + y) % 8 === 0) ctx.fillRect(x, y, 2, 2);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  return tex;
}

interface PersonStyle {
  role: RoadTripSpeakerRole;
  skinColor: number;
  hairColor: number;
  coatColor: number;
  coatAccent: string;
  scarfColor?: number;
  hairStyle: 'short' | 'shoulder' | 'parted' | 'bun';
  scale?: number;
  baseHeadYaw: number;
  baseHeadPitch: number;
  blinkOffset: number;
}

function buildHumanOccupant(style: PersonStyle, isDriver: boolean): CabinPersonRig {
  const root = new THREE.Group();
  const s = style.scale ?? 1;
  root.scale.setScalar(s);

  const skinMat = new THREE.MeshStandardMaterial({
    color: style.skinColor,
    roughness: 0.62,
    metalness: 0.02,
  });
  const lipMat = new THREE.MeshStandardMaterial({
    color: 0xa4625c,
    roughness: 0.55,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: style.hairColor,
    roughness: 0.72,
    metalness: 0.05,
  });
  const coatTex = makeFabricTexture(
    `#${style.coatColor.toString(16).padStart(6, '0')}`,
    style.coatAccent,
  );
  const coatMat = new THREE.MeshStandardMaterial({
    map: coatTex,
    roughness: 0.84,
    metalness: 0.03,
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    color: 0x1e2430,
    roughness: 0.88,
  });

  // Lower seated thighs (rest flush on seat cushion)
  [-0.105, 0.105].forEach((side) => {
    const thigh = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.068, 0.34, 6, 10),
      pantsMat,
    );
    thigh.rotation.x = Math.PI / 2 - 0.08;
    thigh.position.set(side, 0.09, -0.2);
    root.add(thigh);
  });

  // Articulated torso pivot at waist/hips
  const torso = new THREE.Group();
  torso.position.set(0, 0.12, 0.02);
  root.add(torso);

  // Sculpted upper chest / jacket
  const chest = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.155, 0.28, 8, 14),
    coatMat,
  );
  chest.scale.set(1.16, 1.0, 0.72);
  chest.position.set(0, 0.24, 0);
  chest.rotation.x = -0.09; // Natural slightly reclined seated posture
  torso.add(chest);

  // Broad natural shoulders
  const shoulders = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.072, 0.28, 8, 12),
    coatMat,
  );
  shoulders.rotation.z = Math.PI / 2;
  shoulders.position.set(0, 0.42, 0.01);
  torso.add(shoulders);

  // Collar or cozy winter scarf
  if (style.scarfColor) {
    const scarf = new THREE.Mesh(
      new THREE.TorusGeometry(0.088, 0.034, 10, 18),
      new THREE.MeshStandardMaterial({ color: style.scarfColor, roughness: 0.9 }),
    );
    scarf.rotation.x = Math.PI / 2 - 0.08;
    scarf.position.set(0, 0.465, -0.008);
    torso.add(scarf);
  } else {
    const collar = new THREE.Mesh(
      new THREE.TorusGeometry(0.078, 0.024, 8, 16),
      coatMat,
    );
    collar.rotation.x = Math.PI / 2 - 0.12;
    collar.position.set(0, 0.465, -0.005);
    torso.add(collar);
  }

  // Arms
  let leftHand: THREE.Object3D | undefined;
  let rightHand: THREE.Object3D | undefined;

  if (isDriver) {
    // Realistic bent arms reaching naturally toward the 9-and-3 positions on the wheel
    [-1, 1].forEach((side) => {
      const upperArm = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.044, 0.22, 6, 10),
        coatMat,
      );
      upperArm.position.set(side * 0.21, 0.31, -0.11);
      upperArm.rotation.x = 0.72;
      upperArm.rotation.z = side * -0.18;
      torso.add(upperArm);

      const forearm = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.036, 0.2, 6, 10),
        coatMat,
      );
      forearm.position.set(side * 0.185, 0.27, -0.3);
      forearm.rotation.x = 1.48;
      forearm.rotation.z = side * 0.14;
      torso.add(forearm);
    });
    // Hands attached directly to steering wheel rim handles (positioned inside buildRealisticCarCabin)
    leftHand = new THREE.Group();
    rightHand = new THREE.Group();
  } else {
    // Relaxed passenger arms resting comfortably on lap/armrest
    [-1, 1].forEach((side) => {
      const upperArm = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.042, 0.21, 6, 10),
        coatMat,
      );
      upperArm.position.set(side * 0.19, 0.28, -0.05);
      upperArm.rotation.x = 0.32;
      upperArm.rotation.z = side * -0.12;
      torso.add(upperArm);

      const forearm = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.034, 0.19, 6, 10),
        coatMat,
      );
      forearm.position.set(side * 0.14, 0.14, -0.19);
      forearm.rotation.x = 1.38;
      forearm.rotation.z = side * 0.38;
      torso.add(forearm);

      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.034, 10, 8), skinMat);
      hand.scale.set(0.82, 0.65, 1.15);
      hand.position.set(side * 0.085, 0.115, -0.28);
      torso.add(hand);
    });
  }

  // Neck
  const neck = new THREE.Mesh(
    new THREE.CylinderGeometry(0.046, 0.056, 0.11, 12),
    skinMat,
  );
  neck.position.set(0, 0.505, -0.008);
  torso.add(neck);

  // Articulated Head
  const head = new THREE.Group();
  head.position.set(0, 0.605, -0.012);
  head.rotation.set(style.baseHeadPitch, style.baseHeadYaw, 0);
  torso.add(head);

  // Natural sculpted oval cranium
  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.098, 22, 18), skinMat);
  cranium.scale.set(0.88, 1.08, 0.96);
  head.add(cranium);

  // Subtle nose bridge facing forward (-Z)
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.015, 0.042, 8), skinMat);
  nose.rotation.x = -Math.PI / 2 - 0.15;
  nose.position.set(0, -0.005, -0.098);
  head.add(nose);

  // Ears
  [-0.086, 0.086].forEach((ex) => {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.019, 8, 8), skinMat);
    ear.scale.set(0.55, 1.1, 0.78);
    ear.position.set(ex, 0.002, 0.008);
    head.add(ear);
  });

  // Realistic Eyes + Blinking Eyelids
  const scleraMat = new THREE.MeshStandardMaterial({ color: 0xf5f5f2, roughness: 0.25 });
  const irisMat = new THREE.MeshStandardMaterial({ color: 0x2c2017, roughness: 0.2 });
  const browMat = new THREE.MeshStandardMaterial({ color: style.hairColor, roughness: 0.8 });

  const makeEye = (ex: number) => {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.013, 10, 8), scleraMat);
    eye.position.set(ex, 0.016, -0.083);
    head.add(eye);

    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.007, 8, 8), irisMat);
    iris.position.set(ex, 0.016, -0.093);
    head.add(iris);

    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.006, 0.009), browMat);
    brow.position.set(ex, 0.036, -0.084);
    brow.rotation.z = ex < 0 ? 0.06 : -0.06;
    head.add(brow);

    const lid = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.019, 0.014), skinMat);
    lid.position.set(ex, 0.024, -0.088);
    lid.scale.y = 0.05;
    head.add(lid);
    return lid;
  };
  const leftEyelid = makeEye(-0.032);
  const rightEyelid = makeEye(0.032);

  // Articulated lower jaw / lip-sync mouth mesh (moves smoothly when speaking!)
  const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.01, 0.012), lipMat);
  jaw.position.set(0, -0.042, -0.086);
  head.add(jaw);

  // Subtle chin warmth
  const chin = new THREE.Mesh(new THREE.SphereGeometry(0.034, 12, 10), skinMat);
  chin.scale.set(1.15, 0.85, 0.9);
  chin.position.set(0, -0.072, -0.045);
  head.add(chin);

  // Distinct Realistic Hairstyles
  const hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.102, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.62),
    hairMat,
  );
  hairCap.scale.set(0.92, 1.06, 0.99);
  hairCap.position.set(0, 0.014, 0.012);
  head.add(hairCap);

  if (style.hairStyle === 'shoulder') {
    const backHair = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.068, 0.14, 8, 12),
      hairMat,
    );
    backHair.scale.set(1.38, 1, 0.62);
    backHair.position.set(0, -0.06, 0.065);
    head.add(backHair);
  } else if (style.hairStyle === 'bun') {
    const bun = new THREE.Mesh(new THREE.SphereGeometry(0.046, 12, 10), hairMat);
    bun.position.set(0, 0.025, 0.108);
    head.add(bun);
  } else if (style.hairStyle === 'parted') {
    const fringe = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.028, 0.048), hairMat);
    fringe.position.set(-0.012, 0.082, -0.068);
    fringe.rotation.z = -0.14;
    head.add(fringe);
  }

  return {
    role: style.role,
    root,
    torso,
    head,
    jaw,
    leftEyelid,
    rightEyelid,
    baseHeadYaw: style.baseHeadYaw,
    baseHeadPitch: style.baseHeadPitch,
    baseTorsoY: 0.12,
    blinkOffset: style.blinkOffset,
    leftHand,
    rightHand,
  };
}

function drawInstrumentCluster(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  telemetry: RoadTripTelemetry,
  blinkOn: boolean,
): void {
  ctx.fillStyle = '#070b14';
  ctx.fillRect(0, 0, w, h);

  // Subtle curved bezel glow
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#111a2d');
  grad.addColorStop(1, '#05080f');
  ctx.fillStyle = grad;
  ctx.fillRect(6, 6, w - 12, h - 12);

  // Left: Speedometer Dial
  const cx1 = 128;
  const cy = 92;
  ctx.strokeStyle = 'rgba(148,163,184,0.28)';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(cx1, cy, 56, Math.PI * 0.78, Math.PI * 2.22);
  ctx.stroke();

  const speedFrac = Math.min(1, telemetry.speedMph / 100);
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(cx1, cy, 56, Math.PI * 0.78, Math.PI * (0.78 + 1.44 * speedFrac));
  ctx.stroke();

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 34px ui-monospace, monospace';
  ctx.textAlign = 'center';
  ctx.fillText(String(telemetry.speedMph), cx1, cy + 8);
  ctx.fillStyle = '#94a3b8';
  ctx.font = '11px sans-serif';
  ctx.fillText('MPH', cx1, cy + 28);

  // Right: RPM Dial
  const cx2 = w - 128;
  ctx.strokeStyle = 'rgba(148,163,184,0.28)';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(cx2, cy, 56, Math.PI * 0.78, Math.PI * 2.22);
  ctx.stroke();

  const rpmFrac = Math.min(1, telemetry.rpm / 6000);
  ctx.strokeStyle = rpmFrac > 0.72 ? '#f59e0b' : '#2dd4bf';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(cx2, cy, 56, Math.PI * 0.78, Math.PI * (0.78 + 1.44 * rpmFrac));
  ctx.stroke();

  ctx.fillStyle = '#e2e8f0';
  ctx.font = 'bold 20px ui-monospace, monospace';
  ctx.fillText((telemetry.rpm / 1000).toFixed(1), cx2, cy + 6);
  ctx.fillStyle = '#94a3b8';
  ctx.font = '10px sans-serif';
  ctx.fillText('x1000 RPM', cx2, cy + 24);

  // Center: Gear D, Temp, Turn signals, Seatbelt alert
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 24px ui-monospace, monospace';
  ctx.fillText('D', w / 2, 74);

  ctx.fillStyle = '#94a3b8';
  ctx.font = '12px ui-monospace, monospace';
  ctx.fillText('28°F · I-29 S', w / 2, 98);
  ctx.fillText(`${telemetry.etaMinutes} min`, w / 2, 118);

  // Green Left / Right blinker arrows
  const leftLit = telemetry.blinker === 'left' && blinkOn;
  const rightLit = telemetry.blinker === 'right' && blinkOn;

  ctx.fillStyle = leftLit ? '#22c55e' : 'rgba(148,163,184,0.18)';
  ctx.beginPath();
  ctx.moveTo(w / 2 - 58, 30);
  ctx.lineTo(w / 2 - 42, 20);
  ctx.lineTo(w / 2 - 42, 40);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = rightLit ? '#22c55e' : 'rgba(148,163,184,0.18)';
  ctx.beginPath();
  ctx.moveTo(w / 2 + 58, 30);
  ctx.lineTo(w / 2 + 42, 20);
  ctx.lineTo(w / 2 + 42, 40);
  ctx.closePath();
  ctx.fill();

  // Seatbelt icon when active
  if (telemetry.seatbeltAlert && blinkOn) {
    ctx.fillStyle = '#ef4444';
    ctx.font = 'bold 11px sans-serif';
    ctx.fillText('SEATBELT', w / 2, 140);
  }
}

function drawDashboardNav(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  telemetry: RoadTripTelemetry,
  musicOn: boolean,
): void {
  // Deep midnight map backdrop
  ctx.fillStyle = '#09111f';
  ctx.fillRect(0, 0, w, h);

  // Subtle street grid
  ctx.strokeStyle = 'rgba(148,163,184,0.11)';
  ctx.lineWidth = 1;
  for (let x = 24; x < w; x += 38) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }
  for (let y = 50; y < h; y += 34) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  // Stylized Sioux Falls (FSD) -> I-29 South -> Exit 26 -> Vermillion route polyline
  const route: Array<[number, number]> = [
    [130, 82],
    [148, 118],
    [152, 168],
    [164, 210],
    [196, 232],
    [258, 236],
  ];
  // Remaining route
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 8;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  route.forEach(([rx, ry], i) => (i === 0 ? ctx.moveTo(rx, ry) : ctx.lineTo(rx, ry)));
  ctx.stroke();

  // Active glowing cyan navigation line
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 4;
  ctx.beginPath();
  route.forEach(([rx, ry], i) => (i === 0 ? ctx.moveTo(rx, ry) : ctx.lineTo(rx, ry)));
  ctx.stroke();

  // Labels
  ctx.fillStyle = '#cbd5e1';
  ctx.font = 'bold 12px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('FSD Airport', 144, 86);
  ctx.fillText('I-29 S', 164, 150);
  ctx.fillText('Exit 26', 176, 206);
  ctx.fillStyle = '#fde68a';
  ctx.fillText('Vermillion', 268, 240);

  // Moving vehicle position chevron
  const idxF = telemetry.progress * (route.length - 1);
  const idx = Math.min(route.length - 2, Math.floor(idxF));
  const f = idxF - idx;
  const px = route[idx][0] + (route[idx + 1][0] - route[idx][0]) * f;
  const py = route[idx][1] + (route[idx + 1][1] - route[idx][1]) * f;
  ctx.fillStyle = '#fbbf24';
  ctx.beginPath();
  ctx.arc(px, py, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Top Green Turn-by-Turn Navigation Banner
  ctx.fillStyle = '#065f46';
  ctx.fillRect(0, 0, w, 58);
  ctx.fillStyle = '#ecfdf5';
  ctx.font = 'bold 18px ui-monospace, monospace';
  ctx.fillText(telemetry.nextDistLabel, 18, 26);
  ctx.font = '13px sans-serif';
  ctx.fillStyle = '#d1fae5';
  ctx.fillText(telemetry.nextInstruction.slice(0, 38), 18, 46);

  // Right-side info column
  ctx.fillStyle = 'rgba(15,23,42,0.88)';
  ctx.fillRect(346, 58, w - 346, h - 58);
  ctx.strokeStyle = 'rgba(255,255,255,0.1)';
  ctx.beginPath();
  ctx.moveTo(346, 58);
  ctx.lineTo(346, h);
  ctx.stroke();

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 26px ui-monospace, monospace';
  ctx.fillText(`${telemetry.etaMinutes}m`, 362, 102);
  ctx.fillStyle = '#94a3b8';
  ctx.font = '11px sans-serif';
  ctx.fillText('ETA TO VERMILLION', 362, 120);

  ctx.fillStyle = '#38bdf8';
  ctx.font = 'bold 16px ui-monospace, monospace';
  ctx.fillText(`${telemetry.distanceRemainingMi} mi`, 362, 156);
  ctx.fillStyle = '#94a3b8';
  ctx.font = '11px sans-serif';
  ctx.fillText('REMAINING', 362, 173);

  ctx.fillStyle = musicOn ? '#fcd34d' : '#64748b';
  ctx.font = '11px sans-serif';
  ctx.fillText(musicOn ? '♫ Soft Drive Radio' : '♫ Audio Paused', 362, 224);

  // Bottom bar
  ctx.fillStyle = '#070b14';
  ctx.fillRect(0, h - 42, w, 42);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '12px sans-serif';
  ctx.fillText(telemetry.roadName, 18, h - 16);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#94a3b8';
  ctx.fillText('70°F CABIN · AUTO', w - 18, h - 16);
  ctx.textAlign = 'left';
}

/**
 * Builds a photorealistic modern American midsize SUV with a fully modeled
 * interior, dashboard, live instrument cluster & GPS screen, rotating steering
 * wheel, turn signals, seatbelts, mirrors, and 4 consistent animated passengers.
 * Forward direction is `-Z`; left-hand driver side is `-X`.
 */
export function buildRealisticCarCabin(tex: TextureBundle3D): RealisticCarRig {
  const group = new THREE.Group();
  const bodyGroup = new THREE.Group();
  group.add(bodyGroup);

  const leatherTex = makeLeatherTexture();
  const leatherMat = new THREE.MeshStandardMaterial({
    map: leatherTex,
    roughness: 0.62,
    metalness: 0.06,
  });
  const dashMat = new THREE.MeshStandardMaterial({
    color: 0x1b2029,
    roughness: 0.72,
    metalness: 0.08,
  });
  const pianoBlackMat = new THREE.MeshStandardMaterial({
    color: 0x0b0e14,
    roughness: 0.14,
    metalness: 0.35,
  });
  const alumMat = new THREE.MeshStandardMaterial({
    color: 0xbac2ce,
    roughness: 0.28,
    metalness: 0.85,
  });
  const carpetMat = new THREE.MeshStandardMaterial({
    color: 0x14171e,
    roughness: 0.96,
  });
  const paintMat = new THREE.MeshStandardMaterial({
    color: 0x253244, // Deep metallic pearl slate blue-charcoal American SUV
    roughness: 0.24,
    metalness: 0.72,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x8bb6d8,
    transparent: true,
    opacity: 0.18,
    roughness: 0.06,
    metalness: 0.25,
    depthWrite: false,
  });
  const mirrorGlassMat = new THREE.MeshStandardMaterial({
    color: 0xdbeafe,
    roughness: 0.06,
    metalness: 0.95,
  });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x15171c, roughness: 0.86 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xd0d6e0, metalness: 0.88, roughness: 0.22 });
  const beltMat = new THREE.MeshStandardMaterial({ color: 0x16181f, roughness: 0.88 });

  // -------------------------------------------------------------------------
  // 1. Floor Pan, Cargo Floor, Lower Exterior Body Shell & Wheels
  // -------------------------------------------------------------------------
  const floor = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.12, 3.8), carpetMat);
  floor.position.set(0, 0.42, 0.18);
  bodyGroup.add(floor);

  // Exterior metallic lower side skirts & doors (open inside so cabin is completely hollow & bright!)
  [-0.96, 0.96].forEach((side) => {
    const lowerDoor = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.64, 2.75), paintMat);
    lowerDoor.position.set(side, 0.72, 0.18);
    bodyGroup.add(lowerDoor);

    // Interior padded leather door cards with armrest & speaker
    const innerPanel = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.56, 2.6), leatherMat);
    innerPanel.position.set(side * 0.9, 0.75, 0.18);
    bodyGroup.add(innerPanel);

    const armrest = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.075, 2.1), leatherMat);
    armrest.position.set(side * 0.85, 0.82, 0.15);
    bodyGroup.add(armrest);

    const trimStrip = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.022, 2.3), alumMat);
    trimStrip.position.set(side * 0.865, 0.94, 0.15);
    bodyGroup.add(trimStrip);
  });

  // Sculpted Hood (`-Z`) & Trunk (`+Z`)
  const engineBay = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.66, 1.38), paintMat);
  engineBay.position.set(0, 0.72, -1.62);
  bodyGroup.add(engineBay);

  const hoodSlope = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.08, 1.32), paintMat);
  hoodSlope.position.set(0, 1.07, -1.58);
  hoodSlope.rotation.x = 0.08;
  bodyGroup.add(hoodSlope);

  const rearCargo = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.72, 0.92), paintMat);
  rearCargo.position.set(0, 0.76, 1.98);
  bodyGroup.add(rearCargo);

  // Front grille & LED headlights
  const grille = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.28, 0.06), pianoBlackMat);
  grille.position.set(0, 0.68, -2.31);
  bodyGroup.add(grille);

  const headlightLeftMat = new THREE.MeshBasicMaterial({ color: 0xfff3d4 });
  const headlightRightMat = new THREE.MeshBasicMaterial({ color: 0xfff3d4 });
  const hlLeft = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.1, 0.06), headlightLeftMat);
  hlLeft.position.set(-0.68, 0.82, -2.3);
  const hlRight = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.1, 0.06), headlightRightMat);
  hlRight.position.set(0.68, 0.82, -2.3);
  bodyGroup.add(hlLeft, hlRight);

  // Red LED taillights
  const taillightLeftMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  const taillightRightMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  const tlLeft = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.11, 0.06), taillightLeftMat);
  tlLeft.position.set(-0.7, 0.94, 2.44);
  const tlRight = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.11, 0.06), taillightRightMat);
  tlRight.position.set(0.7, 0.94, 2.44);
  bodyGroup.add(tlLeft, tlRight);

  // Subtle ground-skimming road headlight beams (soft, non-overexposed)
  [-0.68, 0.68].forEach((side) => {
    const beam = new THREE.Mesh(
      new THREE.ConeGeometry(2.1, 14, 16, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0xffefc9,
        transparent: true,
        opacity: 0.065,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    beam.rotation.x = Math.PI / 2 - 0.04;
    beam.position.set(side, 0.68, -9.2);
    bodyGroup.add(beam);
  });

  // Roof + Sleek Pillars (A, B, C) leaving open glass views!
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.085, 2.65), paintMat);
  roof.position.set(0, 1.72, 0.42);
  bodyGroup.add(roof);

  const headliner = new THREE.Mesh(
    new THREE.BoxGeometry(1.72, 0.03, 2.58),
    new THREE.MeshStandardMaterial({ color: 0x2a2f38, roughness: 0.94 }),
  );
  headliner.position.set(0, 1.665, 0.42);
  bodyGroup.add(headliner);

  [-0.89, 0.89].forEach((side) => {
    // Roof rails
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, 2.2), alumMat);
    rail.position.set(side * 0.84, 1.78, 0.46);
    bodyGroup.add(rail);

    // Slanted A-Pillar
    const aPillar = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.82, 0.085), dashMat);
    aPillar.position.set(side, 1.37, -0.78);
    aPillar.rotation.x = 0.56;
    bodyGroup.add(aPillar);

    // B-Pillar
    const bPillar = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.72, 0.1), dashMat);
    bPillar.position.set(side, 1.36, 0.25);
    bodyGroup.add(bPillar);

    // C-Pillar
    const cPillar = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.74, 0.18), dashMat);
    cPillar.position.set(side, 1.36, 1.66);
    cPillar.rotation.x = -0.22;
    bodyGroup.add(cPillar);

    // Clear Tinted Side Windows (passengers stay clearly visible from outside!)
    const sideGlass = new THREE.Mesh(new THREE.PlaneGeometry(2.38, 0.64), glassMat);
    sideGlass.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
    sideGlass.position.set(side * 0.97, 1.37, 0.42);
    bodyGroup.add(sideGlass);
  });

  // Windshield (angled glass with subtle realistic reflections)
  const windshield = new THREE.Mesh(new THREE.PlaneGeometry(1.74, 0.86), glassMat);
  windshield.position.set(0, 1.36, -0.8);
  windshield.rotation.x = 0.56;
  bodyGroup.add(windshield);

  // Rear window
  const rearWindow = new THREE.Mesh(new THREE.PlaneGeometry(1.72, 0.72), glassMat);
  rearWindow.position.set(0, 1.36, 1.72);
  rearWindow.rotation.y = Math.PI;
  rearWindow.rotation.x = -0.26;
  bodyGroup.add(rearWindow);

  // Side Mirrors + Amber Turn Signal Repeaters
  const leftMirrorSignalMat = new THREE.MeshBasicMaterial({ color: 0x3b2a10 });
  const rightMirrorSignalMat = new THREE.MeshBasicMaterial({ color: 0x3b2a10 });
  [-1, 1].forEach((side) => {
    const stalk = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.055, 0.07), paintMat);
    stalk.position.set(side * 1.03, 1.06, -0.58);
    bodyGroup.add(stalk);

    const housing = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 0.11), paintMat);
    housing.position.set(side * 1.12, 1.09, -0.56);
    bodyGroup.add(housing);

    const glass = new THREE.Mesh(new THREE.PlaneGeometry(0.19, 0.11), mirrorGlassMat);
    glass.position.set(side * 1.12, 1.09, -0.503);
    bodyGroup.add(glass);

    const sig = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.024, 0.02),
      side < 0 ? leftMirrorSignalMat : rightMirrorSignalMat,
    );
    sig.position.set(side * 1.13, 1.09, -0.618);
    bodyGroup.add(sig);
  });

  // Spinning Alloy Wheels
  const wheels: THREE.Object3D[] = [];
  const wheelCoords: Array<[number, number]> = [
    [-0.95, -1.35],
    [0.95, -1.35],
    [-0.95, 1.48],
    [0.95, 1.48],
  ];
  wheelCoords.forEach(([wx, wz]) => {
    const wheelPivot = new THREE.Group();
    wheelPivot.position.set(wx, 0.36, wz);
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.24, 24), tireMat);
    tire.rotation.z = Math.PI / 2;
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.23, 0.255, 14), rimMat);
    rim.rotation.z = Math.PI / 2;
    wheelPivot.add(tire, rim);
    wheels.push(wheelPivot);
    bodyGroup.add(wheelPivot);
  });

  // -------------------------------------------------------------------------
  // 2. Interior Dashboard, Steering Wheel, Center Console & Live Screens
  // -------------------------------------------------------------------------
  const dashUpper = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.28, 0.56), dashMat);
  dashUpper.position.set(0, 0.96, -0.78);
  bodyGroup.add(dashUpper);

  const dashTrim = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.032, 0.04), alumMat);
  dashTrim.position.set(0, 0.92, -0.495);
  bodyGroup.add(dashTrim);

  // Subtle warm amber ambient dashboard strip
  const ambientDash = new THREE.Mesh(
    new THREE.BoxGeometry(1.66, 0.012, 0.016),
    new THREE.MeshBasicMaterial({ color: 0xf5b95b }),
  );
  ambientDash.position.set(0, 0.902, -0.492);
  bodyGroup.add(ambientDash);

  // Live Digital Instrument Cluster Canvas (behind steering wheel at x = -0.42)
  const clusterCanvas = document.createElement('canvas');
  clusterCanvas.width = 512;
  clusterCanvas.height = 160;
  const clusterCtx = clusterCanvas.getContext('2d')!;
  const clusterTex = new THREE.CanvasTexture(clusterCanvas);
  clusterTex.colorSpace = THREE.SRGBColorSpace;

  const clusterScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.36, 0.125),
    new THREE.MeshBasicMaterial({ map: clusterTex }),
  );
  clusterScreen.position.set(-0.42, 0.99, -0.505);
  bodyGroup.add(clusterScreen);

  // Live Center Infotainment Touchscreen Navigation Map
  const navCanvas = document.createElement('canvas');
  navCanvas.width = 512;
  navCanvas.height = 300;
  const navCtx = navCanvas.getContext('2d')!;
  const navTex = new THREE.CanvasTexture(navCanvas);
  navTex.colorSpace = THREE.SRGBColorSpace;

  const navBezel = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.23, 0.03), pianoBlackMat);
  navBezel.position.set(0, 1.03, -0.48);
  navBezel.rotation.x = -0.14;
  bodyGroup.add(navBezel);

  const navScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.355, 0.206),
    new THREE.MeshBasicMaterial({ map: navTex }),
  );
  navScreen.position.set(0, 1.03, -0.464);
  navScreen.rotation.x = -0.14;
  bodyGroup.add(navScreen);

  // Center Console, Shifter, Cup Holders & Armrest
  const consoleBase = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.34, 1.25), dashMat);
  consoleBase.position.set(0, 0.62, 0.02);
  bodyGroup.add(consoleBase);

  const consoleTop = new THREE.Mesh(new THREE.BoxGeometry(0.31, 0.03, 0.72), pianoBlackMat);
  consoleTop.position.set(0, 0.798, -0.2);
  bodyGroup.add(consoleTop);

  // Electronic gear selector knob
  const shifterBase = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.03, 0.14), alumMat);
  shifterBase.position.set(-0.04, 0.82, -0.3);
  const shifterKnob = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.11, 0.075), leatherMat);
  shifterKnob.position.set(-0.04, 0.875, -0.3);
  shifterKnob.rotation.x = 0.2;
  bodyGroup.add(shifterBase, shifterKnob);

  // Travel coffee mug in cup holder
  const mug = new THREE.Mesh(
    new THREE.CylinderGeometry(0.038, 0.032, 0.13, 14),
    new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.72, roughness: 0.28 }),
  );
  mug.position.set(0.06, 0.865, -0.14);
  const mugLid = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.018, 14), pianoBlackMat);
  mugLid.position.set(0.06, 0.935, -0.14);
  bodyGroup.add(mug, mugLid);

  const armrestPad = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.085, 0.48), leatherMat);
  armrestPad.position.set(0, 0.83, 0.34);
  bodyGroup.add(armrestPad);

  // Steering Column, Rotating Leather Steering Wheel & Turn-Signal Stalk
  const column = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.048, 0.24, 12), dashMat);
  column.rotation.x = Math.PI / 2 - 0.26;
  column.position.set(-0.42, 0.92, -0.44);
  bodyGroup.add(column);

  const turnStalk = new THREE.Group();
  turnStalk.position.set(-0.46, 0.93, -0.41);
  const stalkRod = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.01, 0.12, 8), pianoBlackMat);
  stalkRod.rotation.z = Math.PI / 2;
  stalkRod.position.set(-0.06, 0, 0);
  turnStalk.add(stalkRod);
  bodyGroup.add(turnStalk);

  const steeringWheel = new THREE.Group();
  steeringWheel.position.set(-0.42, 0.955, -0.32);
  steeringWheel.rotation.x = -0.26;
  bodyGroup.add(steeringWheel);

  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.165, 0.02, 12, 32), leatherMat);
  steeringWheel.add(rim);

  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.062, 0.036, 18), dashMat);
  hub.rotation.x = Math.PI / 2;
  steeringWheel.add(hub);

  const spokeAngles = [Math.PI, 0, -Math.PI / 2];
  spokeAngles.forEach((ang) => {
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.125, 0.018), alumMat);
    spoke.rotation.z = ang + Math.PI / 2;
    spoke.position.set(Math.cos(ang) * 0.095, Math.sin(ang) * 0.095, -0.004);
    steeringWheel.add(spoke);
  });

  // Driver hand grips directly attached to 9 & 3 positions so hands move seamlessly with steering!
  const driverSkinMat = new THREE.MeshStandardMaterial({ color: 0xc89574, roughness: 0.62 });
  const leftGripLocal = new THREE.Mesh(new THREE.SphereGeometry(0.038, 12, 10), driverSkinMat);
  leftGripLocal.scale.set(0.88, 1.05, 0.95);
  leftGripLocal.position.set(-0.165, 0.01, 0.01);
  const rightGripLocal = new THREE.Mesh(new THREE.SphereGeometry(0.038, 12, 10), driverSkinMat);
  rightGripLocal.scale.set(0.88, 1.05, 0.95);
  rightGripLocal.position.set(0.165, 0.01, 0.01);
  steeringWheel.add(leftGripLocal, rightGripLocal);

  // Interior Rearview Mirror hanging from windshield top
  const rvStem = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.1, 8), pianoBlackMat);
  rvStem.position.set(0, 1.56, -0.62);
  const rvHousing = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.068, 0.028), pianoBlackMat);
  rvHousing.position.set(0, 1.5, -0.6);
  const rvGlass = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.056), mirrorGlassMat);
  rvGlass.position.set(0, 1.5, -0.585);
  bodyGroup.add(rvStem, rvHousing, rvGlass);

  // Warm Interior Cabin Dome & Ambient Light so faces, dashboard & seatbelts are clearly visible
  const cabinLight = new THREE.PointLight(0xffdfb0, 2.2, 5.2, 1.5);
  cabinLight.position.set(0, 1.54, 0.12);
  bodyGroup.add(cabinLight);

  const rearDomeGlow = new THREE.Mesh(
    new THREE.BoxGeometry(0.16, 0.018, 0.09),
    new THREE.MeshBasicMaterial({ color: 0xffefc9 }),
  );
  rearDomeGlow.position.set(0, 1.645, 0.25);
  bodyGroup.add(rearDomeGlow);

  // -------------------------------------------------------------------------
  // 3. Four Contoured Leather Seats + Diagonal 3-Point Seatbelts
  // -------------------------------------------------------------------------
  const makeSeat = (sx: number, sz: number) => {
    const seat = new THREE.Group();
    seat.position.set(sx, 0.56, sz);
    const cushion = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.12, 0.52), leatherMat);
    seat.add(cushion);

    const backrest = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.62, 0.11), leatherMat);
    backrest.position.set(0, 0.34, 0.23);
    backrest.rotation.x = 0.16;
    seat.add(backrest);

    // Side bolsters
    [-0.24, 0.24].forEach((bx) => {
      const bolster = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.44, 0.16), leatherMat);
      bolster.position.set(bx, 0.26, 0.18);
      bolster.rotation.x = 0.16;
      seat.add(bolster);
    });

    // Twin chrome headrest rods + padded headrest
    [-0.075, 0.075].forEach((rx) => {
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.12, 8), alumMat);
      rod.position.set(rx, 0.69, 0.28);
      seat.add(rod);
    });
    const headrest = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.16, 0.095), leatherMat);
    headrest.position.set(0, 0.78, 0.29);
    seat.add(headrest);

    bodyGroup.add(seat);
  };

  makeSeat(-0.42, 0.14); // Front-left Driver (David)
  makeSeat(0.42, 0.14); // Front-right Passenger (Maya)
  makeSeat(-0.42, 1.06); // Rear-left Passenger (Sam)
  makeSeat(0.42, 1.06); // Rear-right Passenger (Priya)

  // Diagonal 3-Point Seatbelts strapped across every seat occupant
  const addSeatbelt = (sx: number, sz: number, sideSign: number) => {
    const start = new THREE.Vector3(sx + sideSign * 0.24, 1.06, sz + 0.14);
    const mid = new THREE.Vector3(sx, 0.86, sz - 0.13);
    const end = new THREE.Vector3(sx - sideSign * 0.2, 0.64, sz + 0.04);
    const curve = new THREE.QuadraticBezierCurve3(start, mid, end);
    const belt = new THREE.Mesh(
      new THREE.TubeGeometry(curve, 12, 0.016, 6, false),
      beltMat,
    );
    belt.scale.set(1, 0.55, 1);
    bodyGroup.add(belt);
  };
  addSeatbelt(-0.42, 0.14, -1);
  addSeatbelt(0.42, 0.14, 1);
  addSeatbelt(-0.42, 1.06, -1);
  addSeatbelt(0.42, 1.06, 1);

  // -------------------------------------------------------------------------
  // 4. Four Consistent Realistic Human Occupants (NEVER change between views!)
  // -------------------------------------------------------------------------
  const driver = buildHumanOccupant(
    {
      role: 'driver',
      skinColor: 0xc89574,
      hairColor: 0x2b2019,
      coatColor: 0x203048,
      coatAccent: 'rgba(255,255,255,0.04)',
      hairStyle: 'short',
      scale: 1.02,
      baseHeadYaw: 0,
      baseHeadPitch: -0.02,
      blinkOffset: 0.4,
    },
    true,
  );
  driver.root.position.set(-0.42, 0.61, 0.14);

  const passenger1 = buildHumanOccupant(
    {
      role: 'passenger1',
      skinColor: 0xd4a485,
      hairColor: 0x3b2418,
      coatColor: 0x8f6b47,
      coatAccent: 'rgba(255,240,215,0.08)',
      scarfColor: 0xe6dac7,
      hairStyle: 'shoulder',
      scale: 0.96,
      baseHeadYaw: 0.22,
      baseHeadPitch: -0.02,
      blinkOffset: 1.9,
    },
    false,
  );
  passenger1.root.position.set(0.42, 0.61, 0.14);

  const passenger2 = buildHumanOccupant(
    {
      role: 'passenger2',
      skinColor: 0xb98562,
      hairColor: 0x1d1714,
      coatColor: 0x3c4c38,
      coatAccent: 'rgba(220,235,210,0.06)',
      hairStyle: 'parted',
      scale: 0.98,
      baseHeadYaw: -0.26,
      baseHeadPitch: 0.01,
      blinkOffset: 3.1,
    },
    false,
  );
  passenger2.root.position.set(-0.42, 0.61, 1.06);

  const passenger3 = buildHumanOccupant(
    {
      role: 'passenger3',
      skinColor: 0xc58e6b,
      hairColor: 0x181312,
      coatColor: 0x5c2432,
      coatAccent: 'rgba(255,210,220,0.07)',
      scarfColor: 0xd4b59e,
      hairStyle: 'bun',
      scale: 0.95,
      baseHeadYaw: 0.28,
      baseHeadPitch: -0.01,
      blinkOffset: 4.5,
    },
    false,
  );
  passenger3.root.position.set(0.42, 0.61, 1.06);

  const people = [driver, passenger1, passenger2, passenger3];
  people.forEach((p) => bodyGroup.add(p.root));

  // Keep tex param acknowledged (available for future subtle reflection sprite if desired)
  void tex;

  let canvasTimer = 0;

  const update = (
    dt: number,
    totalTime: number,
    telemetry: RoadTripTelemetry,
    musicOn: boolean,
  ) => {
    // 1. Subtle natural road suspension bounce & wheel spin
    bodyGroup.position.y =
      Math.sin(totalTime * 11.5) * 0.012 + Math.sin(totalTime * 4.2) * 0.006;
    bodyGroup.rotation.z = -telemetry.steeringAngleRad * 0.08;

    const wheelSpin = dt * telemetry.speedMph * 0.34;
    wheels.forEach((w) => {
      w.rotation.x -= wheelSpin;
    });

    // 2. Smooth steering wheel & turn-signal stalk animation
    const targetWheelRot = -telemetry.steeringAngleRad * 2.2;
    steeringWheel.rotation.z += (targetWheelRot - steeringWheel.rotation.z) * Math.min(1, dt * 6);

    const stalkTarget =
      telemetry.blinker === 'left' ? -0.18 : telemetry.blinker === 'right' ? 0.18 : 0;
    turnStalk.rotation.z += (stalkTarget - turnStalk.rotation.z) * Math.min(1, dt * 10);

    // 3. Synchronized turn-signal indicator blinkers (~1.6 Hz authentic American relay)
    const blinkOn = Math.floor(totalTime * 3.1) % 2 === 0;
    leftMirrorSignalMat.color.setHex(
      telemetry.blinker === 'left' && blinkOn ? 0xffa726 : 0x3b2a10,
    );
    rightMirrorSignalMat.color.setHex(
      telemetry.blinker === 'right' && blinkOn ? 0xffa726 : 0x3b2a10,
    );

    // 4. Natural human head turns, mirror checks, breathing, blinking & lip-sync!
    const activeRole = telemetry.activeSpeaker;
    people.forEach((p, idx) => {
      // Gentle breathing bob
      p.torso.position.y = p.baseTorsoY + Math.sin(totalTime * 1.45 + idx * 1.2) * 0.008;

      // Occasional natural eye blink
      const blinkCycle = (totalTime + p.blinkOffset) % 4.3;
      const isBlinking = blinkCycle > 4.14;
      p.leftEyelid.scale.y += ((isBlinking ? 1.0 : 0.05) - p.leftEyelid.scale.y) * Math.min(1, dt * 22);
      p.rightEyelid.scale.y = p.leftEyelid.scale.y;

      // Realistic head orientation
      let targetYaw = p.baseHeadYaw;
      let targetPitch = p.baseHeadPitch;

      if (p.role === 'driver') {
        // Driver checks mirrors occasionally & reacts smoothly to turns
        const mirrorCycle = Math.sin(totalTime * 0.34);
        if (activeRole === 'driver') {
          targetYaw = Math.sin(totalTime * 1.1) * 0.14;
          targetPitch = 0.02;
        } else if (mirrorCycle > 0.86) {
          targetYaw = 0.34; // Check left side mirror (-X)
        } else if (mirrorCycle < -0.88) {
          targetYaw = -0.22; // Glance at center rearview mirror (+X)
          targetPitch = 0.1;
        } else {
          targetYaw = telemetry.steeringAngleRad * 0.9;
        }
      } else if (p.role === 'passenger1') {
        if (activeRole === 'passenger1') {
          targetYaw = 0.48; // Turn gently toward David
          targetPitch = 0.02;
        } else if (activeRole === 'driver') {
          targetYaw = 0.36; // Listen attentively to David
        } else {
          targetYaw = -0.32 + Math.sin(totalTime * 0.38) * 0.16; // Enjoy passing scenery out right window
        }
      } else if (p.role === 'passenger2') {
        if (activeRole === 'passenger2') {
          targetYaw = -0.42; // Look toward Priya / window
        } else if (activeRole === 'passenger3') {
          targetYaw = -0.52; // Look across at Priya
        } else {
          targetYaw = 0.45 + Math.sin(totalTime * 0.31 + 1.1) * 0.16; // Look out left window at fields
        }
      } else {
        if (activeRole === 'passenger3') {
          targetYaw = 0.46; // Turn toward Sam
        } else if (activeRole === 'passenger2') {
          targetYaw = 0.5;
        } else {
          targetYaw = -0.42 + Math.sin(totalTime * 0.29 + 2.4) * 0.16; // Watch open fields out right window
        }
      }

      p.head.rotation.y += (targetYaw - p.head.rotation.y) * Math.min(1, dt * 3.5);
      p.head.rotation.x += (targetPitch - p.head.rotation.x) * Math.min(1, dt * 3.5);

      // Synchronized jaw lip-sync animation while speaking!
      if (activeRole === p.role) {
        const talkOpen =
          0.9 + Math.abs(Math.sin(totalTime * 15.5 + idx)) * 1.45 + Math.sin(totalTime * 7.2) * 0.35;
        p.jaw.scale.y = Math.max(0.7, talkOpen);
        p.jaw.position.y = -0.044 - talkOpen * 0.004;
      } else {
        p.jaw.scale.y += (0.55 - p.jaw.scale.y) * Math.min(1, dt * 14);
        p.jaw.position.y += (-0.042 - p.jaw.position.y) * Math.min(1, dt * 14);
      }
    });

    // 5. Refresh live digital instrument cluster & navigation touchscreen (~12 fps for crisp performance)
    canvasTimer += dt;
    if (canvasTimer >= 0.08) {
      canvasTimer = 0;
      drawInstrumentCluster(clusterCtx, clusterCanvas.width, clusterCanvas.height, telemetry, blinkOn);
      clusterTex.needsUpdate = true;

      drawDashboardNav(navCtx, navCanvas.width, navCanvas.height, telemetry, musicOn);
      navTex.needsUpdate = true;
    }
  };

  // Initial paint so frames are immediately crisp on first load
  const initTelemetry: RoadTripTelemetry = {
    progress: 0,
    speedMph: 26,
    speedKmh: 42,
    rpm: 1650,
    steeringAngleRad: 0,
    blinker: 'none',
    roadName: 'Sioux Falls Airport Access Rd',
    nextInstruction: 'Turn right onto N Minnesota Ave',
    nextDistLabel: '500 ft',
    distanceRemainingMi: 61,
    distanceRemainingKm: 98,
    etaMinutes: 62,
    seatbeltAlert: true,
    cameraMode: 'backseat',
    isInterior: true,
    activeSpeaker: null,
  };
  drawInstrumentCluster(clusterCtx, clusterCanvas.width, clusterCanvas.height, initTelemetry, true);
  drawDashboardNav(navCtx, navCanvas.width, navCanvas.height, initTelemetry, true);

  return {
    group,
    bodyGroup,
    wheels,
    steeringWheel,
    turnStalk,
    leftMirrorSignalMat,
    rightMirrorSignalMat,
    headlightLeftMat,
    headlightRightMat,
    taillightLeftMat,
    taillightRightMat,
    cabinLight,
    people,
    leftGripLocal,
    rightGripLocal,
    clusterCanvas,
    clusterCtx,
    clusterTex,
    navCanvas,
    navCtx,
    navTex,
    update,
  };
}
