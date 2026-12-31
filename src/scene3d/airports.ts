import * as THREE from 'three';
import {
  AirlinerRig,
  buildAirliner,
  buildAirportBus,
  buildBaggageTrain,
  buildBoudhanathStupa,
  buildBroadleafTree,
  buildCar,
  buildCargoHangar,
  buildCateringTruck,
  buildClouds,
  buildCommercialBuilding,
  buildDatePalm,
  buildDubaiMall,
  buildFuelFarm,
  buildFuelTanker,
  buildGrassCluster,
  buildHimalayas,
  buildHouse,
  buildHuman,
  buildRadome,
  buildRoadSedan,
  buildSnowPine,
  buildWillisTower,
  buildWindsock,
} from './models';
import { buildRealisticCarCabin, RealisticCarRig } from './carInterior';
import { buildWaterPlane, WaterRig } from './shaders';
import { buildTiaDepartureSequence, TiaDepartureRig } from './tiaDeparture';
import {
  buildTransitPavilion,
  buildVermillionArrivalStory,
  TransitPavilionRig,
  VermillionArrivalRig,
} from './transitStory';
import { TextureBundle3D } from './textures';

export interface WalkerAgent {
  obj: THREE.Group;
  x0: number;
  x1: number;
  z: number;
  speed: number;
  phase: number;
}

export interface VehicleAgent {
  obj: THREE.Group;
  x0: number;
  x1: number;
  z: number;
  speed: number;
  phase: number;
}

export interface AirportWorld {
  group: THREE.Group;
  heroPlane: AirlinerRig;
  radarArm: THREE.Object3D;
  buses: VehicleAgent[];
  baggageTrains: VehicleAgent[];
  roadCars: VehicleAgent[];
  windsock: THREE.Mesh;
  walkers: WalkerAgent[];
  staff: THREE.Group[];
  clouds: THREE.Group;
  water?: WaterRig;
  skytrain?: THREE.Group;
  trafficStreaks?: THREE.Mesh[];
  warningLights?: THREE.Mesh[];
  snow?: THREE.Points;
  aurora?: THREE.Mesh;
  tiaDeparture?: TiaDepartureRig;
  transitPavilion?: TransitPavilionRig;
  pashupatinathMarker?: THREE.Group;
  everestMarker?: THREE.Group;
}

export interface WorldBundle {
  ktm: AirportWorld;
  dubai: AirportWorld;
  chicago: AirportWorld;
  siouxFalls: AirportWorld;
  drive: {
    group: THREE.Group;
    car: THREE.Group;
    carRig: RealisticCarRig;
    opposingCars: Array<{ obj: THREE.Group; speed: number; z0: number }>;
    roadTex: THREE.CanvasTexture;
    roadRoughTex: THREE.CanvasTexture;
    sceneryScroll: THREE.Group;
    snow: THREE.Points;
  };
  door: {
    group: THREE.Group;
    doorPivot: THREE.Group;
    knocker: THREE.Mesh;
    portalLight: THREE.PointLight;
    goldenRays: THREE.Mesh;
    snow: THREE.Points;
    arrivalStory: VermillionArrivalRig;
  };
  celebration: {
    group: THREE.Group;
    titleMesh: THREE.Mesh;
    snow: THREE.Points;
    magicParticles: THREE.Points;
    stringLights: THREE.Mesh[];
  };
}

function createPoints(
  count: number,
  sx: number,
  sy: number,
  sz: number,
  size: number,
  color: number,
  map: THREE.Texture,
  additive = false,
): THREE.Points {
  const pos = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    pos[i * 3] = (Math.random() - 0.5) * sx;
    pos[i * 3 + 1] = Math.random() * sy;
    pos[i * 3 + 2] = (Math.random() - 0.5) * sz;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({
    color,
    size,
    map,
    transparent: true,
    opacity: additive ? 0.9 : 0.84,
    depthWrite: false,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
  });
  return new THREE.Points(geo, mat);
}

function addJetBridge(group: THREE.Group, x: number, zStart: number, zEnd: number): void {
  const len = Math.abs(zEnd - zStart);
  const midZ = (zStart + zEnd) / 2;
  const mat = new THREE.MeshStandardMaterial({ color: 0xcbd3de, metalness: 0.48, roughness: 0.4 });
  const glass = new THREE.MeshStandardMaterial({
    color: 0xffe4aa,
    emissive: 0xffb858,
    emissiveIntensity: 0.28,
    roughness: 0.16,
  });
  const body = new THREE.Mesh(new THREE.BoxGeometry(2.15, 2.38, len), mat);
  body.position.set(x, 3.25, midZ);
  body.castShadow = true;
  const strip = new THREE.Mesh(new THREE.BoxGeometry(2.22, 0.88, len * 0.85), glass);
  strip.position.set(x, 3.38, midZ);
  const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 3.1, 10), mat);
  leg.position.set(x, 1.55, zEnd - 1.5);
  const cab = new THREE.Mesh(new THREE.BoxGeometry(2.45, 2.55, 1.6), mat);
  cab.position.set(x, 3.25, zEnd + 0.6);
  group.add(body, strip, leg, cab);
}

function addTerminalMullions(group: THREE.Group, width: number, height: number, zFront: number, yCenter: number, count: number): void {
  const mat = new THREE.MeshStandardMaterial({ color: 0x1c232f, metalness: 0.78, roughness: 0.3 });
  const geo = new THREE.BoxGeometry(0.28, height, 0.38);
  for (let i = 0; i <= count; i++) {
    const x = THREE.MathUtils.lerp(-width / 2, width / 2, i / count);
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, yCenter, zFront);
    group.add(m);
  }
}

function addFasciaSign(
  group: THREE.Group,
  map: THREE.CanvasTexture,
  w: number,
  h: number,
  x: number,
  y: number,
  z: number,
): THREE.Group {
  const g = new THREE.Group();
  const housing = new THREE.Mesh(
    new THREE.BoxGeometry(w + 0.7, h + 0.5, 0.55),
    new THREE.MeshStandardMaterial({ color: 0x1e2430, metalness: 0.72, roughness: 0.34 }),
  );
  housing.castShadow = true;
  const face = new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    new THREE.MeshStandardMaterial({
      map,
      roughness: 0.42,
      metalness: 0.14,
      emissive: 0xffffff,
      emissiveMap: map,
      emissiveIntensity: 0.16,
    }),
  );
  face.position.z = 0.29;
  const postMat = new THREE.MeshStandardMaterial({ color: 0x2a313e, metalness: 0.78, roughness: 0.38 });
  const pL = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.4, 0.28), postMat);
  pL.position.set(-w * 0.34, -h * 0.5 - 0.55, -0.05);
  const pR = pL.clone();
  pR.position.x = w * 0.34;
  g.add(housing, face, pL, pR);
  g.position.set(x, y, z);
  group.add(g);
  return g;
}

