import * as THREE from 'three';
import { TextureBundle3D } from './textures';

export interface AirlinerRig {
  group: THREE.Group;
  fanLeft: THREE.Object3D;
  fanRight: THREE.Object3D;
  noseGear: THREE.Group;
  mainGearLeft: THREE.Group;
  mainGearRight: THREE.Group;
  beaconTop: THREE.Mesh;
  strobeTail: THREE.Mesh;
  exhaustLeft: THREE.Mesh;
  exhaustRight: THREE.Mesh;
  reverserGlowLeft: THREE.Mesh;
  reverserGlowRight: THREE.Mesh;
  landingBeam: THREE.Mesh;
  contrailLeft: THREE.Mesh;
  contrailRight: THREE.Mesh;
  wheelMeshes: THREE.Object3D[];
}

/**
 * AAA-grade composite commercial airliner with riveted aluminum PBR skin:
 * - 'fz': Boeing 737-800 (Winglets) — EK 2154 operated by flydubai FZ 574
 * - 'ek': Boeing 777-300ER — Emirates EK 235
 * - 'ua': Boeing 737-800 — United Airlines UA 2113
 * Nose points along +Z. Grounded so tires sit flush at y = 0.
 */
export function buildAirliner(variant: 'fz' | 'ek' | 'ua', tex: TextureBundle3D): AirlinerRig {
  const isWidebody = variant === 'ek';
  const length = isWidebody ? 19.6 : 14.8;
  const radius = isWidebody ? 1.32 : 0.96;
  const wingspan = isWidebody ? 18.8 : 12.8;
  const gearHeight = isWidebody ? 2.45 : 1.95;

  const palette = {
    fz: { accent: 0x0b5ea8, accent2: 0xf27d21, belly: 0xcbd3df, decal: tex.decalFz },
    ek: { accent: 0xc59a45, accent2: 0xb11d24, belly: 0xd9dfe7, decal: tex.decalEk },
    ua: { accent: 0x0f3b80, accent2: 0x6ea6ea, belly: 0xc5cdd9, decal: tex.decalUa },
  }[variant];

  const group = new THREE.Group();

  // Riveted panel-lined glossy clearcoat PBR aircraft skin
  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: 0xdce3ec,
    metalness: 0.28,
    roughness: 0.28,
    bumpMap: tex.aircraftSkinBump,
    bumpScale: 0.018,
    roughnessMap: tex.aircraftSkinRough,
    clearcoat: 0.58,
    clearcoatRoughness: 0.18,
  });
  const bellyMat = new THREE.MeshStandardMaterial({
    color: palette.belly,
    metalness: 0.42,
    roughness: 0.32,
    bumpMap: tex.aircraftSkinBump,
    bumpScale: 0.012,
  });
  const accentMat = new THREE.MeshPhysicalMaterial({
    color: palette.accent,
    metalness: 0.38,
    roughness: 0.22,
    clearcoat: 0.78,
  });
  const accent2Mat = new THREE.MeshStandardMaterial({
    color: palette.accent2,
    metalness: 0.3,
    roughness: 0.3,
  });
  const metalMat = new THREE.MeshStandardMaterial({
    color: 0xdde5f0,
    metalness: 0.96,
    roughness: 0.14,
  });
  const darkMat = new THREE.MeshStandardMaterial({
    color: 0x1a1f28,
    metalness: 0.38,
    roughness: 0.68,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x081324,
    metalness: 0.25,
    roughness: 0.04,
    clearcoat: 1.0,
  });

  const hullOffsetY = gearHeight;

  // High-segment LatheGeometry sculpted fuselage
  const pts = [
    new THREE.Vector2(0.01, -length * 0.56),
    new THREE.Vector2(radius * 0.18, -length * 0.49),
    new THREE.Vector2(radius * 0.62, -length * 0.34),
    new THREE.Vector2(radius, -length * 0.2),
    new THREE.Vector2(radius, length * 0.28),
    new THREE.Vector2(radius * 0.95, length * 0.39),
    new THREE.Vector2(radius * 0.7, length * 0.48),
    new THREE.Vector2(radius * 0.34, length * 0.535),
    new THREE.Vector2(0.01, length * 0.565),
  ];
  const fusGeo = new THREE.LatheGeometry(pts, 48);
  fusGeo.rotateX(Math.PI / 2);
  const fuselage = new THREE.Mesh(fusGeo, bodyMat);
  fuselage.position.y = hullOffsetY;
  fuselage.castShadow = true;
  fuselage.receiveShadow = true;
  group.add(fuselage);

  // Subtle radome seam ring on nose
  const radomeSeam = new THREE.Mesh(
    new THREE.TorusGeometry(radius * 0.68, 0.018, 8, 32),
    darkMat,
  );
  radomeSeam.position.set(0, hullOffsetY, length * 0.478);
  group.add(radomeSeam);

  // VHF blade antennas & SatCom dome on fuselage spine
  const satcom = new THREE.Mesh(
    new THREE.SphereGeometry(isWidebody ? 0.32 : 0.24, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55),
    bodyMat,
  );
  satcom.scale.set(0.85, 0.65, 2.3);
  satcom.position.set(0, hullOffsetY + radius * 0.94, length * 0.02);
  group.add(satcom);
  [length * 0.22, -length * 0.16].forEach((az) => {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.36, 0.22), metalMat);
    blade.position.set(0, hullOffsetY + radius + 0.14, az);
    blade.rotation.x = -0.35;
    group.add(blade);
  });

  // Wing-body belly fairing
  const fairing = new THREE.Mesh(
    new THREE.BoxGeometry(radius * 1.56, radius * 0.62, length * 0.34),
    bellyMat,
  );
  fairing.position.set(0, hullOffsetY - radius * 0.66, -0.32);
  group.add(fairing);

  // Cheatline stripes along fuselage flanks
  const s1 = new THREE.Mesh(
    new THREE.BoxGeometry(radius * 2.02, radius * 0.12, length * 0.5),
    accentMat,
  );
  s1.position.set(0, hullOffsetY - radius * 0.24, 0.35);
  group.add(s1);
  const s2 = new THREE.Mesh(
    new THREE.BoxGeometry(radius * 2.03, radius * 0.06, length * 0.46),
    accent2Mat,
  );
  s2.position.set(0, hullOffsetY - radius * 0.35, 0.3);
  group.add(s2);

  // Exact airline livery decals painted on BOTH flanks
  const decalMat = new THREE.MeshBasicMaterial({
    map: palette.decal,
    transparent: true,
    depthWrite: false,
  });
  const decalW = isWidebody ? 5.8 : 4.35;
  const decalH = isWidebody ? 0.98 : 0.74;
  [-1, 1].forEach((side) => {
    const decal = new THREE.Mesh(new THREE.PlaneGeometry(decalW, decalH), decalMat);
    decal.position.set(side * (radius + 0.03), hullOffsetY + radius * 0.56, length * 0.14);
    decal.rotation.y = side === 1 ? Math.PI / 2 : -Math.PI / 2;
    group.add(decal);
  });

  // Forward & aft passenger door outlines
  const doorMat = new THREE.MeshStandardMaterial({ color: 0x3b424d, roughness: 0.5, metalness: 0.5 });
  [-1, 1].forEach((side) => {
    [length * 0.29, -length * 0.21].forEach((dz) => {
      const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.86, 0.48), doorMat);
      doorFrame.position.set(side * (radius * 0.97), hullOffsetY + radius * 0.05, dz);
      group.add(doorFrame);
    });
  });

  // Illuminated cabin windows (instanced along both flanks)
  const winCount = isWidebody ? 38 : 28;
  const winGeo = new THREE.BoxGeometry(0.05, isWidebody ? 0.17 : 0.14, isWidebody ? 0.13 : 0.1);
  const winMat = new THREE.MeshBasicMaterial({ color: 0xffe4a8 });
  const windows = new THREE.InstancedMesh(winGeo, winMat, winCount * 2);
  const dummy = new THREE.Object3D();
  let wi = 0;
  for (let i = 0; i < winCount; i++) {
    const z = THREE.MathUtils.lerp(-length * 0.24, length * 0.27, i / (winCount - 1));
    [-1, 1].forEach((side) => {
      dummy.position.set(side * (radius * 0.985), hullOffsetY + radius * 0.16, z);
      dummy.rotation.set(0, 0, side * -0.14);
      dummy.updateMatrix();
      windows.setMatrixAt(wi++, dummy.matrix);
    });
  }
  windows.instanceMatrix.needsUpdate = true;
  windows.computeBoundingSphere();
  group.add(windows);

  // Wraparound cockpit windshield with subtle frame
  const cockpit = new THREE.Mesh(
    new THREE.BoxGeometry(radius * 1.18, radius * 0.34, radius * 0.8),
    glassMat,
  );
  cockpit.position.set(0, hullOffsetY + radius * 0.44, length * 0.405);
  cockpit.rotation.x = 0.45;
  group.add(cockpit);

  // Swept main wings with beveled airfoil profile, flap track fairings, winglets & nav sprites
  const buildWing = (side: 1 | -1) => {
    const half = wingspan * 0.5;
    const shape = new THREE.Shape();
    shape.moveTo(0, isWidebody ? 2.75 : 1.9);
    shape.lineTo(side * half, -(isWidebody ? 2.4 : 2.0));
    shape.lineTo(side * half, -(isWidebody ? 3.5 : 2.88));
    shape.lineTo(0, -(isWidebody ? 1.48 : 1.18));
    shape.closePath();

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: isWidebody ? 0.28 : 0.2,
      bevelEnabled: true,
      bevelThickness: 0.045,
      bevelSize: 0.055,
      bevelSegments: 3,
    });
    geo.rotateX(Math.PI / 2);
    const wing = new THREE.Mesh(geo, bodyMat);
    wing.position.set(0, hullOffsetY - radius * 0.26, 0.4);
    wing.rotation.z = side * 0.07;
    wing.castShadow = true;
    wing.receiveShadow = true;
    group.add(wing);

    // Leading-edge polished chrome slat strip
    const slat = new THREE.Mesh(
      new THREE.BoxGeometry(half * 0.92, 0.09, 0.16),
      metalMat,
    );
    slat.position.set(side * (half * 0.48), hullOffsetY - radius * 0.04, 0.22);
    slat.rotation.y = side * -0.44;
    slat.rotation.z = side * 0.07;
    group.add(slat);

    // Flap track fairings under wing
    for (let f = 1; f <= 3; f++) {
      const fx = side * (half * 0.26 * f);
      const pod = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.115, isWidebody ? 1.32 : 0.88, 6, 10),
        bellyMat,
      );
      pod.rotation.x = Math.PI / 2;
      pod.position.set(fx, hullOffsetY - radius * 0.46 + f * 0.14, -1.08 - f * 0.42);
      group.add(pod);
    }

    // Blended winglet (737-800) or raked wingtip (777-300ER)
    const tip = new THREE.Mesh(
      new THREE.BoxGeometry(0.13, isWidebody ? 0.42 : 1.38, isWidebody ? 1.28 : 0.7),
      accentMat,
    );
    tip.position.set(side * (half - 0.05), hullOffsetY + (isWidebody ? 0.36 : 0.86), -1.96);
    tip.rotation.z = side * (isWidebody ? -1.05 : -0.2);
    group.add(tip);

    // Subtle realistic port red / starboard green navigation light
    const navColor = side === -1 ? 0xd93636 : 0x2ec766;
    const nav = new THREE.Mesh(
      new THREE.SphereGeometry(0.065, 8, 8),
      new THREE.MeshBasicMaterial({ color: navColor }),
    );
    nav.position.set(side * (half + 0.05), hullOffsetY + 0.16, -1.7);
    const navGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: tex.glowSprite,
        color: navColor,
        transparent: true,
        opacity: 0.14,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    navGlow.scale.set(0.36, 0.36, 1);
    navGlow.position.copy(nav.position);
    group.add(nav, navGlow);
  };
  buildWing(1);
  buildWing(-1);

  // Horizontal stabilizers
  [-1, 1].forEach((side) => {
    const hs = new THREE.Shape();
    hs.moveTo(0, 1.0);
    hs.lineTo(side * (isWidebody ? 3.6 : 2.65), -1.05);
    hs.lineTo(side * (isWidebody ? 3.6 : 2.65), -1.75);
    hs.lineTo(0, -0.82);
    hs.closePath();
    const hGeo = new THREE.ExtrudeGeometry(hs, {
      depth: 0.14,
      bevelEnabled: true,
      bevelSize: 0.03,
      bevelThickness: 0.03,
    });
    hGeo.rotateX(Math.PI / 2);
    const tail = new THREE.Mesh(hGeo, bodyMat);
    tail.position.set(0, hullOffsetY + 0.2, -length * 0.43);
    tail.rotation.z = side * 0.06;
    group.add(tail);
  });

  // Vertical tail fin with airline livery
  const vs = new THREE.Shape();
  vs.moveTo(0, 0);
  vs.lineTo(2.75, 0);
  vs.lineTo(0.95, isWidebody ? 4.45 : 3.48);
  vs.lineTo(-0.55, isWidebody ? 4.45 : 3.48);
  vs.closePath();
  const vGeo = new THREE.ExtrudeGeometry(vs, {
    depth: 0.24,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.04,
    bevelSegments: 2,
  });
  vGeo.translate(0, 0, -0.12);
  vGeo.rotateY(-Math.PI / 2);
  const vTail = new THREE.Mesh(vGeo, accentMat);
  vTail.position.set(0, hullOffsetY + radius * 0.52, -length * 0.37);
  vTail.castShadow = true;
  group.add(vTail);

  const tailBand = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, isWidebody ? 0.74 : 0.56, 1.82),
    accent2Mat,
  );
  tailBand.position.set(0, hullOffsetY + radius * 0.52 + (isWidebody ? 2.15 : 1.58), -length * 0.42);
  group.add(tailBand);

  // Twin high-bypass turbofans with spinning blades, chrome lip, exhaust & thrust-reverser glow
  const buildEngine = (side: 1 | -1) => {
    const eGroup = new THREE.Group();
    const r = isWidebody ? 0.8 : 0.55;
    const len = isWidebody ? 3.2 : 2.4;

    const nacelle = new THREE.Mesh(
      new THREE.CylinderGeometry(r, r * 0.88, len, 32, 1, true),
      bodyMat,
    );
    nacelle.rotation.x = Math.PI / 2;
    nacelle.castShadow = true;
    eGroup.add(nacelle);

    const lip = new THREE.Mesh(new THREE.TorusGeometry(r, 0.098, 14, 32), metalMat);
    lip.position.z = len * 0.49;
    eGroup.add(lip);

    const core = new THREE.Mesh(
      new THREE.CylinderGeometry(r * 0.84, r * 0.72, len * 0.9, 24),
      darkMat,
    );
    core.rotation.x = Math.PI / 2;
    eGroup.add(core);

    const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.82, len * 0.8), bellyMat);
    pylon.position.set(0, r * 0.96, -0.2);
    eGroup.add(pylon);

    const fan = new THREE.Group();
    fan.position.z = len * 0.34;
    const spinner = new THREE.Mesh(new THREE.ConeGeometry(r * 0.25, 0.54, 18), metalMat);
    spinner.rotation.x = Math.PI / 2;
    spinner.position.z = 0.14;
    fan.add(spinner);
    const bladeGeo = new THREE.BoxGeometry(0.088, r * 0.78, 0.04);
    for (let b = 0; b < 16; b++) {
      const blade = new THREE.Mesh(bladeGeo, darkMat);
      const a = (b / 16) * Math.PI * 2;
      blade.position.set(Math.cos(a) * r * 0.42, Math.sin(a) * r * 0.42, 0);
      blade.rotation.z = a + Math.PI / 2;
      blade.rotation.y = 0.46;
      fan.add(blade);
    }
    eGroup.add(fan);

    const exhaust = new THREE.Mesh(
      new THREE.ConeGeometry(r * 0.36, 1.4, 14),
      new THREE.MeshBasicMaterial({
        color: 0xffd2a0,
        transparent: true,
        opacity: 0.04,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    exhaust.rotation.x = -Math.PI / 2;
    exhaust.position.z = -len * 0.85;
    eGroup.add(exhaust);

    // Subtle thrust-reverser orange cuff glow during landing rollout
    const reverserGlow = new THREE.Mesh(
      new THREE.CylinderGeometry(r * 1.04, r * 1.04, 0.55, 20, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0xff7728,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    reverserGlow.rotation.x = Math.PI / 2;
    reverserGlow.position.z = -len * 0.12;
    eGroup.add(reverserGlow);

    // Soft feathered contrail ribbon
    const contrail = new THREE.Mesh(
      new THREE.ConeGeometry(r * 1.6, 42, 12, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0xf0f6ff,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    contrail.rotation.x = -Math.PI / 2;
    contrail.position.z = -len * 0.5 - 21.5;
    eGroup.add(contrail);

    eGroup.position.set(side * (isWidebody ? 3.55 : 2.65), hullOffsetY - radius * 0.78, 0.85);
    group.add(eGroup);
    return { fan, exhaust, reverserGlow, contrail };
  };
  const leftEng = buildEngine(-1);
  const rightEng = buildEngine(1);

  // Articulated retractable landing gear with hydraulic torque struts & bay doors
  const wheelMeshes: THREE.Object3D[] = [];
  const makeBogie = (x: number, z: number, dual: boolean, axles: number) => {
    const pivot = new THREE.Group();
    pivot.position.set(x, hullOffsetY - radius * 0.65, z);
    const strutLen = hullOffsetY - radius * 0.65 - 0.3;
    const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.068, strutLen, 10), metalMat);
    strut.position.y = -strutLen / 2;
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.16, 10), darkMat);
    collar.position.y = -strutLen * 0.55;
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.06, strutLen * 0.7, 0.58), bellyMat);
    door.position.set(x >= 0 ? 0.18 : -0.18, -strutLen * 0.38, 0);
    pivot.add(strut, collar, door);

    const wGeo = new THREE.CylinderGeometry(0.3, 0.3, 0.17, 18);
    wGeo.rotateZ(Math.PI / 2);
    const rGeo = new THREE.CylinderGeometry(0.14, 0.14, 0.19, 12);
    rGeo.rotateZ(Math.PI / 2);
    for (let a = 0; a < axles; a++) {
      const az = (a - (axles - 1) / 2) * 0.66;
      const xs = dual ? [-0.26, 0.26] : [-0.14, 0.14];
      xs.forEach((wx) => {
        const w = new THREE.Mesh(wGeo, darkMat);
        w.position.set(wx, -strutLen, az);
        const rim = new THREE.Mesh(rGeo, metalMat);
        rim.position.set(wx, -strutLen, az);
        pivot.add(w, rim);
        wheelMeshes.push(w);
      });
    }
    group.add(pivot);
    return pivot;
  };
  const noseGear = makeBogie(0, length * 0.34, false, 1);
  const mainGearLeft = makeBogie(isWidebody ? -2.35 : -1.85, -0.35, true, isWidebody ? 3 : 1);
  const mainGearRight = makeBogie(isWidebody ? 2.35 : 1.85, -0.35, true, isWidebody ? 3 : 1);

  // Subtle realistic anti-collision beacon & tail strobe (no harsh glare)
  const beaconTop = new THREE.Mesh(
    new THREE.SphereGeometry(0.065, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xe03a3a }),
  );
  beaconTop.position.set(0, hullOffsetY + radius * 1.06, 0.8);
  const beaconSprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: tex.glowSprite,
      color: 0xe03a3a,
      transparent: true,
      opacity: 0.14,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  beaconSprite.scale.set(0.38, 0.38, 1);
  beaconTop.add(beaconSprite);
  group.add(beaconTop);

  const strobeTail = new THREE.Mesh(
    new THREE.SphereGeometry(0.055, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xe8eff8 }),
  );
  strobeTail.position.set(0, hullOffsetY + 0.18, -length * 0.56);
  const strobeSprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: tex.glowSprite,
      color: 0xe8eff8,
      transparent: true,
      opacity: 0.12,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  strobeSprite.scale.set(0.32, 0.32, 1);
  strobeTail.add(strobeSprite);
  group.add(strobeTail);

  // Landing beam disabled so no artificial white torch cone projects from the aircraft
  const landingBeam = new THREE.Mesh(
    new THREE.ConeGeometry(0.1, 0.1, 4, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    }),
  );
  landingBeam.visible = false;
  group.add(landingBeam);

  return {
    group,
    fanLeft: leftEng.fan,
    fanRight: rightEng.fan,
    noseGear,
    mainGearLeft,
    mainGearRight,
    beaconTop,
    strobeTail,
    exhaustLeft: leftEng.exhaust,
    exhaustRight: rightEng.exhaust,
    reverserGlowLeft: leftEng.reverserGlow,
    reverserGlowRight: rightEng.reverserGlow,
    landingBeam,
    contrailLeft: leftEng.contrail,
    contrailRight: rightEng.contrail,
    wheelMeshes,
  };
}