function addCommonAirfield(
  group: THREE.Group,
  tex: TextureBundle3D,
  isSnowy: boolean,
  isDesert = false,
): void {
  const groundMat = isSnowy
    ? new THREE.MeshStandardMaterial({
        color: 0xdce6f4,
        map: tex.snowGround,
        bumpMap: tex.snowBump,
        bumpScale: 0.08,
        roughness: 0.8,
      })
    : isDesert
      ? new THREE.MeshStandardMaterial({
          map: tex.desertGround,
          roughness: 0.9,
        })
      : new THREE.MeshStandardMaterial({
          map: tex.grassGround,
          bumpMap: tex.grassBump,
          bumpScale: 0.14,
          roughness: 0.9,
        });

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(1600, 1600), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  group.add(ground);

  // Wet-reflective PBR concrete apron (widened for generous vehicle & aircraft separation)
  const apron = new THREE.Mesh(
    new THREE.PlaneGeometry(216, 76),
    new THREE.MeshStandardMaterial({
      map: tex.apron,
      roughnessMap: tex.apronRough,
      bumpMap: tex.apronBump,
      bumpScale: 0.06,
      roughness: 0.9,
      metalness: 0.08,
    }),
  );
  apron.rotation.x = -Math.PI / 2;
  apron.position.set(0, 0.03, -10);
  apron.receiveShadow = true;
  group.add(apron);

  // Painted parking stand markings (Stand 2)
  const standMark = new THREE.Mesh(
    new THREE.PlaneGeometry(24, 24),
    new THREE.MeshBasicMaterial({ map: tex.standMarking, transparent: true, depthWrite: false, opacity: 0.86 }),
  );
  standMark.rotation.x = -Math.PI / 2;
  standMark.position.set(0, 0.045, -4);
  group.add(standMark);

  // Parallel Taxiway Alpha (yellow centerline)
  const taxi = new THREE.Mesh(
    new THREE.PlaneGeometry(580, 14),
    new THREE.MeshStandardMaterial({ map: tex.taxiway, roughness: 0.82 }),
  );
  taxi.rotation.x = -Math.PI / 2;
  taxi.position.set(0, 0.04, 24);
  taxi.receiveShadow = true;
  group.add(taxi);

  // Connecting taxiway links
  [-140, -36, 48, 168].forEach((tx) => {
    const link = new THREE.Mesh(
      new THREE.PlaneGeometry(14, 34),
      new THREE.MeshStandardMaterial({ map: tex.taxiway, roughness: 0.82 }),
    );
    link.rotation.x = -Math.PI / 2;
    link.rotation.z = Math.PI / 2;
    link.position.set(tx, 0.042, 41);
    group.add(link);
  });

  // Main Active Runway with wet puddle specular roughness & micro-bump relief
  const runway = new THREE.Mesh(
    new THREE.PlaneGeometry(760, 28),
    new THREE.MeshStandardMaterial({
      map: tex.runway,
      roughnessMap: tex.runwayRough,
      bumpMap: tex.runwayBump,
      bumpScale: 0.05,
      roughness: 0.92,
      metalness: 0.14,
    }),
  );
  runway.rotation.x = -Math.PI / 2;
  runway.position.set(80, 0.06, 58);
  runway.receiveShadow = true;
  group.add(runway);

  // Glowing Runway Edge Lights + Approach Lead-in Lights + Sprite Halos
  const ledGeo = new THREE.SphereGeometry(0.32, 8, 8);
  const edgeMat = new THREE.MeshBasicMaterial({ color: 0xfff0b4 });
  const appMat = new THREE.MeshBasicMaterial({ color: 0xffa43c });
  for (let x = -280; x <= 440; x += 22) {
    [-14.5, 14.5].forEach((dz) => {
      const isApp = x < -150 || x > 310;
      const m = new THREE.Mesh(ledGeo, isApp ? appMat : edgeMat);
      m.position.set(x, 0.3, 58 + dz);
      group.add(m);
    });
  }

  // Secondary parallel runway far out
  const rw2 = new THREE.Mesh(
    new THREE.PlaneGeometry(700, 22),
    new THREE.MeshStandardMaterial({
      map: tex.runway,
      roughnessMap: tex.runwayRough,
      roughness: 0.9,
      metalness: 0.12,
    }),
  );
  rw2.rotation.x = -Math.PI / 2;
  rw2.position.set(60, 0.05, 122);
  group.add(rw2);

  // Apron floodlight towers with warm optical halos & real local fill light
  [-68, -24, 24, 68].forEach((fx) => {
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.36, 19, 10),
      new THREE.MeshStandardMaterial({ color: 0x4b5463, metalness: 0.72, roughness: 0.34 }),
    );
    pole.position.set(fx, 9.5, -24);
    const bar = new THREE.Mesh(
      new THREE.BoxGeometry(3.2, 0.55, 0.8),
      new THREE.MeshBasicMaterial({ color: 0xfff2cf }),
    );
    bar.position.set(fx, 19.0, -23.6);
    const halo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: tex.glowSprite,
        color: 0xffe2a8,
        transparent: true,
        opacity: 0.30,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    halo.scale.set(5.2, 5.2, 1);
    halo.position.set(fx, 19.1, -23.5);
    group.add(pole, bar, halo);
  });

  // Warm apron area illumination
  const apronGlow = new THREE.PointLight(0xffcf88, 2.4, 85, 1.5);
  apronGlow.position.set(0, 14, -14);
  group.add(apronGlow);
}

function addControlTower(
  group: THREE.Group,
  x: number,
  z: number,
  height: number,
  color: number,
  cabGlow: number,
  glowSprite: THREE.Texture,
): THREE.Group {
  const shaft = new THREE.Mesh(
    new THREE.CylinderGeometry(2.2, 3.2, height, 18),
    new THREE.MeshStandardMaterial({ color, roughness: 0.58, metalness: 0.18 }),
  );
  shaft.position.set(x, height / 2, z);
  shaft.castShadow = true;
  group.add(shaft);

  const cab = new THREE.Mesh(
    new THREE.CylinderGeometry(4.4, 3.0, 4.2, 18),
    new THREE.MeshStandardMaterial({
      color: cabGlow,
      emissive: cabGlow,
      emissiveIntensity: 0.36,
      roughness: 0.14,
      metalness: 0.3,
    }),
  );
  cab.position.set(x, height + 1.9, z);
  group.add(cab);

  const cap = new THREE.Mesh(
    new THREE.CylinderGeometry(5.1, 4.6, 0.85, 18),
    new THREE.MeshStandardMaterial({ color: 0x242a35, roughness: 0.62 }),
  );
  cap.position.set(x, height + 4.3, z);
  group.add(cap);

  const radarArm = new THREE.Group();
  radarArm.position.set(x, height + 5.4, z);
  const dish = new THREE.Mesh(
    new THREE.BoxGeometry(4.2, 0.5, 0.44),
    new THREE.MeshStandardMaterial({ color: 0xe8eff7, metalness: 0.7, roughness: 0.24 }),
  );
  const beacon = new THREE.Mesh(
    new THREE.SphereGeometry(0.42, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xff3b2f }),
  );
  beacon.position.y = 0.8;
  const bHalo = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowSprite,
      color: 0xff3b2f,
      transparent: true,
      opacity: 0.36,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  bHalo.scale.set(2.2, 2.2, 1);
  bHalo.position.y = 0.8;
  radarArm.add(dish, beacon, bHalo);
  group.add(radarArm);
  return radarArm;
}

function populateGroundOps(
  group: THREE.Group,
  busAccent: number,
  passengerCount: number,
  tex: TextureBundle3D,
): {
  buses: VehicleAgent[];
  baggageTrains: VehicleAgent[];
  walkers: WalkerAgent[];
  staff: THREE.Group[];
} {
  const buses: VehicleAgent[] = [];
  // Two wide, well-separated bus lanes behind Stand 2 nose (no clumping or wing clipping)
  for (let i = 0; i < 2; i++) {
    const bus = buildAirportBus(busAccent, tex.glowSprite);
    const z = i === 0 ? -21.0 : -26.0;
    bus.position.set(i === 0 ? -58 : 42, 0, z);
    bus.rotation.y = Math.PI / 2;
    group.add(bus);
    buses.push({
      obj: bus,
      x0: -88,
      x1: 88,
      z,
      speed: 4.8 + i * 1.1,
      phase: i * 0.48,
    });
  }

  const baggageTrains: VehicleAgent[] = [];
  // Split left/right baggage tug lanes so trains never cut across the parked hero fuselage
  for (let i = 0; i < 2; i++) {
    const tr = buildBaggageTrain();
    const z = -15.8;
    const x0 = i === 0 ? -78 : 22;
    const x1 = i === 0 ? -22 : 78;
    tr.position.set(i === 0 ? -52 : 52, 0, z);
    tr.rotation.y = i % 2 === 0 ? Math.PI / 2 : -Math.PI / 2;
    group.add(tr);
    baggageTrains.push({
      obj: tr,
      x0,
      x1,
      z,
      speed: 3.6 + i * 0.7,
      phase: i * 0.42,
    });
  }

  // Spaced servicing vehicles parked neatly beside outer wingtip pads (clear of Stand 2 markings)
  const tanker = buildFuelTanker();
  tanker.position.set(19.5, 0, -4.5);
  tanker.rotation.y = -0.16;
  group.add(tanker);

  const catering = buildCateringTruck(busAccent);
  catering.position.set(-18.5, 0, -10.5);
  catering.rotation.y = Math.PI * 0.5;
  group.add(catering);

  const walkers: WalkerAgent[] = [];
  for (let i = 0; i < passengerCount; i++) {
    const p = buildHuman('passenger', i);
    // Keep walkers cleanly on the terminal sidewalk strip behind vehicle lanes
    const z = -29.2 - (i % 2) * 1.8;
    const x0 = -56;
    const x1 = 56;
    p.position.set(THREE.MathUtils.lerp(x0, x1, Math.random()), 0, z);
    p.rotation.y = i % 2 === 0 ? Math.PI / 2 : -Math.PI / 2;
    group.add(p);
    walkers.push({
      obj: p,
      x0,
      x1,
      z,
      speed: (1.35 + Math.random() * 0.8) * (i % 2 === 0 ? 1 : -1),
      phase: Math.random() * 10,
    });
  }

  const staff: THREE.Group[] = [];
  [
    [-11.5, 8.2],
    [12.0, 6.8],
    [-26.5, -3.5],
  ].forEach(([sx, sz], i) => {
    const s = buildHuman('staff', i + 2);
    s.position.set(sx, 0, sz);
    s.rotation.y = Math.PI * 0.15;
    group.add(s);
    staff.push(s);
  });

  return { buses, baggageTrains, walkers, staff };
}