/**
 * Natural-proportioned articulated human with hair, neck, collar, jacket, shoes,
 * and backpack / rolling carry-on luggage (or hi-vis marshaling gear for staff).
 */
export function buildHuman(role: 'passenger' | 'staff', seed: number): THREE.Group {
  const g = new THREE.Group();
  const skinTones = [0xd8a882, 0xbc8660, 0x92603f, 0xe4ba9a, 0xc7926c];
  const hairTones = [0x1b1614, 0x2b1f18, 0x453224, 0x161414];
  const coats = [0x243852, 0x622e2e, 0x2d4537, 0x423854, 0x6f5437, 0x1f2633, 0x4f3528, 0x364454];
  const pantsColors = [0x1a202c, 0x262a34, 0x2b3340, 0x3b3530];

  const skinMat = new THREE.MeshStandardMaterial({ color: skinTones[seed % skinTones.length], roughness: 0.72 });
  const hairMat = new THREE.MeshStandardMaterial({ color: hairTones[seed % hairTones.length], roughness: 0.88 });
  const torsoMat = new THREE.MeshStandardMaterial({
    color: role === 'staff' ? 0xd9ec22 : coats[seed % coats.length],
    roughness: 0.82,
  });
  const pantsMat = new THREE.MeshStandardMaterial({ color: pantsColors[seed % pantsColors.length], roughness: 0.88 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0x181a1f, roughness: 0.55 });

  // Slight realistic height variation
  const scale = 0.94 + (seed % 5) * 0.03;

  const makeLeg = (name: string, x: number) => {
    const p = new THREE.Group();
    p.name = name;
    p.position.set(x, 0.84, 0);
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.072, 0.58, 5, 8), pantsMat);
    leg.position.y = -0.36;
    leg.castShadow = true;
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.09, 0.24), shoeMat);
    shoe.position.set(0, -0.78, 0.05);
    p.add(leg, shoe);
    g.add(p);
    return p;
  };
  const makeArm = (name: string, x: number) => {
    const p = new THREE.Group();
    p.name = name;
    p.position.set(x, 1.44, 0);
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, 0.44, 4, 8), torsoMat);
    arm.position.y = -0.26;
    arm.castShadow = true;
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.048, 8, 8), skinMat);
    hand.position.y = -0.56;
    p.add(arm, hand);
    g.add(p);
    return p;
  };

  makeLeg('legL', -0.1);
  makeLeg('legR', 0.1);
  const armL = makeArm('armL', -0.25);
  const armR = makeArm('armR', 0.25);

  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.175, 0.34, 6, 12), torsoMat);
  torso.scale.set(1.08, 1, 0.72);
  torso.position.y = 1.17;
  torso.castShadow = true;
  g.add(torso);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.068, 0.12, 8), skinMat);
  neck.position.y = 1.48;
  g.add(neck);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.128, 14, 14), skinMat);
  head.position.y = 1.63;
  head.castShadow = true;
  g.add(head);

  if (role === 'staff') {
    const stripeMat = new THREE.MeshBasicMaterial({ color: 0xf4f8ff });
    const s1 = new THREE.Mesh(new THREE.CylinderGeometry(0.195, 0.185, 0.065, 12), stripeMat);
    s1.scale.set(1.05, 1, 0.72);
    s1.position.y = 1.06;
    const s2 = new THREE.Mesh(new THREE.CylinderGeometry(0.192, 0.192, 0.055, 12), stripeMat);
    s2.scale.set(1.05, 1, 0.72);
    s2.position.y = 1.24;
    g.add(s1, s2);

    const hat = new THREE.Mesh(
      new THREE.SphereGeometry(0.145, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.56),
      new THREE.MeshStandardMaterial({ color: 0xffd12e, roughness: 0.36 }),
    );
    hat.position.y = 1.65;
    g.add(hat);

    const wandMat = new THREE.MeshBasicMaterial({ color: 0xff5f24 });
    [armL, armR].forEach((arm) => {
      const wand = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.36, 8), wandMat);
      wand.position.y = -0.74;
      arm.add(wand);
    });
  } else {
    // Natural hair cap
    const hair = new THREE.Mesh(
      new THREE.SphereGeometry(0.132, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.56),
      hairMat,
    );
    hair.position.set(0, 1.65, -0.01);
    g.add(hair);

    if (seed % 3 === 0) {
      // Backpack
      const pack = new THREE.Mesh(
        new THREE.BoxGeometry(0.26, 0.38, 0.14),
        new THREE.MeshStandardMaterial({ color: 0x262e3a, roughness: 0.85 }),
      );
      pack.position.set(0, 1.18, -0.18);
      g.add(pack);
    } else if (seed % 2 === 0) {
      // Rolling suitcase beside passenger
      const suitColors = [0x1c2738, 0x8a2e2e, 0x2f5a78, 0x614e36];
      const sc = new THREE.Mesh(
        new THREE.BoxGeometry(0.26, 0.52, 0.38),
        new THREE.MeshPhysicalMaterial({ color: suitColors[seed % 4], roughness: 0.35, metalness: 0.3, clearcoat: 0.4 }),
      );
      sc.position.set(0.36, 0.27, -0.06);
      sc.castShadow = true;
      const handle = new THREE.Mesh(
        new THREE.BoxGeometry(0.04, 0.4, 0.04),
        new THREE.MeshStandardMaterial({ color: 0xbac2cf, metalness: 0.85, roughness: 0.25 }),
      );
      handle.position.set(0.36, 0.7, -0.06);
      g.add(sc, handle);
    }
  }
  g.scale.setScalar(scale);
  return g;
}