function addOpenWorldSurroundings(
  group: THREE.Group,
  tex: TextureBundle3D,
  biome: 'valley' | 'desert' | 'winter',
): { roadCars: VehicleAgent[]; windsock: THREE.Mesh } {
  // Cargo hangars flanking apron ends (PUBG Mobile industrial airfield silhouette)
  const hLeft = buildCargoHangar(tex, 1.0);
  hLeft.position.set(-108, 0, -28);
  hLeft.rotation.y = Math.PI * 0.06;
  const hRight = buildCargoHangar(tex, 1.08);
  hRight.position.set(108, 0, -26);
  hRight.rotation.y = -Math.PI * 0.04;
  group.add(hLeft, hRight);

  // Fuel tank farm & weather radome on outer airfield edge
  const fuel = buildFuelFarm();
  fuel.position.set(112, 0, 12);
  const radome = buildRadome();
  radome.position.set(-116, 0, 12);
  group.add(fuel, radome);

  // Animated aviation windsock beside Runway 02/28
  const ws = buildWindsock(tex);
  ws.group.position.set(-64, 0, 42);
  group.add(ws.group);

  // Airport perimeter access road behind terminal with moving cars
  const roadMat = new THREE.MeshStandardMaterial({
    color: 0x2a2f38,
    roughness: 0.78,
  });
  const accessRoad = new THREE.Mesh(new THREE.PlaneGeometry(520, 10), roadMat);
  accessRoad.rotation.x = -Math.PI / 2;
  accessRoad.position.set(0, 0.035, -60);
  accessRoad.receiveShadow = true;
  group.add(accessRoad);

  const lineMat = new THREE.MeshBasicMaterial({ color: 0xeab846 });
  for (let x = -230; x <= 230; x += 18) {
    const dash = new THREE.Mesh(new THREE.PlaneGeometry(8, 0.25), lineMat);
    dash.rotation.x = -Math.PI / 2;
    dash.position.set(x, 0.042, -60);
    group.add(dash);
  }

  const carColors = [0xc83e32, 0x2f63a8, 0xe8edf4, 0x3b4859, 0xd99b26, 0x2d6b47];
  const roadCars: VehicleAgent[] = [];
  for (let i = 0; i < 6; i++) {
    const c = buildRoadSedan(carColors[i % carColors.length]);
    const dir = i % 2 === 0 ? 1 : -1;
    const z = dir > 0 ? -57.8 : -62.2;
    c.position.set(-160 + i * 64, 0, z);
    c.rotation.y = dir > 0 ? Math.PI / 2 : -Math.PI / 2;
    group.add(c);
    roadCars.push({
      obj: c,
      x0: -230,
      x1: 230,
      z,
      speed: (14 + (i % 3) * 4.5) * dir,
      phase: i * 0.18,
    });
  }

  // Airport perimeter security fence posts framing foreground & sides
  const fenceMat = new THREE.MeshStandardMaterial({ color: 0x626c7a, metalness: 0.7, roughness: 0.4 });
  for (let x = -180; x <= 180; x += 24) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.8, 6), fenceMat);
    p.position.set(x, 1.4, 152);
    group.add(p);
  }

  // Biome-authentic branching trees framing South/East/West open world (never flat void on 360° orbit!)
  for (let i = 0; i < 28; i++) {
    const side = i % 2 === 0 ? 1 : -1;
    const x = side * (125 + Math.random() * 140);
    const z = -60 + Math.random() * 200;
    const tree =
      biome === 'desert'
        ? buildDatePalm(1.1 + Math.random() * 0.6, tex)
        : biome === 'winter'
          ? buildSnowPine(1.25 + Math.random() * 0.85, tex)
          : buildBroadleafTree(1.2 + Math.random() * 0.85, tex);
    tree.position.set(x, 0, z);
    group.add(tree);
  }

  // Natural grass & roadside scrub tufts along airfield shoulders and perimeter road
  const tuftCount = biome === 'valley' ? 42 : biome === 'desert' ? 18 : 16;
  for (let i = 0; i < tuftCount; i++) {
    const onShoulder = i % 2 === 0;
    const tx = -180 + Math.random() * 360;
    const tz = onShoulder
      ? (Math.random() > 0.5 ? 74 : 41) + (Math.random() - 0.5) * 4.5
      : (Math.random() > 0.5 ? -53.2 : -66.5) + (Math.random() - 0.5) * 2.2;
    const tuft = buildGrassCluster(tex, biome === 'winter' ? 0.55 + Math.random() * 0.25 : 0.72 + Math.random() * 0.48);
    tuft.position.set(tx, 0, tz);
    tuft.rotation.y = Math.random() * Math.PI * 2;
    group.add(tuft);
  }

  // Distant low horizon terrain ridges framing South/East/West compass directions
  const hillColor = biome === 'desert' ? 0x8f7450 : biome === 'winter' ? 0x99abc2 : 0x3b5832;
  const hillMat = new THREE.MeshStandardMaterial({ color: hillColor, roughness: 0.94 });
  [
    { x: 0, z: 295, rx: 460, ry: 28, rz: 95 },
    { x: -340, z: 20, rx: 110, ry: 36, rz: 420 },
    { x: 380, z: 10, rx: 115, ry: 34, rz: 420 },
  ].forEach((h) => {
    const geo = new THREE.SphereGeometry(1, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.5);
    const m = new THREE.Mesh(geo, hillMat);
    m.scale.set(h.rx, h.ry, h.rz);
    m.position.set(h.x, -2, h.z);
    group.add(m);
  });

  return { roadCars, windsock: ws.sock };
}