function addContactShadow(group: THREE.Group, w: number, l: number): void {
  const mat = new THREE.MeshBasicMaterial({
    color: 0x05070c,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(w, l), mat);
  plane.rotation.x = -Math.PI / 2;
  plane.position.y = 0.018;
  group.add(plane);
}

/**
 * Detailed low-floor airport passenger shuttle bus with panoramic gasketed glass,
 * mullions, accordion doors, mirrors, bumpers, spoked rims & roof HVAC units.
 */
export function buildAirportBus(accentHex = 0xd98a2b, glowSprite?: THREE.Texture): THREE.Group {
  const g = new THREE.Group();
  addContactShadow(g, 3.25, 10.6);

  const shellMat = new THREE.MeshPhysicalMaterial({
    color: 0xdce2ea,
    roughness: 0.28,
    metalness: 0.26,
    clearcoat: 0.62,
    clearcoatRoughness: 0.16,
  });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x1b2029, roughness: 0.56, metalness: 0.28 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xc8d2de, metalness: 0.9, roughness: 0.22 });
  const accentMat = new THREE.MeshStandardMaterial({ color: accentHex, roughness: 0.36, metalness: 0.22 });

  // Lower chassis skirt
  const skirt = new THREE.Mesh(new THREE.BoxGeometry(2.74, 0.42, 9.75), trimMat);
  skirt.position.y = 0.62;
  g.add(skirt);

  // Main rounded-top bus shell via ExtrudeGeometry along X
  const sideProf = new THREE.Shape();
  sideProf.moveTo(-4.85, 0.62);
  sideProf.lineTo(4.78, 0.62);
  sideProf.quadraticCurveTo(4.95, 1.4, 4.86, 2.75);
  sideProf.quadraticCurveTo(4.82, 2.94, 4.55, 2.94);
  sideProf.lineTo(-4.58, 2.94);
  sideProf.quadraticCurveTo(-4.86, 2.94, -4.88, 2.7);
  sideProf.closePath();

  const shellGeo = new THREE.ExtrudeGeometry(sideProf, {
    depth: 2.76,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.05,
    bevelSegments: 3,
  });
  shellGeo.translate(0, 0, -1.38);
  shellGeo.rotateY(Math.PI / 2);
  const body = new THREE.Mesh(shellGeo, shellMat);
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  // Livery accent band
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.91, 0.34, 9.65), accentMat);
  stripe.position.y = 1.05;
  g.add(stripe);

  // Flush dark panoramic tinted windows + vertical black mullions
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0e1a28,
    roughness: 0.06,
    metalness: 0.3,
    emissive: 0x3b2d18,
    emissiveIntensity: 0.16,
    clearcoat: 1,
  });
  const windows = new THREE.Mesh(new THREE.BoxGeometry(2.90, 1.04, 8.95), glassMat);
  windows.position.y = 2.02;
  g.add(windows);

  // Side window mullions & folding passenger doors
  for (let z = -3.8; z <= 3.8; z += 1.52) {
    const mullion = new THREE.Mesh(new THREE.BoxGeometry(2.92, 1.06, 0.09), trimMat);
    mullion.position.set(0, 2.02, z);
    g.add(mullion);
  }
  [-1.9, 2.2].forEach((dz) => {
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.05, 2.02, 1.15), trimMat);
    door.position.set(1.45, 1.56, dz);
    g.add(door);
  });

  // Front panoramic windshield & destination LED strip
  const wind = new THREE.Mesh(new THREE.BoxGeometry(2.58, 1.18, 0.12), glassMat);
  wind.position.set(0, 1.98, 4.91);
  wind.rotation.x = -0.04;
  const ledStrip = new THREE.Mesh(
    new THREE.BoxGeometry(1.72, 0.18, 0.08),
    new THREE.MeshBasicMaterial({ color: 0xe6a83a }),
  );
  ledStrip.position.set(0, 2.66, 4.89);
  g.add(wind, ledStrip);

  // Front & rear bumpers
  const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(2.88, 0.22, 0.22), trimMat);
  frontBumper.position.set(0, 0.56, 4.92);
  const rearBumper = frontBumper.clone();
  rearBumper.position.z = -4.92;
  g.add(frontBumper, rearBumper);

  // Roof AC pods & vents
  [-2.35, 1.65].forEach((az) => {
    const ac = new THREE.Mesh(
      new THREE.BoxGeometry(1.46, 0.28, 1.85),
      new THREE.MeshStandardMaterial({ color: 0xc2cad4, roughness: 0.56 }),
    );
    ac.position.set(0, 3.06, az);
    const grill = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.06, 1.32), trimMat);
    grill.position.set(0, 3.21, az);
    g.add(ac, grill);
  });

  // Articulated arm side mirrors
  [-1.58, 1.58].forEach((mx) => {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.06, 0.06), trimMat);
    arm.position.set(mx * 0.94, 2.18, 4.58);
    const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.42, 0.14), trimMat);
    mirror.position.set(mx, 2.04, 4.58);
    g.add(arm, mirror);
  });

  // Wheels + deep wheel-well trims + alloy rims
  const wGeo = new THREE.CylinderGeometry(0.46, 0.46, 0.34, 22);
  wGeo.rotateZ(Math.PI / 2);
  const rGeo = new THREE.CylinderGeometry(0.26, 0.26, 0.36, 14);
  rGeo.rotateZ(Math.PI / 2);
  const wMat = new THREE.MeshStandardMaterial({ color: 0x161a20, roughness: 0.88 });
  [
    [-1.36, 0.46, 2.95],
    [1.36, 0.46, 2.95],
    [-1.36, 0.46, -2.95],
    [1.36, 0.46, -2.95],
  ].forEach(([x, y, z]) => {
    const w = new THREE.Mesh(wGeo, wMat);
    w.position.set(x, y, z);
    const rim = new THREE.Mesh(rGeo, chromeMat);
    rim.position.set(x, y, z);
    g.add(w, rim);
  });

  // Headlights, subtle halos & taillights
  [-0.96, 0.96].forEach((x) => {
    const hl = new THREE.Mesh(
      new THREE.BoxGeometry(0.38, 0.16, 0.08),
      new THREE.MeshBasicMaterial({ color: 0xfff3d0 }),
    );
    hl.position.set(x, 0.88, 4.96);
    g.add(hl);
    if (glowSprite) {
      const sp = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: glowSprite,
          color: 0xffe6aa,
          transparent: true,
          opacity: 0.22,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      );
      sp.scale.set(1.1, 1.1, 1);
      sp.position.set(x, 0.88, 5.12);
      g.add(sp);
    }
    const tl = new THREE.Mesh(
      new THREE.BoxGeometry(0.38, 0.16, 0.08),
      new THREE.MeshBasicMaterial({ color: 0xff2b2b }),
    );
    tl.position.set(x, 0.92, -4.96);
    g.add(tl);
  });

  const beacon = new THREE.Mesh(
    new THREE.SphereGeometry(0.14, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xffa629 }),
  );
  beacon.position.set(0, 3.1, 3.85);
  beacon.name = 'beacon';
  g.add(beacon);
  return g;
}

/**
 * Baggage tug tractor towing 2 articulated luggage carts loaded with colorful suitcases.
 */
export function buildBaggageTrain(): THREE.Group {
  const g = new THREE.Group();
  const tugMat = new THREE.MeshPhysicalMaterial({ color: 0xe3b133, roughness: 0.38, metalness: 0.25, clearcoat: 0.4 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x1e222a, roughness: 0.82 });
  const metal = new THREE.MeshStandardMaterial({ color: 0x9aa4b4, metalness: 0.72, roughness: 0.32 });

  const tug = new THREE.Mesh(new THREE.BoxGeometry(1.72, 1.0, 2.95), tugMat);
  tug.position.set(0, 0.8, 3.2);
  tug.castShadow = true;
  const cab = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.92, 1.48), metal);
  cab.position.set(0, 1.66, 3.0);
  const beacon = new THREE.Mesh(
    new THREE.SphereGeometry(0.14, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xff9b1f }),
  );
  beacon.position.set(0, 2.22, 3.0);
  beacon.name = 'beacon';
  g.add(tug, cab, beacon);

  const bagColors = [0x263e61, 0x8c2e2e, 0x355943, 0x6b4f34, 0x433b59];
  [-0.2, -3.55].forEach((cz, idx) => {
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.24, 2.58), metal);
    base.position.set(0, 0.45, cz);
    g.add(base);
    const hitch = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.1, 0.9), dark);
    hitch.position.set(0, 0.42, cz + 1.66);
    g.add(hitch);
    for (let b = 0; b < 6; b++) {
      const bag = new THREE.Mesh(
        new THREE.BoxGeometry(0.62, 0.44, 0.65),
        new THREE.MeshStandardMaterial({ color: bagColors[(b + idx * 2) % bagColors.length], roughness: 0.55 }),
      );
      bag.position.set(b % 2 === 0 ? -0.38 : 0.38, 0.78 + Math.floor(b / 2) * 0.34, cz - 0.55 + (b % 3) * 0.52);
      bag.castShadow = true;
      g.add(bag);
    }
    const wGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.16, 14);
    wGeo.rotateZ(Math.PI / 2);
    [-0.92, 0.92].forEach((wx) => {
      [-0.85, 0.85].forEach((wz) => {
        const w = new THREE.Mesh(wGeo, dark);
        w.position.set(wx, 0.24, cz + wz);
        g.add(w);
      });
    });
  });

  const tw = new THREE.CylinderGeometry(0.32, 0.32, 0.22, 14);
  tw.rotateZ(Math.PI / 2);
  [-0.88, 0.88].forEach((wx) => {
    [2.1, 4.1].forEach((wz) => {
      const w = new THREE.Mesh(tw, dark);
      w.position.set(wx, 0.32, wz);
      g.add(w);
    });
  });
  return g;
}

/**
 * Aviation Jet-A1 Fuel Tanker Truck with chassis rails, tank straps, ladder & cab glazing.
 */
export function buildFuelTanker(): THREE.Group {
  const g = new THREE.Group();
  addContactShadow(g, 2.8, 9.2);
  const cabMat = new THREE.MeshPhysicalMaterial({ color: 0xdce4ee, roughness: 0.3, metalness: 0.2, clearcoat: 0.52 });
  const tankMat = new THREE.MeshStandardMaterial({ color: 0xc2cbd6, metalness: 0.78, roughness: 0.22 });
  const bandMat = new THREE.MeshStandardMaterial({ color: 0xb4382c, roughness: 0.42 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x1a1e24, roughness: 0.82 });
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x0e1a28, roughness: 0.06, metalness: 0.35, clearcoat: 1 });
  const chrome = new THREE.MeshStandardMaterial({ color: 0xc8d2de, metalness: 0.9, roughness: 0.2 });

  const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.32, 8.2), dark);
  chassis.position.set(0, 0.62, 0.2);
  const cab = new THREE.Mesh(new THREE.BoxGeometry(2.3, 1.98, 2.18), cabMat);
  cab.position.set(0, 1.54, 3.15);
  cab.castShadow = true;
  const wind = new THREE.Mesh(new THREE.BoxGeometry(2.08, 0.78, 0.08), glass);
  wind.position.set(0, 1.88, 4.24);
  const grille = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.42, 0.08), dark);
  grille.position.set(0, 1.05, 4.24);
  const tank = new THREE.Mesh(new THREE.CylinderGeometry(1.06, 1.06, 6.2, 26), tankMat);
  tank.rotation.x = Math.PI / 2;
  tank.position.set(0, 1.82, -1.15);
  tank.castShadow = true;
  [-3.2, -1.15, 0.9].forEach((bz) => {
    const band = new THREE.Mesh(new THREE.CylinderGeometry(1.09, 1.09, bz === -1.15 ? 0.58 : 0.14, 24), bz === -1.15 ? bandMat : chrome);
    band.rotation.x = Math.PI / 2;
    band.position.set(0, 1.82, bz);
    g.add(band);
  });
  // Rear service ladder & hose cabinet
  const ladder = new THREE.Mesh(new THREE.BoxGeometry(0.48, 1.5, 0.08), chrome);
  ladder.position.set(0.28, 1.65, -4.3);
  const cabBox = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.65, 0.55), dark);
  cabBox.position.set(0, 0.95, -4.05);

  const wGeo = new THREE.CylinderGeometry(0.44, 0.44, 0.3, 18);
  wGeo.rotateZ(Math.PI / 2);
  const rGeo = new THREE.CylinderGeometry(0.23, 0.23, 0.32, 12);
  rGeo.rotateZ(Math.PI / 2);
  [-1.08, 1.08].forEach((wx) => {
    [2.85, -0.35, -2.75].forEach((wz) => {
      const w = new THREE.Mesh(wGeo, dark);
      w.position.set(wx, 0.44, wz);
      const r = new THREE.Mesh(rGeo, chrome);
      r.position.set(wx, 0.44, wz);
      g.add(w, r);
    });
  });
  g.add(chassis, cab, wind, grille, tank, ladder, cabBox);
  return g;
}

/**
 * Airline Catering High-Lift Truck with scissor-lift frame, glazed cab & rear roll-up door.
 */
export function buildCateringTruck(accentHex = 0x2665b8): THREE.Group {
  const g = new THREE.Group();
  addContactShadow(g, 2.75, 8.6);
  const white = new THREE.MeshPhysicalMaterial({ color: 0xe0e6ee, roughness: 0.34, clearcoat: 0.42 });
  const accent = new THREE.MeshStandardMaterial({ color: accentHex, roughness: 0.42 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x1a1e24, roughness: 0.82 });
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x0e1a28, roughness: 0.06, metalness: 0.35, clearcoat: 1 });
  const chrome = new THREE.MeshStandardMaterial({ color: 0xc2ccd8, metalness: 0.88, roughness: 0.22 });

  const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.3, 7.6), dark);
  chassis.position.set(0, 0.62, 0.15);
  const scissor = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.55, 3.8), dark);
  scissor.position.set(0, 1.0, -1.0);
  const cab = new THREE.Mesh(new THREE.BoxGeometry(2.22, 1.88, 2.1), white);
  cab.position.set(0, 1.38, 2.8);
  const wind = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.72, 0.08), glass);
  wind.position.set(0, 1.66, 3.86);
  const box = new THREE.Mesh(new THREE.BoxGeometry(2.44, 2.48, 5.42), white);
  box.position.set(0, 2.38, -1.0);
  box.castShadow = true;
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.48, 0.42, 5.46), accent);
  stripe.position.set(0, 1.78, -1.0);
  const rollDoor = new THREE.Mesh(new THREE.BoxGeometry(1.88, 1.95, 0.06), chrome);
  rollDoor.position.set(0, 2.32, -3.72);

  const wGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.28, 18);
  wGeo.rotateZ(Math.PI / 2);
  const rGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.3, 12);
  rGeo.rotateZ(Math.PI / 2);
  [-1.06, 1.06].forEach((wx) => {
    [2.6, -2.4].forEach((wz) => {
      const w = new THREE.Mesh(wGeo, dark);
      w.position.set(wx, 0.42, wz);
      const r = new THREE.Mesh(rGeo, chrome);
      r.position.set(wx, 0.42, wz);
      g.add(w, r);
    });
  });
  g.add(chassis, scissor, cab, wind, box, stripe, rollDoor);
  return g;
}

/**
 * Sculpted AAA-quality modern winter SUV using an extruded aerodynamic side silhouette.
 */