export function buildAllWorlds(tex: TextureBundle3D): WorldBundle {
  // =========================================================================
  // 1. TRIBHUVAN INTERNATIONAL AIRPORT — KATHMANDU, NEPAL
  // =========================================================================
  const ktm: AirportWorld = (() => {
    const group = new THREE.Group();
    addCommonAirfield(group, tex, false, false);

    // Iconic Nepali red-brick terminal with relief bump, window mullions & pagoda eaves
    const brickMat = new THREE.MeshStandardMaterial({
      map: tex.nepaliBrick,
      bumpMap: tex.nepaliBrickBump,
      bumpScale: 0.08,
      roughness: 0.78,
    });
    const term = new THREE.Mesh(new THREE.BoxGeometry(96, 11.8, 20), brickMat);
    term.position.set(0, 5.9, -42);
    term.castShadow = true;
    term.receiveShadow = true;
    group.add(term);

    const glass = new THREE.Mesh(
      new THREE.BoxGeometry(82, 5.8, 20.3),
      new THREE.MeshStandardMaterial({
        color: 0xffe4aa,
        emissive: 0xffb858,
        emissiveIntensity: 0.38,
        roughness: 0.12,
      }),
    );
    glass.position.set(0, 4.5, -42);
    group.add(glass);
    addTerminalMullions(group, 80, 5.9, -31.8, 4.5, 16);

    const eaveMat = new THREE.MeshStandardMaterial({ color: 0x261d18, roughness: 0.7 });
    const e1 = new THREE.Mesh(new THREE.BoxGeometry(102, 1.3, 24), eaveMat);
    e1.position.set(0, 12.1, -42);
    const upper = new THREE.Mesh(new THREE.BoxGeometry(58, 4.2, 13.5), brickMat);
    upper.position.set(0, 14.6, -42);
    const e2 = new THREE.Mesh(new THREE.BoxGeometry(64, 1.1, 16.5), eaveMat);
    e2.position.set(0, 16.9, -42);
    group.add(e1, upper, e2);

    addFasciaSign(group, tex.signKtm, 24, 4.0, 0, 14.85, -35.0);

    [-28, 0, 30].forEach((bx) => addJetBridge(group, bx, -32, -21));

    // Flanking valley hotel & duty-free placed cleanly outside the central TIA departure boulevard
    const ktmHotel = buildCommercialBuilding(tex, 'hotel', tex.shopSigns.hotelHimalaya, 0x463a30, 5);
    ktmHotel.position.set(-62, 0, -88);
    const ktmShop = buildCommercialBuilding(tex, 'shop', tex.shopSigns.ktmDutyFree, 0x2b3950, 2);
    ktmShop.position.set(62, 0, -88);
    group.add(ktmHotel, ktmShop);

    // Complete TIA Departure Sequence (Welcome gate, parking, taxi, crowd, check flow, concourse, transfer shuttle)
    const tiaDeparture = buildTiaDepartureSequence(tex);
    group.add(tiaDeparture.root);

    // Iconic Boudhanath Stupa landmark overlooking the eastern Kathmandu Valley
    const stupa = buildBoudhanathStupa(tex);
    stupa.position.set(126, 0, -148);
    group.add(stupa);

    // Lush Kathmandu Valley branching broadleaf tree line framing terminal & outer boulevard
    for (let i = 0; i < 36; i++) {
      const tx = -145 + i * 8.4 + (Math.random() - 0.5) * 3;
      const inClearZone =
        (tx > -78 && tx < -46) || (tx > -36 && tx < 36) || (tx > 46 && tx < 78);
      if (inClearZone) continue;
      const tree = buildBroadleafTree(1.25 + Math.random() * 0.9, tex);
      tree.position.set(tx, 0, -72 - Math.random() * 24);
      group.add(tree);
    }

    // Towering high-detail snow-capped Himalayas across northern backdrop
    const peaks = buildHimalayas(680, 230, 108);
    peaks.position.set(0, -2, -235);
    group.add(peaks);

    // Recognizable Pashupatinath Temple & Bagmati Riverbank Landmark (visible on climbout northeast of runway!)
    const pashupatinathMarker = new THREE.Group();
    pashupatinathMarker.name = 'pashupatinath-landmark';
    const riverStrip = new THREE.Mesh(
      new THREE.PlaneGeometry(14, 72),
      new THREE.MeshStandardMaterial({
        color: 0x3b82b6,
        emissive: 0x164e63,
        emissiveIntensity: 0.3,
        roughness: 0.18,
        metalness: 0.45,
      }),
    );
    riverStrip.rotation.x = -Math.PI / 2;
    riverStrip.position.set(0, 0.14, 0);
    const ghatSteps = new THREE.Mesh(
      new THREE.BoxGeometry(26, 0.9, 28),
      new THREE.MeshStandardMaterial({ color: 0x9b8c7c, roughness: 0.88 }),
    );
    ghatSteps.position.set(-10, 0.45, -2);
    const templeBase = new THREE.Mesh(
      new THREE.BoxGeometry(11, 4.8, 11),
      brickMat,
    );
    templeBase.position.set(-10, 3.2, -2);
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xf4c542,
      emissive: 0xb45309,
      emissiveIntensity: 0.38,
      metalness: 0.88,
      roughness: 0.22,
    });
    const roof1 = new THREE.Mesh(new THREE.ConeGeometry(9.2, 3.2, 4), goldMat);
    roof1.rotation.y = Math.PI / 4;
    roof1.position.set(-10, 7.0, -2);
    const roof2 = new THREE.Mesh(new THREE.ConeGeometry(6.4, 2.8, 4), goldMat);
    roof2.rotation.y = Math.PI / 4;
    roof2.position.set(-10, 9.7, -2);
    const gajur = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.55, 2.6, 10), goldMat);
    gajur.position.set(-10, 12.1, -2);
    const pRing = new THREE.Mesh(
      new THREE.RingGeometry(15.5, 17.8, 40),
      new THREE.MeshBasicMaterial({
        color: 0xfcd34d,
        transparent: true,
        opacity: 0.0,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    pRing.name = 'highlightRing';
    pRing.rotation.x = -Math.PI / 2;
    pRing.position.set(-8, 1.2, -2);
    const pCanvas = document.createElement('canvas');
    pCanvas.width = 512;
    pCanvas.height = 112;
    const pCtx = pCanvas.getContext('2d')!;
    pCtx.fillStyle = 'rgba(7,12,24,0.88)';
    pCtx.fillRect(0, 0, 512, 112);
    pCtx.strokeStyle = '#fcd34d';
    pCtx.lineWidth = 6;
    pCtx.strokeRect(4, 4, 504, 104);
    pCtx.fillStyle = '#fde68a';
    pCtx.textAlign = 'center';
    pCtx.textBaseline = 'middle';
    pCtx.font = '700 32px "Plus Jakarta Sans", system-ui, sans-serif';
    pCtx.fillText('PASHUPATINATH TEMPLE', 256, 44);
    pCtx.fillStyle = '#e2e8f0';
    pCtx.font = '600 20px "JetBrains Mono", monospace';
    pCtx.fillText('BAGMATI RIVER · KATHMANDU', 256, 80);
    const pTex = new THREE.CanvasTexture(pCanvas);
    pTex.colorSpace = THREE.SRGBColorSpace;
    const pLabel = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: pTex, transparent: true, opacity: 0.0, depthWrite: false }),
    );
    pLabel.name = 'highlightLabel';
    pLabel.position.set(-8, 26, -2);
    pLabel.scale.set(38, 8.3, 1);
    pashupatinathMarker.add(riverStrip, ghatSteps, templeBase, roof1, roof2, gajur, pRing, pLabel);
    pashupatinathMarker.position.set(175, 0, -56);
    group.add(pashupatinathMarker);

    // Mount Everest (8,849 m) Summit Horizon Highlight Marker
    const everestMarker = new THREE.Group();
    everestMarker.name = 'everest-landmark';
    const eRing = new THREE.Mesh(
      new THREE.RingGeometry(18, 22, 48),
      new THREE.MeshBasicMaterial({
        color: 0x7dd3fc,
        transparent: true,
        opacity: 0.0,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    eRing.name = 'highlightRing';
    eRing.position.set(0, 0, 0);
    const eCanvas = document.createElement('canvas');
    eCanvas.width = 512;
    eCanvas.height = 112;
    const eCtx = eCanvas.getContext('2d')!;
    eCtx.fillStyle = 'rgba(7,12,24,0.88)';
    eCtx.fillRect(0, 0, 512, 112);
    eCtx.strokeStyle = '#7dd3fc';
    eCtx.lineWidth = 6;
    eCtx.strokeRect(4, 4, 504, 104);
    eCtx.fillStyle = '#bae6fd';
    eCtx.textAlign = 'center';
    eCtx.textBaseline = 'middle';
    eCtx.font = '700 34px "Plus Jakarta Sans", system-ui, sans-serif';
    eCtx.fillText('MOUNT EVEREST', 256, 44);
    eCtx.fillStyle = '#fde68a';
    eCtx.font = '600 20px "JetBrains Mono", monospace';
    eCtx.fillText('29,032 FT · 8,849 M · HIMALAYAS', 256, 80);
    const eTex = new THREE.CanvasTexture(eCanvas);
    eTex.colorSpace = THREE.SRGBColorSpace;
    const eLabel = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: eTex, transparent: true, opacity: 0.0, depthWrite: false }),
    );
    eLabel.name = 'highlightLabel';
    eLabel.position.set(0, 30, 0);
    eLabel.scale.set(58, 12.6, 1);
    everestMarker.add(eRing, eLabel);
    everestMarker.position.set(92, 106, -230);
    group.add(everestMarker);

    const radarArm = addControlTower(group, -62, -44, 29, 0xd9d2c7, 0xffd580, tex.glowSprite);

    // Hero airliner — EK 2154 / Operated by flydubai FZ 574 (Boeing 737-800)
    const heroPlane = buildAirliner('fz', tex);
    heroPlane.group.position.set(0, 0, -5);
    group.add(heroPlane.group);

    const parkedA = buildAirliner('ek', tex);
    parkedA.group.position.set(46, 0, -9);
    parkedA.group.rotation.y = Math.PI;
    group.add(parkedA.group);
    const parkedB = buildAirliner('ua', tex);
    parkedB.group.position.set(-46, 0, -8);
    parkedB.group.rotation.y = Math.PI;
    group.add(parkedB.group);

    const clouds = buildClouds(tex, 54, 540, 320, 34, 78, 0xfff8eb, 0xb8cbe0, 0.56);
    group.add(clouds);

    const ops = populateGroundOps(group, 0xd98a2b, 20, tex);
    const env = addOpenWorldSurroundings(group, tex, 'valley');
    return {
      group,
      heroPlane,
      radarArm,
      ...ops,
      ...env,
      clouds,
      tiaDeparture,
      pashupatinathMarker,
      everestMarker,
    };
  })();

  // =========================================================================
  // 2. DUBAI INTERNATIONAL AIRPORT — DUBAI, UAE
  // =========================================================================
  const dubai: AirportWorld = (() => {
    const group = new THREE.Group();
    addCommonAirfield(group, tex, false, true);

    // Animated Fresnel reflective Dubai Creek / Gulf water ribbon behind promenade
    const water = buildWaterPlane(980, 44, 0x061529, 0x355c92, 0xffce84);
    water.mesh.position.set(0, 0.08, -124);
    group.add(water.mesh);

    // Curved vaulted glass-and-steel Terminal 3 concourse with structural ribs
    const concourse = new THREE.Mesh(
      new THREE.CylinderGeometry(18, 18, 132, 32, 1, true, 0, Math.PI),
      new THREE.MeshPhysicalMaterial({
        color: 0x7cb0e0,
        metalness: 0.78,
        roughness: 0.12,
        transparent: true,
        opacity: 0.66,
        clearcoat: 1,
        side: THREE.DoubleSide,
      }),
    );
    concourse.rotation.z = Math.PI / 2;
    concourse.rotation.y = Math.PI / 2;
    concourse.scale.set(1, 0.52, 1);
    concourse.position.set(0, 0.2, -44);
    group.add(concourse);

    const ribMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e4, metalness: 0.85, roughness: 0.22 });
    for (let x = -60; x <= 60; x += 15) {
      const rib = new THREE.Mesh(new THREE.TorusGeometry(18, 0.32, 8, 28, Math.PI), ribMat);
      rib.position.set(x, 0.2, -44);
      rib.rotation.y = Math.PI / 2;
      rib.scale.set(1, 0.52, 1);
      group.add(rib);
    }

    const warmCore = new THREE.Mesh(
      new THREE.BoxGeometry(122, 6.4, 14),
      new THREE.MeshStandardMaterial({
        color: 0xffe0a6,
        emissive: 0xffb34d,
        emissiveIntensity: 0.38,
      }),
    );
    warmCore.position.set(0, 3.2, -44);
    group.add(warmCore);

    addFasciaSign(group, tex.signDubai, 26, 4.4, 0, 11.4, -34.2);

    [-36, 0, 36].forEach((bx) => addJetBridge(group, bx, -34, -22));

    // Waterfront Dubai hotel, dining bistro & terminal lounge along the airport promenade
    const dxbHotel = buildCommercialBuilding(tex, 'hotel', tex.shopSigns.alMarwah, 0x1e2c42, 6);
    dxbHotel.position.set(-46, 0, -78);
    const dxbCafe = buildCommercialBuilding(tex, 'restaurant', tex.shopSigns.creekCafe, 0x332c24, 2);
    dxbCafe.position.set(2, 0, -76);
    const dxbLounge = buildCommercialBuilding(tex, 'shop', tex.shopSigns.dxbLounge, 0x3c2224, 2);
    dxbLounge.position.set(44, 0, -76);
    group.add(dxbHotel, dxbCafe, dxbLounge);

    // Iconic Burj Khalifa & shimmering Downtown Dubai skyline with aviation warning beacons
    const warningLights: THREE.Mesh[] = [];
    const burj = new THREE.Group();
    const burjMat = new THREE.MeshPhysicalMaterial({
      color: 0xc2daf2,
      map: tex.dubaiGlass,
      roughnessMap: tex.dubaiGlassRough,
      metalness: 0.9,
      roughness: 0.14,
      clearcoat: 1,
    });
    [
      { r: 7.4, h: 25, y: 12.5 },
      { r: 5.6, h: 27, y: 38 },
      { r: 4.1, h: 26, y: 64.5 },
      { r: 2.7, h: 24, y: 89.5 },
      { r: 1.5, h: 19, y: 111 },
      { r: 0.68, h: 17, y: 129 },
    ].forEach((t, idx) => {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(t.r * 0.78, t.r, t.h, 6), burjMat);
      m.position.y = t.y;
      m.rotation.y = idx * 0.3;
      burj.add(m);
    });
    const spire = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.48, 24, 8),
      new THREE.MeshStandardMaterial({ color: 0xecf4ff, metalness: 0.96, roughness: 0.1 }),
    );
    spire.position.y = 148;
    const tipBeacon = new THREE.Mesh(
      new THREE.SphereGeometry(0.55, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xff3b2f }),
    );
    tipBeacon.position.y = 160;
    burj.add(spire, tipBeacon);
    warningLights.push(tipBeacon);
    burj.position.set(0, 0, -185);
    group.add(burj);

    // Recognizable The Dubai Mall podium adjacent to Burj Khalifa
    const dubaiMall = buildDubaiMall(tex, tex.shopSigns.dubaiMall);
    dubaiMall.position.set(44, 0, -158);
    dubaiMall.rotation.y = -0.18;
    group.add(dubaiMall);

    const tMat = new THREE.MeshStandardMaterial({
      map: tex.dubaiGlass,
      roughnessMap: tex.dubaiGlassRough,
      metalness: 0.78,
      roughness: 0.28,
    });
    for (let i = 0; i < 40; i++) {
      const side = i % 2 === 0 ? 1 : -1;
      const dist = 20 + Math.floor(i / 2) * 7.2 + Math.random() * 2;
      const h = 24 + Math.random() * 58;
      const w = 7 + Math.random() * 7;
      const tower = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), tMat);
      tower.position.set(side * dist, h / 2, -168 - Math.random() * 55);
      group.add(tower);
      if (h > 62) {
        const wl = new THREE.Mesh(
          new THREE.SphereGeometry(0.38, 6, 6),
          new THREE.MeshBasicMaterial({ color: 0xff3b2f }),
        );
        wl.position.set(tower.position.x, h + 0.6, tower.position.z);
        group.add(wl);
        warningLights.push(wl);
      }
    }

    const trafficStreaks: THREE.Mesh[] = [];
    for (let i = 0; i < 24; i++) {
      const m = new THREE.Mesh(
        new THREE.BoxGeometry(3.4, 0.26, 0.65),
        new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? 0xffd078 : 0xff5a4a }),
      );
      m.position.set((Math.random() - 0.5) * 280, 0.4, -100 + (i % 2) * 2.5);
      group.add(m);
      trafficStreaks.push(m);
    }

    const radarArm = addControlTower(group, 68, -42, 35, 0xcbd5e4, 0x99d0ff, tex.glowSprite);

    const heroPlane = buildAirliner('ek', tex);
    heroPlane.group.position.set(0, 0, -5);
    group.add(heroPlane.group);

    const parked = buildAirliner('fz', tex);
    parked.group.position.set(-48, 0, -9);
    parked.group.rotation.y = Math.PI;
    group.add(parked.group);

    const auroraMat = new THREE.ShaderMaterial({
      uniforms: { time: { value: 0 } },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      vertexShader: `
        varying vec2 vUv;
        uniform float time;
        void main() {
          vUv = uv;
          vec3 p = position;
          p.y += sin(p.x * 0.03 + time * 0.5) * 9.0;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        }
      `,
      fragmentShader: `
        varying vec2 vUv;
        uniform float time;
        void main() {
          float wave = sin(vUv.x * 14.0 + time * 0.7) * 0.5 + 0.5;
          float vert = smoothstep(0.0, 0.35, vUv.y) * smoothstep(1.0, 0.4, vUv.y);
          float edge = smoothstep(0.0, 0.14, vUv.x) * smoothstep(1.0, 0.86, vUv.x);
          vec3 col = mix(vec3(0.14, 0.85, 0.64), vec3(0.92, 0.72, 0.36), vUv.y * 0.65 + wave * 0.3);
          gl_FragColor = vec4(col, vert * edge * (0.28 + wave * 0.18));
        }
      `,
    });
    const aurora = new THREE.Mesh(new THREE.PlaneGeometry(520, 64, 64, 8), auroraMat);
    aurora.position.set(160, 96, -165);
    aurora.visible = false;
    group.add(aurora);

    const clouds = buildClouds(tex, 46, 540, 320, 34, 80, 0xd4e4fa, 0x455b7e, 0.52);
    group.add(clouds);

    const transitPavilion = buildTransitPavilion({
      hubCode: 'DXB',
      airportLabel: 'Dubai DXB',
      flightLine: 'EK 235 · DXB → ORD',
      accentHex: 0x3b4d66,
      shuttleDir: -1,
      tex,
    });
    transitPavilion.root.position.set(62, 0, 2);
    group.add(transitPavilion.root);

    const ops = populateGroundOps(group, 0xc59a45, 18, tex);
    const env = addOpenWorldSurroundings(group, tex, 'desert');
    return {
      group,
      heroPlane,
      radarArm,
      ...ops,
      ...env,
      clouds,
      water,
      trafficStreaks,
      warningLights,
      aurora,
      transitPavilion,
    };
  })();

  // =========================================================================
  // 3. O'HARE INTERNATIONAL AIRPORT — CHICAGO, USA
  // =========================================================================
  const chicago: AirportWorld = (() => {
    const group = new THREE.Group();
    addCommonAirfield(group, tex, true, false);

    // Distant icy Lake Michigan animated water horizon
    const water = buildWaterPlane(980, 60, 0x0b1a2e, 0x456b96, 0xd8ecff);
    water.mesh.position.set(0, 0.08, -122);
    group.add(water.mesh);

    const term = new THREE.Mesh(
      new THREE.BoxGeometry(114, 12.8, 22),
      new THREE.MeshStandardMaterial({ color: 0x202b3d, metalness: 0.62, roughness: 0.32 }),
    );
    term.position.set(0, 6.4, -44);
    group.add(term);

    const glass = new THREE.Mesh(
      new THREE.BoxGeometry(106, 7.6, 22.3),
      new THREE.MeshStandardMaterial({
        color: 0xd9ecff,
        emissive: 0x5c90cc,
        emissiveIntensity: 0.32,
        roughness: 0.1,
      }),
    );
    glass.position.set(0, 5.2, -44);
    group.add(glass);
    addTerminalMullions(group, 104, 7.8, -32.7, 5.2, 20);

    for (let x = -46; x <= 46; x += 11.5) {
      const arch = new THREE.Mesh(
        new THREE.TorusGeometry(9.8, 0.36, 8, 26, Math.PI),
        new THREE.MeshBasicMaterial({ color: x % 23 === 0 ? 0x6ea8f0 : 0xffcf82 }),
      );
      arch.position.set(x, 12.8, -44);
      arch.rotation.y = Math.PI / 2;
      group.add(arch);
    }

    addFasciaSign(group, tex.signChicago, 26, 4.4, 0, 15.6, -33.0);

    // Elevated ATS skytrain bridge & gliding lit train
    const bridge = new THREE.Mesh(
      new THREE.BoxGeometry(190, 0.85, 3.2),
      new THREE.MeshStandardMaterial({ color: 0x3b4658, metalness: 0.65, roughness: 0.35 }),
    );
    bridge.position.set(0, 10.6, -28);
    group.add(bridge);

    const skytrain = new THREE.Group();
    const carBody = new THREE.Mesh(
      new THREE.BoxGeometry(14, 2.45, 2.55),
      new THREE.MeshPhysicalMaterial({ color: 0xe8eff8, metalness: 0.38, roughness: 0.24, clearcoat: 0.6 }),
    );
    carBody.position.y = 1.6;
    const carWin = new THREE.Mesh(
      new THREE.BoxGeometry(13.2, 1.0, 2.6),
      new THREE.MeshBasicMaterial({ color: 0xffe4aa }),
    );
    carWin.position.y = 1.8;
    skytrain.add(carBody, carWin);
    skytrain.position.set(-40, 11.0, -28);
    group.add(skytrain);

    [-32, 0, 32].forEach((bx) => addJetBridge(group, bx, -34, -22));

    // O'Hare plaza hotel & bistro behind access road overlooking Lake Michigan
    const ordHotel = buildCommercialBuilding(tex, 'hotel', tex.shopSigns.oharePlaza, 0x253850, 5);
    ordHotel.position.set(-40, 0, -76);
    const ordBistro = buildCommercialBuilding(tex, 'restaurant', tex.shopSigns.lakeshore, 0x2b323d, 2);
    ordBistro.position.set(36, 0, -75);
    group.add(ordHotel, ordBistro);

    // Iconic Willis Tower rising prominently in the Chicago skyline
    const willis = buildWillisTower(tex);
    willis.position.set(-28, 0, -184);
    group.add(willis);

    const sMat = new THREE.MeshStandardMaterial({
      map: tex.dubaiGlass,
      roughnessMap: tex.dubaiGlassRough,
      roughness: 0.35,
    });
    for (let i = 0; i < 28; i++) {
      const h = 26 + Math.random() * 48;
      const b = new THREE.Mesh(new THREE.BoxGeometry(8.5, h, 8.5), sMat);
      b.position.set(-165 + i * 12, h / 2, -172 - Math.random() * 25);
      group.add(b);
    }

    const radarArm = addControlTower(group, -65, -46, 31, 0xbec8d6, 0x99ccff, tex.glowSprite);

    const heroPlane = buildAirliner('ua', tex);
    heroPlane.group.position.set(0, 0, -5);
    group.add(heroPlane.group);

    const parked = buildAirliner('ek', tex);
    parked.group.position.set(50, 0, -9);
    parked.group.rotation.y = Math.PI;
    group.add(parked.group);

    const transitPavilion = buildTransitPavilion({
      hubCode: 'ORD',
      airportLabel: "Chicago ORD",
      flightLine: 'UA 2113 · ORD → FSD',
      accentHex: 0x22416b,
      shuttleDir: 1,
      tex,
    });
    transitPavilion.root.position.set(-62, 0, 2);
    group.add(transitPavilion.root);

    const snow = createPoints(880, 190, 48, 170, 0.44, 0xffffff, tex.snowflake);
    group.add(snow);

    const clouds = buildClouds(tex, 48, 540, 320, 32, 72, 0xf2f7ff, 0x8ea6c7, 0.54);
    group.add(clouds);

    const ops = populateGroundOps(group, 0x1c5aa8, 18, tex);
    const env = addOpenWorldSurroundings(group, tex, 'winter');
    return { group, heroPlane, radarArm, ...ops, ...env, clouds, water, skytrain, snow, transitPavilion };
  })();

  // =========================================================================
  // 4. SIOUX FALLS REGIONAL AIRPORT (JOE FOSS FIELD) — SOUTH DAKOTA, USA
  // =========================================================================
  const siouxFalls: AirportWorld = (() => {
    const group = new THREE.Group();
    addCommonAirfield(group, tex, true, false);

    const term = new THREE.Mesh(
      new THREE.BoxGeometry(72, 9.8, 18.5),
      new THREE.MeshStandardMaterial({ color: 0x3b424d, roughness: 0.68 }),
    );
    term.position.set(0, 4.9, -42);
    group.add(term);

    const roofSnow = new THREE.Mesh(
      new THREE.BoxGeometry(74, 0.78, 20),
      new THREE.MeshStandardMaterial({
        color: 0xedf3fb,
        bumpMap: tex.snowBump,
        bumpScale: 0.05,
        roughness: 0.74,
      }),
    );
    roofSnow.position.set(0, 10.1, -42);
    group.add(roofSnow);

    const glass = new THREE.Mesh(
      new THREE.BoxGeometry(62, 5.4, 18.8),
      new THREE.MeshStandardMaterial({
        color: 0xffe4aa,
        emissive: 0xffb858,
        emissiveIntensity: 0.35,
      }),
    );
    glass.position.set(0, 3.85, -42);
    group.add(glass);
    addTerminalMullions(group, 60, 5.4, -32.4, 3.85, 12);

    addFasciaSign(group, tex.signSiouxFalls, 22, 4.0, 0, 12.6, -32.4);

    [-18, 18].forEach((bx) => addJetBridge(group, bx, -33, -22));

    // Regional hotel, local grill & car rental center along Sioux Falls airport road
    const fsdHotel = buildCommercialBuilding(tex, 'hotel', tex.shopSigns.fallsInn, 0x324052, 4);
    fsdHotel.position.set(-40, 0, -76);
    const fsdGrill = buildCommercialBuilding(tex, 'restaurant', tex.shopSigns.prairieGrill, 0x4a3326, 2);
    fsdGrill.position.set(6, 0, -74);
    const fsdRental = buildCommercialBuilding(tex, 'shop', tex.shopSigns.carRental, 0x293b4d, 1);
    fsdRental.position.set(42, 0, -75);
    group.add(fsdHotel, fsdGrill, fsdRental);

    // Recognizable low/mid-rise brick & glass Downtown Sioux Falls skyline cluster
    const sfMat = new THREE.MeshStandardMaterial({
      color: 0x62534a,
      map: tex.stoneWall,
      roughness: 0.72,
    });
    const sfGlass = new THREE.MeshStandardMaterial({
      map: tex.dubaiGlass,
      roughnessMap: tex.dubaiGlassRough,
      metalness: 0.45,
      roughness: 0.34,
    });
    [
      { x: -34, h: 24, w: 12, mat: sfGlass },
      { x: -16, h: 18, w: 14, mat: sfMat },
      { x: 4, h: 28, w: 13, mat: sfGlass },
      { x: 24, h: 20, w: 14, mat: sfMat },
      { x: 42, h: 15, w: 11, mat: sfMat },
    ].forEach((b) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(b.w, b.h, b.w), b.mat);
      m.position.set(b.x, b.h / 2, -168);
      group.add(m);
    });
    const sfSign = buildCommercialBuilding(tex, 'shop', tex.shopSigns.siouxFallsDowntown, 0x223042, 2);
    sfSign.position.set(4, 0, -148);
    group.add(sfSign);

    // Natural branching snow-dusted pine forest framing regional airfield
    for (let i = 0; i < 36; i++) {
      const px = -140 + i * 8 + (Math.random() - 0.5) * 3;
      const inBuildingZone =
        (px > -56 && px < -24) || (px > -8 && px < 20) || (px > 28 && px < 56);
      if (inBuildingZone) continue;
      const p = buildSnowPine(1.2 + Math.random() * 0.95, tex);
      p.position.set(px, 0, -70 - Math.random() * 26);
      group.add(p);
    }

    const radarArm = addControlTower(group, 48, -42, 23, 0xcad2de, 0xffd580, tex.glowSprite);

    const heroPlane = buildAirliner('ua', tex);
    heroPlane.group.position.set(0, 0, -5);
    group.add(heroPlane.group);

    const snow = createPoints(880, 190, 46, 170, 0.44, 0xffffff, tex.snowflake);
    group.add(snow);

    const clouds = buildClouds(tex, 44, 500, 290, 30, 64, 0xf0f6ff, 0x7c96ba, 0.52);
    group.add(clouds);

    const ops = populateGroundOps(group, 0x2c66a8, 14, tex);
    const env = addOpenWorldSurroundings(group, tex, 'winter');
    return { group, heroPlane, radarArm, ...ops, ...env, clouds, snow };
  })();

  // =========================================================================
  // 5. SIOUX FALLS → VERMILLION WINTER DRIVE
  // =========================================================================
  const drive = (() => {
    const group = new THREE.Group();
    const snowPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(360, 360),
      new THREE.MeshStandardMaterial({
        map: tex.snowGround,
        bumpMap: tex.snowBump,
        bumpScale: 0.08,
        roughness: 0.84,
      }),
    );
    snowPlane.rotation.x = -Math.PI / 2;
    snowPlane.position.y = -0.05;
    group.add(snowPlane);

    const road = new THREE.Mesh(
      new THREE.PlaneGeometry(11.8, 320),
      new THREE.MeshStandardMaterial({
        map: tex.snowRoad,
        roughnessMap: tex.snowRoadRough,
        roughness: 0.72,
        metalness: 0.24,
      }),
    );
    road.rotation.x = -Math.PI / 2;
    road.position.y = 0.02;
    group.add(road);

    const carRig = buildRealisticCarCabin(tex);
    const car = carRig.group;
    car.position.set(2.15, 0, 0); // Right-hand American lane facing -Z
    group.add(car);

    const sceneryScroll = new THREE.Group();
    const lampMat = new THREE.MeshStandardMaterial({ color: 0x28303b, metalness: 0.7, roughness: 0.36 });
    const bulbMat = new THREE.MeshBasicMaterial({ color: 0xffd27a });
    for (let z = -132; z <= 68; z += 22) {
      [-7.6, 7.6].forEach((side) => {
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 7.4, 8), lampMat);
        pole.position.set(side, 3.7, z);
        const arm = new THREE.Mesh(new THREE.BoxGeometry(side > 0 ? -2.2 : 2.2, 0.14, 0.14), lampMat);
        arm.position.set(side + (side > 0 ? -1.1 : 1.1), 7.25, z);
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 8), bulbMat);
        bulb.position.set(side + (side > 0 ? -2.0 : 2.0), 7.05, z);
        const halo = new THREE.Sprite(
          new THREE.SpriteMaterial({
            map: tex.glowSprite,
            color: 0xffbe66,
            transparent: true,
            opacity: 0.22,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          }),
        );
        halo.scale.set(4.0, 4.0, 1);
        halo.position.copy(bulb.position);
        sceneryScroll.add(pole, arm, bulb, halo);

        const pine = buildSnowPine(0.95 + Math.random() * 0.45, tex);
        pine.position.set(side * 2.1 + (Math.random() - 0.5) * 4.5, 0, z + 6);
        sceneryScroll.add(pine);

        if (Math.abs(z) % 44 === 0) {
          const styleIdx = Math.abs(Math.round(z / 44) + (side > 0 ? 1 : 0)) % 3;
          const house = buildHouse(tex, false, styleIdx);
          house.position.set(side * 3.8, 0, z - 4);
          house.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2;
          sceneryScroll.add(house);
        }
      });
    }

    // Authentic I-29 South Green Highway Shield & Exit 26 Vermillion Sign
    const makeHighwaySignTex = (lines: string[], bg = '#065f46') => {
      const c = document.createElement('canvas');
      c.width = 512;
      c.height = 192;
      const ctx = c.getContext('2d')!;
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, 512, 192);
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 8;
      ctx.strokeRect(10, 10, 492, 172);
      ctx.fillStyle = '#f8fafc';
      ctx.textAlign = 'center';
      ctx.font = 'bold 42px sans-serif';
      ctx.fillText(lines[0] ?? '', 256, 78);
      if (lines[1]) {
        ctx.font = 'bold 34px sans-serif';
        ctx.fillText(lines[1], 256, 136);
      }
      const st = new THREE.CanvasTexture(c);
      st.colorSpace = THREE.SRGBColorSpace;
      return st;
    };

    const i29Sign = addFasciaSign(
      sceneryScroll,
      makeHighwaySignTex(['I-29 SOUTH', 'VERMILLION · 61 MI']),
      5.4,
      2.0,
      9.4,
      3.8,
      -18,
    );
    i29Sign.rotation.y = -0.06;
    const postMat = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.65, roughness: 0.4 });
    [-1.9, 1.9].forEach((px) => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 4.1, 8), postMat);
      leg.position.set(9.4 + px, 2.0, -18.08);
      sceneryScroll.add(leg);
    });

    const exit26Sign = addFasciaSign(
      sceneryScroll,
      makeHighwaySignTex(['EXIT 26 · SD-50 W', 'VERMILLION NEXT RIGHT']),
      6.0,
      2.2,
      10.2,
      3.9,
      -96,
    );
    exit26Sign.rotation.y = -0.06;
    [-2.1, 2.1].forEach((px) => {
      const leg = new THREE.CylinderGeometry(0.08, 0.09, 4.2, 8);
      const mesh = new THREE.Mesh(leg, postMat);
      mesh.position.set(10.2 + px, 2.05, -96.08);
      sceneryScroll.add(mesh);
    });

    // Small-town Vermillion welcome monument sign & Main Street shops set back off the drive
    const welcomeSign = addFasciaSign(sceneryScroll, tex.shopSigns.vermillionWelcome, 7.2, 2.2, 11.8, 2.0, -56);
    welcomeSign.rotation.y = -0.35;
    const woodPostMat = new THREE.MeshStandardMaterial({ color: 0x3b3026, roughness: 0.78 });
    [-2.8, 2.8].forEach((px) => {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.32, 2.2, 0.32), woodPostMat);
      leg.position.set(11.8 + px * Math.cos(0.35), 1.0, -56 - px * Math.sin(0.35));
      sceneryScroll.add(leg);
    });

    const coffeeShop = buildCommercialBuilding(tex, 'restaurant', tex.shopSigns.cherryCoffee, 0x3e2d22, 2);
    coffeeShop.position.set(-25, 0, -24);
    coffeeShop.rotation.y = Math.PI / 2;
    const market = buildCommercialBuilding(tex, 'shop', tex.shopSigns.mainMarket, 0x26382b, 2);
    market.position.set(25, 0, -76);
    market.rotation.y = -Math.PI / 2;
    sceneryScroll.add(coffeeShop, market);
    group.add(sceneryScroll);

    // Subtle passing oncoming vehicles on the opposing lane (-X, travelling toward +Z)
    const opposingCars: Array<{ obj: THREE.Group; speed: number; z0: number }> = [];
    const carColors = [0x8b1e24, 0x334155, 0xcbd5e1];
    [-58, -118, -182].forEach((z0, idx) => {
      const opp = buildRoadSedan(carColors[idx % carColors.length]);
      opp.position.set(-2.6, 0, z0);
      opp.rotation.y = Math.PI / 2; // Facing +Z toward approaching viewer
      group.add(opp);
      opposingCars.push({ obj: opp, speed: 24 + idx * 3, z0 });
    });

    const snow = createPoints(780, 72, 24, 98, 0.36, 0xffffff, tex.snowflake);
    snow.position.set(0, 0, 12);
    group.add(snow);
    return {
      group,
      car,
      carRig,
      opposingCars,
      roadTex: tex.snowRoad,
      roadRoughTex: tex.snowRoadRough,
      sceneryScroll,
      snow,
    };
  })();

  // =========================================================================
  // 6. SPECIAL ENTRANCE DOOR — 208 E CHERRY STREET, APT 101
  // =========================================================================
  const door = (() => {
    const group = new THREE.Group();
    const snowGround = new THREE.Mesh(
      new THREE.PlaneGeometry(86, 86),
      new THREE.MeshStandardMaterial({
        map: tex.snowGround,
        bumpMap: tex.snowBump,
        bumpScale: 0.08,
        roughness: 0.82,
      }),
    );
    snowGround.rotation.x = -Math.PI / 2;
    group.add(snowGround);

    const deck = new THREE.Mesh(
      new THREE.BoxGeometry(7.8, 0.4, 4.8),
      new THREE.MeshStandardMaterial({ color: 0x3a3430, roughness: 0.8 }),
    );
    deck.position.set(0, 0.2, 1.9);
    group.add(deck);

    const wallMat = new THREE.MeshStandardMaterial({ color: 0x384050, roughness: 0.86 });
    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(5.9, 6.5, 0.62), wallMat);
    leftWall.position.set(-4.08, 3.25, 0);
    const rightWall = leftWall.clone();
    rightWall.position.x = 4.08;
    const topWall = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.95, 0.62), wallMat);
    topWall.position.set(0, 5.5, 0);
    group.add(leftWall, rightWall, topWall);

    const overhang = new THREE.Mesh(
      new THREE.BoxGeometry(8.4, 0.36, 5.0),
      new THREE.MeshStandardMaterial({ color: 0x242830, roughness: 0.7 }),
    );
    overhang.position.set(0, 4.9, 2.05);
    const overhangSnow = new THREE.Mesh(
      new THREE.BoxGeometry(8.5, 0.18, 5.1),
      new THREE.MeshStandardMaterial({ color: 0xebf2fb, bumpMap: tex.snowBump, bumpScale: 0.04, roughness: 0.74 }),
    );
    overhangSnow.position.set(0, 5.16, 2.05);
    group.add(overhang, overhangSnow);

    const frameMat = new THREE.MeshStandardMaterial({ color: 0xf0ece4, roughness: 0.42 });
    const fL = new THREE.Mesh(new THREE.BoxGeometry(0.22, 4.42, 0.76), frameMat);
    fL.position.set(-1.18, 2.26, 0);
    const fR = fL.clone();
    fR.position.x = 1.18;
    const fT = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.24, 0.76), frameMat);
    fT.position.set(0, 4.46, 0);
    group.add(fL, fR, fT);

    const plaque = new THREE.Mesh(
      new THREE.PlaneGeometry(1.56, 0.5),
      new THREE.MeshBasicMaterial({ map: tex.addressPlaque }),
    );
    plaque.position.set(-2.35, 2.9, 0.34);
    group.add(plaque);

    const lantern = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.58, 0.32),
      new THREE.MeshBasicMaterial({ color: 0xffd788 }),
    );
    lantern.position.set(1.9, 3.05, 0.5);
    const porchLight = new THREE.PointLight(0xffcf82, 2.2, 16, 1.5);
    porchLight.position.set(1.9, 3.05, 0.85);
    group.add(lantern, porchLight);

    const goldenBack = new THREE.Mesh(
      new THREE.PlaneGeometry(2.2, 4.25),
      new THREE.MeshBasicMaterial({ color: 0xffe49c }),
    );
    goldenBack.position.set(0, 2.25, -0.25);
    group.add(goldenBack);

    const portalLight = new THREE.PointLight(0xffcf70, 0.5, 20, 1.4);
    portalLight.position.set(0, 2.4, -0.05);
    group.add(portalLight);

    const goldenRays = new THREE.Mesh(
      new THREE.ConeGeometry(3.8, 11, 24, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0xffcf70,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    goldenRays.rotation.x = Math.PI / 2;
    goldenRays.position.set(0, 2.2, 4.4);
    group.add(goldenRays);

    const doorPivot = new THREE.Group();
    doorPivot.position.set(-1.08, 0.4, 0.08);
    const doorLeaf = new THREE.Mesh(
      new THREE.BoxGeometry(2.16, 4.02, 0.14),
      new THREE.MeshStandardMaterial({
        map: tex.woodDoor,
        bumpMap: tex.woodDoorBump,
        bumpScale: 0.045,
        roughness: 0.38,
        metalness: 0.12,
      }),
    );
    doorLeaf.position.set(1.08, 2.01, 0);
    const brass = new THREE.MeshStandardMaterial({ color: 0xdba94c, metalness: 0.94, roughness: 0.18 });
    const handle = new THREE.Mesh(new THREE.SphereGeometry(0.11, 16, 16), brass);
    handle.position.set(1.88, 1.9, 0.14);
    const knocker = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.032, 12, 24), brass);
    knocker.position.set(1.08, 2.48, 0.14);
    const wreath = new THREE.Mesh(
      new THREE.TorusGeometry(0.42, 0.11, 10, 24),
      new THREE.MeshStandardMaterial({ color: 0x1d4029, roughness: 0.88 }),
    );
    wreath.position.set(1.08, 3.05, 0.12);
    doorPivot.add(doorLeaf, handle, knocker, wreath);
    group.add(doorPivot);

    const arrivalStory = buildVermillionArrivalStory();
    group.add(arrivalStory.root);

    const snow = createPoints(480, 30, 15, 26, 0.24, 0xffffff, tex.snowflake);
    snow.position.set(0, 0, 4);
    group.add(snow);
    return { group, doorPivot, knocker, portalLight, goldenRays, snow, arrivalStory };
  })();

  // =========================================================================
  // 7. NEW YEAR 2027 CELEBRATION FINALE
  // =========================================================================
  const celebration = (() => {
    const group = new THREE.Group();
    const snowField = new THREE.Mesh(
      new THREE.PlaneGeometry(260, 260),
      new THREE.MeshStandardMaterial({
        map: tex.snowGround,
        bumpMap: tex.snowBump,
        bumpScale: 0.08,
        roughness: 0.76,
      }),
    );
    snowField.rotation.x = -Math.PI / 2;
    group.add(snowField);

    const house = buildHouse(tex, true, 0);
    house.position.set(0, 0, -14);
    group.add(house);

    [
      [-15, -18, 1.38],
      [-11, -24, 1.12],
      [-18, -8, 1.02],
      [14, -18, 1.42],
      [10, -25, 1.16],
      [18, -9, 1.06],
    ].forEach(([x, z, sc]) => {
      const p = buildSnowPine(sc, tex);
      p.position.set(x, 0, z);
      group.add(p);
    });

    const stringLights: THREE.Mesh[] = [];
    for (let i = 0; i < 18; i++) {
      const t = i / 17;
      const b = new THREE.Mesh(
        new THREE.SphereGeometry(0.14, 8, 8),
        new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? 0xffd980 : 0xfffaeb }),
      );
      b.position.set(THREE.MathUtils.lerp(-14.5, 14.5, t), 4.65 - Math.sin(t * Math.PI) * 1.15, -6);
      group.add(b);
      stringLights.push(b);
    }

    const titleMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(24, 6.25),
      new THREE.MeshBasicMaterial({ map: tex.celebrationTitle, transparent: true, depthWrite: false }),
    );
    titleMesh.position.set(0, 12.2, -16);
    group.add(titleMesh);

    const snow = createPoints(880, 72, 34, 68, 0.34, 0xffffff, tex.snowflake);
    const magicParticles = createPoints(260, 44, 26, 32, 0.65, 0xffd272, tex.glowSprite, true);
    group.add(snow, magicParticles);

    return { group, titleMesh, snow, magicParticles, stringLights };
  })();

  return { ktm, dubai, chicago, siouxFalls, drive, door, celebration };
}