export function buildCar(): THREE.Group {
  const g = new THREE.Group();
  const paint = new THREE.MeshPhysicalMaterial({
    color: 0x1a2c44,
    metalness: 0.84,
    roughness: 0.16,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
  });
  const glass = new THREE.MeshPhysicalMaterial({
    color: 0x091322,
    roughness: 0.05,
    metalness: 0.2,
    clearcoat: 1.0,
  });
  const dark = new THREE.MeshStandardMaterial({ color: 0x1a1e25, roughness: 0.78 });
  const rim = new THREE.MeshStandardMaterial({ color: 0xd0d8e4, metalness: 0.94, roughness: 0.18 });

  // Sculpted side profile (X = length along Z, Y = height)
  const prof = new THREE.Shape();
  prof.moveTo(-2.32, 0.36);
  prof.lineTo(-2.36, 1.12);
  prof.lineTo(-2.12, 1.62);
  prof.lineTo(-1.82, 1.72);
  prof.lineTo(0.42, 1.72);
  prof.lineTo(1.18, 1.16);
  prof.lineTo(2.15, 0.98);
  prof.lineTo(2.38, 0.76);
  prof.lineTo(2.34, 0.36);
  prof.closePath();

  const bodyGeo = new THREE.ExtrudeGeometry(prof, {
    depth: 1.9,
    bevelEnabled: true,
    bevelThickness: 0.12,
    bevelSize: 0.08,
    bevelSegments: 4,
  });
  bodyGeo.translate(0, 0, -0.95);
  bodyGeo.rotateY(Math.PI / 2);
  const body = new THREE.Mesh(bodyGeo, paint);
  body.castShadow = true;
  g.add(body);

  // Flush dark cabin glass strip
  const winBox = new THREE.Mesh(new THREE.BoxGeometry(2.04, 0.46, 2.38), glass);
  winBox.position.set(0, 1.41, -0.26);
  g.add(winBox);

  // Roof rails
  [-0.78, 0.78].forEach((rx) => {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 1.95), rim);
    rail.position.set(rx, 1.82, -0.58);
    g.add(rail);
  });

  // Wheels + multi-spoke alloy rims
  const wGeo = new THREE.CylinderGeometry(0.4, 0.4, 0.28, 24);
  wGeo.rotateZ(Math.PI / 2);
  const rGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.3, 14);
  rGeo.rotateZ(Math.PI / 2);
  [
    [-0.98, 0.4, 1.48],
    [0.98, 0.4, 1.48],
    [-0.98, 0.4, -1.48],
    [0.98, 0.4, -1.48],
  ].forEach(([x, y, z]) => {
    const w = new THREE.Mesh(wGeo, dark);
    w.position.set(x, y, z);
    const r = new THREE.Mesh(rGeo, rim);
    r.position.set(x, y, z);
    g.add(w, r);
  });

  // LED headlights + volumetric light cones
  [-0.68, 0.68].forEach((x) => {
    const hl = new THREE.Mesh(
      new THREE.BoxGeometry(0.36, 0.14, 0.08),
      new THREE.MeshBasicMaterial({ color: 0xfff7e0 }),
    );
    hl.position.set(x, 0.86, 2.42);
    g.add(hl);
    const beam = new THREE.Mesh(
      new THREE.ConeGeometry(2.8, 22, 20, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0xfff2d2,
        transparent: true,
        opacity: 0.08,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    beam.rotation.x = -Math.PI / 2 + 0.06;
    beam.position.set(x, 0.56, 13.4);
    g.add(beam);
  });
  // Full-width modern LED taillight bar + mirrors + front grille + contact shadow
  const tailBar = new THREE.Mesh(
    new THREE.BoxGeometry(1.78, 0.1, 0.08),
    new THREE.MeshBasicMaterial({ color: 0xff2626 }),
  );
  tailBar.position.set(0, 1.02, -2.42);
  const grille = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.28, 0.08), dark);
  grille.position.set(0, 0.72, 2.42);
  [-1.08, 1.08].forEach((mx) => {
    const mir = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.13, 0.16), paint);
    mir.position.set(mx, 1.24, 0.78);
    g.add(mir);
  });
  addContactShadow(g, 2.35, 5.2);
  g.add(tailBar, grille);
  return g;
}

/**
 * Natural snow-dusted conifer built from a fissured bark trunk and tiered radial
 * alpha-cutout pine bough cards (zero plastic cones).
 */
export function buildSnowPine(scale = 1, tex?: TextureBundle3D): THREE.Group {
  const g = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({
    color: 0x4b3828,
    map: tex?.treeBark,
    bumpMap: tex?.treeBarkBump,
    bumpScale: 0.06,
    roughness: 0.94,
  });
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.24, 6.2, 8), trunkMat);
  trunk.position.y = 3.1;
  trunk.castShadow = true;
  g.add(trunk);

  const boughMat = tex
    ? new THREE.MeshStandardMaterial({
        map: tex.pineNeedle,
        alphaTest: 0.34,
        side: THREE.DoubleSide,
        roughness: 0.88,
        color: new THREE.Color().setHSL(0.32 + (Math.random() - 0.5) * 0.05, 0.16, 0.86),
      })
    : new THREE.MeshStandardMaterial({ color: 0x1f3626, roughness: 0.9 });

  const tiers = [
    { y: 1.9, r: 2.3, cards: 5 },
    { y: 3.1, r: 1.9, cards: 5 },
    { y: 4.25, r: 1.48, cards: 4 },
    { y: 5.25, r: 1.05, cards: 4 },
    { y: 6.1, r: 0.68, cards: 3 },
  ];
  tiers.forEach((tier, ti) => {
    for (let c = 0; c < tier.cards; c++) {
      const ang = (c / tier.cards) * Math.PI * 2 + ti * 0.65 + (Math.random() - 0.5) * 0.25;
      const card = new THREE.Mesh(new THREE.PlaneGeometry(tier.r * 1.45, tier.r * 1.45), boughMat);
      card.position.set(Math.cos(ang) * tier.r * 0.32, tier.y, Math.sin(ang) * tier.r * 0.32);
      card.rotation.order = 'YXZ';
      card.rotation.y = -ang + Math.PI / 2;
      card.rotation.x = 0.72 + Math.random() * 0.24;
      card.castShadow = true;
      g.add(card);
    }
  });
  const topCard = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.5), boughMat);
  topCard.position.y = 6.7;
  topCard.rotation.y = Math.random() * Math.PI;
  g.add(topCard);

  g.scale.setScalar(scale * (0.92 + Math.random() * 0.18));
  g.rotation.y = Math.random() * Math.PI * 2;
  return g;
}

/**
 * Natural broadleaf tree with curved fissured bark trunk, diverging woody limbs,
 * and layered crossed alpha-cutout botanical leaf-sprig cards (zero blobs).
 */
export function buildBroadleafTree(scale = 1, tex?: TextureBundle3D): THREE.Group {
  const g = new THREE.Group();
  const barkMat = new THREE.MeshStandardMaterial({
    color: 0x5c4734,
    map: tex?.treeBark,
    bumpMap: tex?.treeBarkBump,
    bumpScale: 0.08,
    roughness: 0.94,
  });

  // Slightly bowed natural trunk
  const leanX = (Math.random() - 0.5) * 0.45;
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.29, 3.0, 9), barkMat);
  trunk.position.set(leanX * 0.3, 1.5, 0);
  trunk.rotation.z = leanX * 0.18;
  trunk.castShadow = true;
  g.add(trunk);

  const tint = new THREE.Color().setHSL(0.24 + (Math.random() - 0.5) * 0.07, 0.22 + Math.random() * 0.1, 0.78 + Math.random() * 0.18);
  const leafMat = tex
    ? new THREE.MeshStandardMaterial({
        map: tex.leafCluster,
        alphaTest: 0.38,
        side: THREE.DoubleSide,
        roughness: 0.86,
        color: tint,
      })
    : new THREE.MeshStandardMaterial({ color: tint, roughness: 0.9 });

  const branchCount = 4 + Math.floor(Math.random() * 2);
  for (let b = 0; b < branchCount; b++) {
    const ang = (b / branchCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.45;
    const len = 1.65 + Math.random() * 0.75;
    const limb = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.095, len, 6), barkMat);
    limb.position.set(Math.cos(ang) * len * 0.28, 2.75 + Math.random() * 0.45, Math.sin(ang) * len * 0.28);
    limb.rotation.order = 'YXZ';
    limb.rotation.y = -ang;
    limb.rotation.z = -(0.52 + Math.random() * 0.32);
    limb.castShadow = true;
    g.add(limb);

    // Crossed botanical leaf-sprig cluster at each branch tip
    const tipX = Math.cos(ang) * (len * 0.62);
    const tipY = 3.45 + Math.random() * 0.7;
    const tipZ = Math.sin(ang) * (len * 0.62);
    const cardSize = 2.55 + Math.random() * 1.1;
    for (let k = 0; k < 3; k++) {
      const card = new THREE.Mesh(new THREE.PlaneGeometry(cardSize, cardSize * 0.92), leafMat);
      card.position.set(tipX, tipY, tipZ);
      card.rotation.set((Math.random() - 0.5) * 0.6, (k * Math.PI) / 3 + ang, (Math.random() - 0.5) * 0.4);
      card.castShadow = true;
      g.add(card);
    }
  }
  // Upper crown leaf cards
  for (let k = 0; k < 3; k++) {
    const card = new THREE.Mesh(new THREE.PlaneGeometry(2.9, 2.6), leafMat);
    card.position.set(0, 4.45 + (Math.random() - 0.5) * 0.4, 0);
    card.rotation.set((Math.random() - 0.5) * 0.4, (k * Math.PI) / 3, 0);
    card.castShadow = true;
    g.add(card);
  }

  g.scale.setScalar(scale * (0.9 + Math.random() * 0.22));
  g.rotation.y = Math.random() * Math.PI * 2;
  return g;
}

/**
 * Natural wild roadside vegetation grass cluster (crossed alpha-cutout tufts).
 */
export function buildGrassCluster(tex: TextureBundle3D, scale = 1): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    map: tex.grassTuft,
    alphaTest: 0.34,
    side: THREE.DoubleSide,
    roughness: 0.94,
    color: new THREE.Color().setHSL(0.22 + (Math.random() - 0.5) * 0.08, 0.24, 0.78 + Math.random() * 0.16),
  });
  for (let i = 0; i < 3; i++) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.1), mat);
    p.position.y = 0.52;
    p.rotation.y = (i * Math.PI) / 3 + Math.random() * 0.2;
    g.add(p);
  }
  g.scale.setScalar(scale);
  return g;
}

/**
 * Distinct architectural house builder with 3 real-world styles:
 * - 0: Colonial Gable (clapboard siding, front porch columns, shutters, pitched shingled roof)
 * - 1: Modern Contemporary (stucco + timber accent, flat parapet, glass balcony, garage)
 * - 2: Craftsman Bungalow (cut stone base, dormer, timber porch beams, shingled roof)
 */
export function buildHouse(tex: TextureBundle3D, large = false, styleIndex = 0): THREE.Group {
  const g = new THREE.Group();
  const style = styleIndex % 3;
  const w = large ? 12.2 : 7.6;
  const h = large ? 5.6 : 4.1;
  const d = large ? 8.8 : 6.0;

  const shingleMat = new THREE.MeshStandardMaterial({
    color: 0xd8dee6,
    map: tex.roofShingle,
    bumpMap: tex.roofShingleBump,
    bumpScale: 0.05,
    roughness: 0.84,
  });
  const snowRoofMat = new THREE.MeshStandardMaterial({
    color: 0xdfe8f3,
    bumpMap: tex.snowBump,
    bumpScale: 0.05,
    roughness: 0.78,
  });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0xe6e4df, roughness: 0.6 });
  const darkTrim = new THREE.MeshStandardMaterial({ color: 0x262c36, roughness: 0.52, metalness: 0.35 });
  const stoneMat = new THREE.MeshStandardMaterial({
    map: tex.stoneWall,
    bumpMap: tex.stoneBump,
    bumpScale: 0.07,
    roughness: 0.88,
  });
  const doorMat = new THREE.MeshStandardMaterial({
    map: tex.woodDoor,
    bumpMap: tex.woodDoorBump,
    bumpScale: 0.04,
    roughness: 0.48,
  });
  const winMat = new THREE.MeshStandardMaterial({
    map: tex.houseWindow,
    emissive: 0xdca048,
    emissiveIntensity: 0.24,
    roughness: 0.14,
    metalness: 0.2,
  });

  if (style === 1) {
    // --- MODERN CONTEMPORARY ---
    const wallMat = new THREE.MeshStandardMaterial({
      color: 0xc8c3ba,
      map: tex.stuccoWall,
      bumpMap: tex.stuccoBump,
      bumpScale: 0.04,
      roughness: 0.82,
    });
    const lower = new THREE.Mesh(new THREE.BoxGeometry(w, h * 0.52, d), wallMat);
    lower.position.y = h * 0.26;
    lower.castShadow = true;
    lower.receiveShadow = true;
    const upper = new THREE.Mesh(new THREE.BoxGeometry(w * 0.86, h * 0.5, d * 0.92), new THREE.MeshStandardMaterial({ color: 0x5c6470, map: tex.stuccoWall, roughness: 0.78 }));
    upper.position.set(-w * 0.05, h * 0.76, -0.2);
    upper.castShadow = true;
    const parapet = new THREE.Mesh(new THREE.BoxGeometry(w * 0.92, 0.28, d + 0.5), darkTrim);
    parapet.position.set(-w * 0.05, h * 1.03, -0.1);
    const roofSnow = new THREE.Mesh(new THREE.BoxGeometry(w * 0.88, 0.14, d + 0.2), snowRoofMat);
    roofSnow.position.set(-w * 0.05, h * 1.2, -0.1);
    // Warm cedar wood-slat accent panel beside entry
    const wood = new THREE.Mesh(new THREE.BoxGeometry(1.9, h * 0.5, 0.16), doorMat);
    wood.position.set(w * 0.24, h * 0.25, d / 2 + 0.06);
    // Glass balcony railing
    const balcDeck = new THREE.Mesh(new THREE.BoxGeometry(w * 0.42, 0.18, 1.5), darkTrim);
    balcDeck.position.set(w * 0.16, h * 0.52, d / 2 + 0.6);
    const rail = new THREE.Mesh(
      new THREE.BoxGeometry(w * 0.42, 0.75, 0.06),
      new THREE.MeshPhysicalMaterial({ color: 0x8fb4d8, transparent: true, opacity: 0.42, roughness: 0.08, clearcoat: 1 }),
    );
    rail.position.set(w * 0.16, h * 0.64, d / 2 + 1.3);
    // Garage door
    const garage = new THREE.Mesh(new THREE.BoxGeometry(w * 0.34, h * 0.38, 0.12), trimMat);
    garage.position.set(-w * 0.26, h * 0.19, d / 2 + 0.04);
    g.add(lower, upper, parapet, roofSnow, wood, balcDeck, rail, garage);
  } else {
    // --- COLONIAL GABLE (0) or CRAFTSMAN BUNGALOW (2) ---
    const isCraftsman = style === 2;
    const sidingColors = [0xbac6d4, 0xc9c0b0, 0x9aa9b4];
    const bodyMat = new THREE.MeshStandardMaterial({
      color: isCraftsman ? 0xb4ab9b : sidingColors[style % sidingColors.length],
      map: tex.sidingWall,
      bumpMap: tex.sidingBump,
      bumpScale: 0.055,
      roughness: 0.8,
    });
    const base = new THREE.Mesh(new THREE.BoxGeometry(w, isCraftsman ? 1.4 : 0.55, d), stoneMat);
    base.position.y = isCraftsman ? 0.7 : 0.275;
    base.receiveShadow = true;
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), bodyMat);
    body.position.y = h / 2 + 0.12;
    body.castShadow = true;
    body.receiveShadow = true;

    // Extruded pitched gable roof (authentic triangle prism instead of pyramid cone!)
    const roofShape = new THREE.Shape();
    const rHalfW = w * 0.56;
    const rH = large ? 3.2 : 2.3;
    roofShape.moveTo(-rHalfW, 0);
    roofShape.lineTo(0, rH);
    roofShape.lineTo(rHalfW, 0);
    roofShape.closePath();
    const roofGeo = new THREE.ExtrudeGeometry(roofShape, {
      depth: d + 1.0,
      bevelEnabled: false,
    });
    roofGeo.translate(0, 0, -(d + 1.0) / 2);
    const roof = new THREE.Mesh(roofGeo, large ? snowRoofMat : shingleMat);
    roof.position.y = h + 0.08;
    roof.castShadow = true;
    g.add(base, body, roof);

    // Front covered porch with steps & columns
    const porchD = 2.0;
    const porchDeck = new THREE.Mesh(new THREE.BoxGeometry(w * 0.76, 0.28, porchD), stoneMat);
    porchDeck.position.set(0, 0.14, d / 2 + porchD / 2 - 0.1);
    const porchRoof = new THREE.Mesh(new THREE.BoxGeometry(w * 0.78, 0.22, porchD + 0.2), shingleMat);
    porchRoof.position.set(0, h * 0.56, d / 2 + porchD / 2 - 0.1);
    g.add(porchDeck, porchRoof);
    [-w * 0.34, -w * 0.12, w * 0.12, w * 0.34].forEach((cx) => {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.22, h * 0.52, 0.22), isCraftsman ? stoneMat : trimMat);
      col.position.set(cx, h * 0.28, d / 2 + porchD - 0.26);
      g.add(col);
    });

    // Chimney
    const chim = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, rH + 1.8, 0.95),
      new THREE.MeshStandardMaterial({ map: tex.nepaliBrick, bumpMap: tex.nepaliBrickBump, bumpScale: 0.03, roughness: 0.9 }),
    );
    chim.position.set(w * 0.28, h + rH * 0.45, -d * 0.18);
    chim.castShadow = true;
    g.add(chim);

    // Dormer window on Craftsman style
    if (isCraftsman) {
      const dormer = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.4, 2.0), bodyMat);
      dormer.position.set(0, h + 1.35, d * 0.22);
      const dw = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.9), winMat);
      dw.position.set(0, h + 1.38, d * 0.22 + 1.02);
      g.add(dormer, dw);
    }
  }

  // Front entry door + framed windows on front facade
  const entry = new THREE.Mesh(new THREE.BoxGeometry(1.12, 2.2, 0.14), doorMat);
  entry.position.set(style === 1 ? w * 0.24 : 0, 1.25, d / 2 + 0.06);
  const frame = new THREE.Mesh(new THREE.BoxGeometry(1.32, 2.38, 0.08), trimMat);
  frame.position.set(entry.position.x, 1.28, d / 2 + 0.03);
  g.add(frame, entry);

  const winPos = large ? [-3.8, 3.8] : [-2.35, 2.35];
  winPos.forEach((wx) => {
    const f = new THREE.Mesh(new THREE.BoxGeometry(1.42, 1.46, 0.1), trimMat);
    f.position.set(wx, h * 0.44, d / 2 + 0.03);
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(1.18, 1.24), winMat);
    pane.position.set(wx, h * 0.44, d / 2 + 0.09);
    g.add(f, pane);
    if (style === 0) {
      // Colonial shutters
      [-0.86, 0.86].forEach((sx) => {
        const shutter = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.46, 0.08), darkTrim);
        shutter.position.set(wx + sx, h * 0.44, d / 2 + 0.05);
        g.add(shutter);
      });
    }
    if (large) {
      const pane2 = pane.clone();
      pane2.position.y = h * 0.78;
      const f2 = f.clone();
      f2.position.y = h * 0.78;
      g.add(f2, pane2);
    }
  });

  if (large) {
    const bulbGeo = new THREE.SphereGeometry(0.09, 6, 6);
    const bulbMat = new THREE.MeshBasicMaterial({ color: 0xffd782 });
    for (let i = 0; i < 16; i++) {
      const b = new THREE.Mesh(bulbGeo, bulbMat);
      b.position.set(THREE.MathUtils.lerp(-w * 0.46, w * 0.46, i / 15), h + 0.06, d / 2 + 0.18);
      g.add(b);
    }
  }
  return g;
}

/**
 * Realistic multi-story commercial building (hotel, restaurant, shop, plaza)
 * with storefront glass arcade, recessed entry, awnings, balconies, rooftop HVAC & wall sign.
 */
export function buildCommercialBuilding(
  tex: TextureBundle3D,
  kind: 'hotel' | 'restaurant' | 'shop',
  signTex: THREE.CanvasTexture,
  accentHex = 0x3b4e66,
  floors?: number,
): THREE.Group {
  const g = new THREE.Group();
  const numFloors = floors ?? (kind === 'hotel' ? 5 : kind === 'restaurant' ? 2 : 2);
  const w = kind === 'hotel' ? 22 : kind === 'restaurant' ? 14.5 : 16;
  const d = kind === 'hotel' ? 13 : 11;
  const floorH = 3.2;
  const h = numFloors * floorH + 1.0;

  const facadeMat =
    kind === 'hotel'
      ? new THREE.MeshStandardMaterial({
          color: 0xd0d4da,
          map: tex.stuccoWall,
          bumpMap: tex.stuccoBump,
          bumpScale: 0.05,
          roughness: 0.78,
        })
      : kind === 'restaurant'
        ? new THREE.MeshStandardMaterial({
            map: tex.nepaliBrick,
            bumpMap: tex.nepaliBrickBump,
            bumpScale: 0.06,
            roughness: 0.82,
          })
        : new THREE.MeshStandardMaterial({
            color: 0xbec5cc,
            map: tex.stoneWall,
            bumpMap: tex.stoneBump,
            bumpScale: 0.06,
            roughness: 0.84,
          });

  const trimMat = new THREE.MeshStandardMaterial({ color: 0x262c36, roughness: 0.56, metalness: 0.35 });
  const awningMat = new THREE.MeshStandardMaterial({ color: accentHex, roughness: 0.78 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x162438,
    roughness: 0.08,
    metalness: 0.32,
    emissive: 0x8a6432,
    emissiveIntensity: 0.22,
    clearcoat: 0.9,
  });

  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), facadeMat);
  body.position.y = h / 2;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  // Parapet coping cornice
  const cornice = new THREE.Mesh(new THREE.BoxGeometry(w + 0.6, 0.45, d + 0.6), trimMat);
  cornice.position.y = h + 0.22;
  g.add(cornice);

  // Ground-floor glass storefront arcade + awning
  const storefront = new THREE.Mesh(new THREE.BoxGeometry(w * 0.84, 2.75, 0.14), glassMat);
  storefront.position.set(0, 1.48, d / 2 + 0.05);
  const awning = new THREE.Mesh(new THREE.BoxGeometry(w * 0.88, 0.18, 1.6), awningMat);
  awning.position.set(0, 3.05, d / 2 + 0.75);
  awning.rotation.x = 0.22;
  g.add(storefront, awning);

  // Storefront mullions & central entry door
  for (let x = -w * 0.38; x <= w * 0.38; x += 2.8) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.8, 0.22), trimMat);
    m.position.set(x, 1.48, d / 2 + 0.08);
    g.add(m);
  }

  // Upper floor windows & subtle hotel balconies
  const cols = kind === 'hotel' ? 6 : 4;
  for (let f = 1; f < numFloors; f++) {
    const wy = f * floorH + 1.8;
    for (let c = 0; c < cols; c++) {
      const wx = THREE.MathUtils.lerp(-w * 0.38, w * 0.38, c / (cols - 1));
      const frame = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.6, 0.12), trimMat);
      frame.position.set(wx, wy, d / 2 + 0.04);
      const pane = new THREE.Mesh(new THREE.PlaneGeometry(1.66, 1.38), glassMat);
      pane.position.set(wx, wy, d / 2 + 0.11);
      g.add(frame, pane);

      if (kind === 'hotel' && (c + f) % 2 === 0) {
        const balc = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.14, 0.9), trimMat);
        balc.position.set(wx, wy - 0.85, d / 2 + 0.45);
        const rail = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.65, 0.06), glassMat);
        rail.position.set(wx, wy - 0.48, d / 2 + 0.86);
        g.add(balc, rail);
      }
    }
  }

  // Wall-mounted building signage plaque (realistic scale, never oversized!)
  const signW = kind === 'hotel' ? 9.6 : 7.8;
  const signH = signW * 0.24;
  const signBack = new THREE.Mesh(new THREE.BoxGeometry(signW + 0.3, signH + 0.3, 0.18), trimMat);
  const signY = kind === 'hotel' ? h - 1.55 : 4.2;
  signBack.position.set(0, signY, d / 2 + 0.18);
  const signFace = new THREE.Mesh(
    new THREE.PlaneGeometry(signW, signH),
    new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.42, metalness: 0.15 }),
  );
  signFace.position.set(0, signY, d / 2 + 0.28);
  g.add(signBack, signFace);

  // Rooftop HVAC units & elevator penthouse for hotel
  const hvac = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.25, 2.2), new THREE.MeshStandardMaterial({ color: 0x8e96a2, roughness: 0.6, metalness: 0.4 }));
  hvac.position.set(-w * 0.24, h + 0.62, -1.2);
  g.add(hvac);
  if (kind === 'hotel') {
    const pent = new THREE.Mesh(new THREE.BoxGeometry(4.4, 2.4, 3.8), trimMat);
    pent.position.set(w * 0.26, h + 1.2, -1.5);
    g.add(pent);
  }

  return g;
}

/**
 * High-resolution ridged multi-octave FBM alpine mountain range (Himalayas).
 */
export function buildHimalayas(width = 640, depth = 220, peakHeight = 96): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(width, depth, 180, 64);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  const rock = new THREE.Color(0x283145);
  const granite = new THREE.Color(0x4b5364);
  const snow = new THREE.Color(0xf2f6ff);
  const alpine = new THREE.Color(0xf7c29e);
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const fade = Math.sin(((z + depth / 2) / depth) * Math.PI);
    const n1 = 1 - Math.abs(Math.sin(x * 0.019 + 0.3) * Math.cos(z * 0.018));
    const n2 = 1 - Math.abs(Math.sin(x * 0.052 - z * 0.032 + 1.1));
    const n3 = Math.abs(Math.sin(x * 0.11 + z * 0.092));
    const n4 = Math.abs(Math.cos(x * 0.21 - z * 0.18));
    const ridge = n1 * 0.56 + n2 * 0.26 + n3 * 0.12 + n4 * 0.06;
    const h = Math.pow(ridge, 1.45) * peakHeight * fade;
    pos.setY(i, h);

    const gf = THREE.MathUtils.smoothstep(h, peakHeight * 0.14, peakHeight * 0.34);
    const sf = THREE.MathUtils.smoothstep(h, peakHeight * 0.32, peakHeight * 0.56);
    tmp.copy(rock).lerp(granite, gf).lerp(snow, sf);
    if (sf > 0.38) tmp.lerp(alpine, (sf - 0.38) * 0.35);
    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return new THREE.Mesh(
    geo,
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, metalness: 0.04 }),
  );
}

/**
 * Multi-puff volumetric cloud clusters with sunlit upper crown & softer shadowed base.
 */
export function buildClouds(
  tex: TextureBundle3D,
  count: number,
  spreadX: number,
  spreadZ: number,
  yMin: number,
  yMax: number,
  tintTop: number,
  tintBase: number,
  opacity = 0.56,
): THREE.Group {
  const g = new THREE.Group();
  const topMat = new THREE.SpriteMaterial({
    map: tex.cloudPuff,
    color: tintTop,
    transparent: true,
    opacity,
    depthWrite: false,
  });
  const baseMat = new THREE.SpriteMaterial({
    map: tex.cloudPuff,
    color: tintBase,
    transparent: true,
    opacity: opacity * 0.72,
    depthWrite: false,
  });
  for (let i = 0; i < count; i++) {
    const cluster = new THREE.Group();
    const cx = (Math.random() - 0.5) * spreadX;
    const cy = THREE.MathUtils.lerp(yMin, yMax, Math.random());
    const cz = (Math.random() - 0.5) * spreadZ;
    cluster.position.set(cx, cy, cz);

    const sx = 36 + Math.random() * 52;
    const top = new THREE.Sprite(topMat);
    top.scale.set(sx, sx * 0.44, 1);
    top.position.y = sx * 0.04;
    const base = new THREE.Sprite(baseMat);
    base.scale.set(sx * 1.12, sx * 0.34, 1);
    base.position.set((Math.random() - 0.5) * 4, -sx * 0.06, -1);
    cluster.add(base, top);
    g.add(cluster);
  }
  return g;
}

export function buildDatePalm(scale = 1, tex?: TextureBundle3D): THREE.Group {
  const g = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({
    color: 0x6b533b,
    map: tex?.treeBark,
    bumpMap: tex?.treeBarkBump,
    bumpScale: 0.08,
    roughness: 0.94,
  });
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.28, 2.2, 0.08),
    new THREE.Vector3(0.12, 4.6, -0.05),
    new THREE.Vector3(-0.08, 6.2, 0),
  ]);
  const trunk = new THREE.Mesh(new THREE.TubeGeometry(curve, 12, 0.22, 8, false), trunkMat);
  trunk.castShadow = true;
  g.add(trunk);

  const frondMat = tex
    ? new THREE.MeshStandardMaterial({
        map: tex.palmFrond,
        alphaTest: 0.3,
        side: THREE.DoubleSide,
        roughness: 0.85,
      })
    : new THREE.MeshStandardMaterial({ color: 0x3b632d, roughness: 0.85, side: THREE.DoubleSide });

  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + (Math.random() - 0.5) * 0.2;
    const frond = new THREE.Mesh(new THREE.PlaneGeometry(1.35, 3.8, 1, 4), frondMat);
    const pos = frond.geometry.attributes.position as THREE.BufferAttribute;
    for (let v = 0; v < pos.count; v++) {
      const y = pos.getY(v);
      const t = (y + 1.9) / 3.8;
      pos.setZ(v, -t * t * 1.15);
    }
    frond.geometry.computeVertexNormals();
    frond.position.set(-0.08 + Math.cos(a) * 0.9, 6.1, Math.sin(a) * 0.9);
    frond.rotation.order = 'YXZ';
    frond.rotation.y = -a + Math.PI / 2;
    frond.rotation.x = 1.05 + (i % 2) * 0.28;
    frond.castShadow = true;
    g.add(frond);
  }
  g.scale.setScalar(scale * (0.9 + Math.random() * 0.2));
  return g;
}

export function buildCargoHangar(tex: TextureBundle3D, scale = 1): THREE.Group {
  const g = new THREE.Group();
  const wallMat = new THREE.MeshStandardMaterial({
    map: tex.hangarWall,
    roughness: 0.58,
    metalness: 0.32,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    color: 0x626e7e,
    roughness: 0.5,
    metalness: 0.45,
  });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x2a323e, roughness: 0.52, metalness: 0.4 });
  const base = new THREE.Mesh(new THREE.BoxGeometry(28, 10.6, 22), wallMat);
  base.position.y = 5.3;
  base.castShadow = true;
  base.receiveShadow = true;
  const roof = new THREE.Mesh(
    new THREE.CylinderGeometry(11.4, 11.4, 28.4, 22, 1, false, 0, Math.PI),
    roofMat,
  );
  roof.rotation.z = Math.PI / 2;
  roof.scale.set(1, 0.35, 1);
  roof.position.y = 10.6;
  roof.castShadow = true;

  // Steel buttress columns & recessed rolling cargo door frame
  [-13.8, -6.8, 6.8, 13.8].forEach((cx) => {
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.55, 10.6, 0.55), trimMat);
    col.position.set(cx, 5.3, 11.15);
    g.add(col);
  });
  const doorHeader = new THREE.Mesh(new THREE.BoxGeometry(12.2, 0.48, 0.65), trimMat);
  doorHeader.position.set(0, 7.6, 11.15);
  const sign = new THREE.Mesh(
    new THREE.PlaneGeometry(8.2, 2.05),
    new THREE.MeshStandardMaterial({ map: tex.shopSigns.airCargo, roughness: 0.45 }),
  );
  sign.position.set(0, 9.25, 11.12);
  // Roof ventilation turbines
  [-7, 0, 7].forEach((vx) => {
    const vent = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.75, 10), trimMat);
    vent.position.set(vx, 14.5, 0);
    g.add(vent);
  });
  g.add(base, roof, doorHeader, sign);
  g.scale.setScalar(scale);
  return g;
}

export function buildFuelFarm(): THREE.Group {
  const g = new THREE.Group();
  const tankMat = new THREE.MeshStandardMaterial({ color: 0xcdd5e0, roughness: 0.42, metalness: 0.22 });
  const bandMat = new THREE.MeshStandardMaterial({ color: 0xd98a2b, roughness: 0.45 });
  [
    [-8, 0],
    [0, 0],
    [8, 0],
    [-4, -8.5],
    [4, -8.5],
  ].forEach(([x, z]) => {
    const t = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.2, 6.4, 20), tankMat);
    t.position.set(x, 3.2, z);
    t.castShadow = true;
    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(3.26, 3.26, 0.55, 20),
      bandMat,
    );
    cap.position.set(x, 5.4, z);
    g.add(t, cap);
  });
  return g;
}

export function buildRadome(): THREE.Group {
  const g = new THREE.Group();
  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(2.2, 2.8, 7.5, 14),
    new THREE.MeshStandardMaterial({ color: 0xc2cad6, roughness: 0.65 }),
  );
  base.position.y = 3.75;
  base.castShadow = true;
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(3.4, 20, 16),
    new THREE.MeshStandardMaterial({ color: 0xdde4ee, roughness: 0.42, metalness: 0.1 }),
  );
  dome.position.y = 9.4;
  dome.castShadow = true;
  g.add(base, dome);
  return g;
}

export function buildWindsock(tex: TextureBundle3D): { group: THREE.Group; sock: THREE.Mesh } {
  const group = new THREE.Group();
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.1, 0.14, 7.8, 8),
    new THREE.MeshStandardMaterial({ color: 0xdfe5ee, metalness: 0.6, roughness: 0.35 }),
  );
  pole.position.y = 3.9;
  const sock = new THREE.Mesh(
    new THREE.ConeGeometry(0.55, 3.4, 14, 1, true),
    new THREE.MeshStandardMaterial({
      map: tex.windsock,
      roughness: 0.78,
      side: THREE.DoubleSide,
    }),
  );
  sock.rotation.z = -Math.PI / 2;
  sock.position.set(1.7, 7.5, 0);
  group.add(pole, sock);
  return { group, sock };
}

/**
 * Sculpted aerodynamic road sedan with extruded side profile, tinted cabin glass,
 * side mirrors, grille, headlights/taillights, spoked alloy wheels & contact shadow.
 */
export function buildRoadSedan(colorHex: number): THREE.Group {
  const g = new THREE.Group();
  addContactShadow(g, 2.25, 4.95);
  const paint = new THREE.MeshPhysicalMaterial({
    color: colorHex,
    metalness: 0.72,
    roughness: 0.2,
    clearcoat: 0.92,
    clearcoatRoughness: 0.1,
  });
  const glass = new THREE.MeshPhysicalMaterial({
    color: 0x0b1624,
    roughness: 0.05,
    metalness: 0.25,
    clearcoat: 1,
  });
  const tire = new THREE.MeshStandardMaterial({ color: 0x16191f, roughness: 0.88 });
  const rim = new THREE.MeshStandardMaterial({ color: 0xcad3e0, metalness: 0.92, roughness: 0.2 });

  const prof = new THREE.Shape();
  prof.moveTo(-2.18, 0.32);
  prof.lineTo(-2.22, 0.88);
  prof.lineTo(-1.82, 1.02);
  prof.lineTo(-1.12, 1.46);
  prof.lineTo(0.45, 1.46);
  prof.lineTo(1.18, 0.98);
  prof.lineTo(2.05, 0.86);
  prof.lineTo(2.24, 0.62);
  prof.lineTo(2.2, 0.32);
  prof.closePath();

  const geo = new THREE.ExtrudeGeometry(prof, {
    depth: 1.72,
    bevelEnabled: true,
    bevelThickness: 0.09,
    bevelSize: 0.06,
    bevelSegments: 3,
  });
  geo.translate(0, 0, -0.86);
  geo.rotateY(Math.PI / 2);
  const body = new THREE.Mesh(geo, paint);
  body.castShadow = true;
  g.add(body);

  const win = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.36, 2.08), glass);
  win.position.set(0, 1.24, -0.22);
  g.add(win);

  const wGeo = new THREE.CylinderGeometry(0.35, 0.35, 0.24, 18);
  wGeo.rotateZ(Math.PI / 2);
  const rGeo = new THREE.CylinderGeometry(0.21, 0.21, 0.26, 12);
  rGeo.rotateZ(Math.PI / 2);
  [
    [-0.92, 0.35, 1.32],
    [0.92, 0.35, 1.32],
    [-0.92, 0.35, -1.32],
    [0.92, 0.35, -1.32],
  ].forEach(([x, y, z]) => {
    const w = new THREE.Mesh(wGeo, tire);
    w.position.set(x, y, z);
    const r = new THREE.Mesh(rGeo, rim);
    r.position.set(x, y, z);
    g.add(w, r);
  });

  [-0.98, 0.98].forEach((mx) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.1, 0.12), paint);
    m.position.set(mx, 1.06, 0.65);
    g.add(m);
  });

  const hl = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.13, 0.08), new THREE.MeshBasicMaterial({ color: 0xfff3d0 }));
  hl.position.set(0, 0.72, 2.26);
  const tl = new THREE.Mesh(new THREE.BoxGeometry(1.46, 0.11, 0.08), new THREE.MeshBasicMaterial({ color: 0xff2b2b }));
  tl.position.set(0, 0.74, -2.26);
  g.add(hl, tl);
  return g;
}

/**
 * Recognizable Boudhanath Stupa landmark (Kathmandu, Nepal):
 * tiered whitewashed mandala plinths, dome, gilded harmika, 13-step spire.
 */
export function buildBoudhanathStupa(tex: TextureBundle3D): THREE.Group {
  const g = new THREE.Group();
  const whiteStucco = new THREE.MeshStandardMaterial({
    color: 0xe6e2d8,
    map: tex.stuccoWall,
    bumpMap: tex.stuccoBump,
    bumpScale: 0.04,
    roughness: 0.86,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xd4a442,
    metalness: 0.76,
    roughness: 0.28,
  });

  [
    { s: 44, h: 3.4, y: 1.7 },
    { s: 36, h: 2.8, y: 4.8 },
    { s: 29, h: 2.4, y: 7.4 },
  ].forEach((t) => {
    const slab = new THREE.Mesh(new THREE.BoxGeometry(t.s, t.h, t.s), whiteStucco);
    slab.position.y = t.y;
    slab.castShadow = true;
    slab.receiveShadow = true;
    g.add(slab);
  });

  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(12.6, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.55),
    whiteStucco,
  );
  dome.position.y = 8.4;
  dome.castShadow = true;
  g.add(dome);

  const harmika = new THREE.Mesh(new THREE.BoxGeometry(6.2, 4.4, 6.2), goldMat);
  harmika.position.y = 22.0;
  g.add(harmika);

  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x1a1e28 });
  [
    [0, 3.13, 0],
    [0, -3.13, Math.PI],
    [3.13, 0, Math.PI / 2],
    [-3.13, 0, -Math.PI / 2],
  ].forEach(([ex, ez, ry]) => {
    const bar = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 0.55), eyeMat);
    bar.position.set(ex, 22.5, ez);
    bar.rotation.y = ry;
    g.add(bar);
  });

  const spire = new THREE.Mesh(new THREE.ConeGeometry(3.4, 11.8, 12), goldMat);
  spire.position.y = 30.1;
  const finial = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 0.4, 1.4, 12), goldMat);
  finial.position.y = 36.2;
  g.add(spire, finial);
  return g;
}

/**
 * Recognizable The Dubai Mall podium adjacent to Burj Khalifa:
 * limestone-and-glass luxury retail arcade, glass skylight dome & fascia sign.
 */
export function buildDubaiMall(
  tex: TextureBundle3D,
  signTex: THREE.CanvasTexture,
): THREE.Group {
  const g = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0xc8bfa8,
    map: tex.stoneWall,
    bumpMap: tex.stoneBump,
    bumpScale: 0.05,
    roughness: 0.72,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x3b587a,
    map: tex.dubaiGlass,
    roughnessMap: tex.dubaiGlassRough,
    metalness: 0.72,
    roughness: 0.22,
  });
  const darkMetal = new THREE.MeshStandardMaterial({
    color: 0x1e2530,
    metalness: 0.78,
    roughness: 0.34,
  });

  const mainPodium = new THREE.Mesh(new THREE.BoxGeometry(58, 13.5, 28), stoneMat);
  mainPodium.position.y = 6.75;
  mainPodium.castShadow = true;
  mainPodium.receiveShadow = true;
  g.add(mainPodium);

  const glassBand = new THREE.Mesh(new THREE.BoxGeometry(50, 7.6, 28.4), glassMat);
  glassBand.position.y = 5.4;
  g.add(glassBand);

  const roofParapet = new THREE.Mesh(new THREE.BoxGeometry(60, 1.4, 30), darkMetal);
  roofParapet.position.y = 14.0;
  g.add(roofParapet);

  const skylight = new THREE.Mesh(
    new THREE.SphereGeometry(10, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.45),
    new THREE.MeshPhysicalMaterial({
      color: 0x8dbce6,
      metalness: 0.65,
      roughness: 0.16,
      clearcoat: 0.8,
    }),
  );
  skylight.scale.set(1.6, 0.52, 0.9);
  skylight.position.y = 14.2;
  g.add(skylight);

  const signBack = new THREE.Mesh(new THREE.BoxGeometry(20.6, 4.4, 0.6), darkMetal);
  signBack.position.set(0, 11.4, 14.3);
  const signFace = new THREE.Mesh(
    new THREE.PlaneGeometry(20, 3.8),
    new THREE.MeshStandardMaterial({
      map: signTex,
      roughness: 0.38,
      emissive: 0xffffff,
      emissiveMap: signTex,
      emissiveIntensity: 0.16,
    }),
  );
  signFace.position.set(0, 11.4, 14.62);
  g.add(signBack, signFace);
  return g;
}

/**
 * Recognizable Willis Tower (Chicago, USA):
 * 9-tube bundled black-aluminum skyscraper with stepped setbacks and twin antennas.
 */
export function buildWillisTower(tex: TextureBundle3D): THREE.Group {
  const g = new THREE.Group();
  const tubeMat = new THREE.MeshStandardMaterial({
    color: 0x1e242e,
    map: tex.dubaiGlass,
    roughnessMap: tex.dubaiGlassRough,
    metalness: 0.72,
    roughness: 0.28,
  });
  const antennaMat = new THREE.MeshStandardMaterial({
    color: 0xe6edf5,
    metalness: 0.42,
    roughness: 0.36,
  });

  const tubeW = 6.2;
  const gap = 0.08;
  const heights = [
    [68, 92, 68],
    [110, 110, 92],
    [52, 92, 68],
  ];
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 3; col++) {
      const h = heights[row][col];
      const tube = new THREE.Mesh(new THREE.BoxGeometry(tubeW, h, tubeW), tubeMat);
      tube.position.set((col - 1) * (tubeW + gap), h / 2, (row - 1) * (tubeW + gap));
      tube.castShadow = true;
      g.add(tube);
    }
  }

  [
    [-2.4, 0],
    [2.4, 0],
  ].forEach(([ax, az]) => {
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.48, 28, 8), antennaMat);
    mast.position.set(ax, 124, az);
    const tip = new THREE.Mesh(
      new THREE.SphereGeometry(0.28, 6, 6),
      new THREE.MeshBasicMaterial({ color: 0xcc3838 }),
    );
    tip.position.set(ax, 138.2, az);
    g.add(mast, tip);
  });
  return g;
}

