import * as THREE from 'three';

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  return [canvas, canvas.getContext('2d')!];
}

function finalizeColor(
  canvas: HTMLCanvasElement,
  anisotropy: number,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  if (repeatX !== 1 || repeatY !== 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  tex.needsUpdate = true;
  return tex;
}

function finalizeLinear(
  canvas: HTMLCanvasElement,
  anisotropy: number,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.anisotropy = anisotropy;
  if (repeatX !== 1 || repeatY !== 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  tex.needsUpdate = true;
  return tex;
}

export interface TextureBundle3D {
  // Asphalt runway (color + roughness wet patches + micro bump)
  runway: THREE.CanvasTexture;
  runwayRough: THREE.CanvasTexture;
  runwayBump: THREE.CanvasTexture;
  // Taxiway
  taxiway: THREE.CanvasTexture;
  // Concrete apron (color + bump + roughness)
  apron: THREE.CanvasTexture;
  apronRough: THREE.CanvasTexture;
  apronBump: THREE.CanvasTexture;
  // Natural valley grass / terrain (PUBG Mobile Erangel meadow tones)
  grassGround: THREE.CanvasTexture;
  grassBump: THREE.CanvasTexture;
  // Desert sand terrain (Dubai)
  desertGround: THREE.CanvasTexture;
  // Corrugated steel cargo hangar wall
  hangarWall: THREE.CanvasTexture;
  // Aviation orange/white striped windsock
  windsock: THREE.CanvasTexture;
  // Aircraft metallic panel lines & rivets
  aircraftSkinBump: THREE.CanvasTexture;
  aircraftSkinRough: THREE.CanvasTexture;
  // Nepali red brick masonry (color + bump)
  nepaliBrick: THREE.CanvasTexture;
  nepaliBrickBump: THREE.CanvasTexture;
  // Dubai reflective curtain-wall glass
  dubaiGlass: THREE.CanvasTexture;
  dubaiGlassRough: THREE.CanvasTexture;
  // Snow & winter road (color + bump + roughness)
  snowGround: THREE.CanvasTexture;
  snowBump: THREE.CanvasTexture;
  snowRoad: THREE.CanvasTexture;
  snowRoadRough: THREE.CanvasTexture;
  // Wood door (color + bump)
  woodDoor: THREE.CanvasTexture;
  woodDoorBump: THREE.CanvasTexture;
  // Windows & sprites
  houseWindow: THREE.CanvasTexture;
  glowSprite: THREE.CanvasTexture;
  smokePuff: THREE.CanvasTexture;
  cloudPuff: THREE.CanvasTexture;
  snowflake: THREE.CanvasTexture;
  // Natural architectural wall, roof, bark & botanical foliage textures
  stuccoWall: THREE.CanvasTexture;
  stuccoBump: THREE.CanvasTexture;
  sidingWall: THREE.CanvasTexture;
  sidingBump: THREE.CanvasTexture;
  stoneWall: THREE.CanvasTexture;
  stoneBump: THREE.CanvasTexture;
  roofShingle: THREE.CanvasTexture;
  roofShingleBump: THREE.CanvasTexture;
  treeBark: THREE.CanvasTexture;
  treeBarkBump: THREE.CanvasTexture;
  leafCluster: THREE.CanvasTexture;
  pineNeedle: THREE.CanvasTexture;
  palmFrond: THREE.CanvasTexture;
  grassTuft: THREE.CanvasTexture;
  // Architectural commercial & hotel building signage
  shopSigns: Record<string, THREE.CanvasTexture>;
  // Real airport architectural fascia signs
  signKtm: THREE.CanvasTexture;
  signDubai: THREE.CanvasTexture;
  signChicago: THREE.CanvasTexture;
  signSiouxFalls: THREE.CanvasTexture;
  // Painted apron stand marking
  standMarking: THREE.CanvasTexture;
  // Exact airline livery decals
  decalFz: THREE.CanvasTexture;
  decalEk: THREE.CanvasTexture;
  decalUa: THREE.CanvasTexture;
  // Finale & address plaque
  celebrationTitle: THREE.CanvasTexture;
  addressPlaque: THREE.CanvasTexture;
  dispose: () => void;
}

function makeSignTexture(
  title: string,
  subtitle: string,
  bgHex: string,
  accentHex: string,
  aniso: number,
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(1024, 192);
  const g = ctx.createLinearGradient(0, 0, 0, 192);
  g.addColorStop(0, bgHex);
  g.addColorStop(1, '#10141c');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 1024, 192);
  // Subtle brushed metal fascia sheen
  for (let y = 0; y < 192; y += 3) {
    ctx.fillStyle = y % 6 === 0 ? 'rgba(255,255,255,0.02)' : 'rgba(0,0,0,0.03)';
    ctx.fillRect(0, y, 1024, 1);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 4;
  ctx.strokeRect(8, 8, 1008, 176);
  ctx.fillStyle = accentHex;
  ctx.fillRect(36, 152, 952, 4);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#eef2f6';
  ctx.font = '600 44px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(title, 512, 84);
  ctx.fillStyle = accentHex;
  ctx.font = '500 24px "JetBrains Mono", monospace';
  ctx.fillText(subtitle, 512, 132);
  return finalizeColor(c, aniso);
}

function makeBuildingSign(
  label: string,
  sub: string,
  bgHex: string,
  fgHex: string,
  accentHex: string,
  aniso: number,
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 128);
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 4;
  ctx.strokeRect(6, 6, 500, 116);
  ctx.textAlign = 'center';
  ctx.fillStyle = fgHex;
  ctx.font = '700 34px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(label, 256, sub ? 58 : 74);
  if (sub) {
    ctx.fillStyle = accentHex;
    ctx.font = '500 18px "JetBrains Mono", monospace';
    ctx.fillText(sub, 256, 96);
  }
  return finalizeColor(c, aniso);
}

function makeDecalTexture(
  primary: string,
  secondary: string,
  colorHex: string,
  accentHex: string,
  aniso: number,
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(1024, 180);
  ctx.clearRect(0, 0, 1024, 180);
  ctx.textAlign = 'left';
  ctx.fillStyle = colorHex;
  ctx.font = '800 76px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(primary, 24, 92);
  ctx.fillStyle = accentHex;
  ctx.font = '600 32px "JetBrains Mono", monospace';
  ctx.fillText(secondary, 28, 142);
  return finalizeColor(c, aniso);
}

export function createTextures3D(renderer: THREE.WebGLRenderer): TextureBundle3D {
  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const all: THREE.Texture[] = [];
  const reg = (t: THREE.CanvasTexture) => {
    all.push(t);
    return t;
  };

  // --- 1. High-detail asphalt runway (color + wet-reflection roughness + bump) ---
  const [rwC, rwCtx] = makeCanvas(1024, 512);
  const [rwRC, rwRCtx] = makeCanvas(1024, 512);
  const [rwBC, rwBCtx] = makeCanvas(1024, 512);
  rwCtx.fillStyle = '#1d2129';
  rwCtx.fillRect(0, 0, 1024, 512);
  rwRCtx.fillStyle = '#d4d4d4'; // dry asphalt high roughness
  rwRCtx.fillRect(0, 0, 1024, 512);
  rwBCtx.fillStyle = '#808080';
  rwBCtx.fillRect(0, 0, 1024, 512);

  for (let i = 0; i < 24000; i++) {
    const x = Math.random() * 1024;
    const y = Math.random() * 512;
    const v = 22 + Math.floor(Math.random() * 32);
    rwCtx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
    rwCtx.fillRect(x, y, 2, 2);
    const bv = 90 + Math.floor(Math.random() * 85);
    rwBCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    rwBCtx.fillRect(x, y, 2, 2);
  }
  // Subtle damp rain patches that catch dramatic GTA-style specular reflections
  for (let p = 0; p < 18; p++) {
    const px = Math.random() * 1024;
    const py = 50 + Math.random() * 412;
    const rx = 50 + Math.random() * 110;
    const ry = 18 + Math.random() * 46;
    const rg = rwRCtx.createRadialGradient(px, py, 4, px, py, rx);
    rg.addColorStop(0, 'rgba(28,28,28,0.88)'); // slick wet low roughness!
    rg.addColorStop(1, 'rgba(212,212,212,0)');
    rwRCtx.save();
    rwRCtx.translate(px, py);
    rwRCtx.scale(1, ry / rx);
    rwRCtx.fillStyle = rg;
    rwRCtx.beginPath();
    rwRCtx.arc(0, 0, rx, 0, Math.PI * 2);
    rwRCtx.fill();
    rwRCtx.restore();

    rwCtx.save();
    rwCtx.translate(px, py);
    rwCtx.scale(1, ry / rx);
    const cg = rwCtx.createRadialGradient(0, 0, 4, 0, 0, rx);
    cg.addColorStop(0, 'rgba(10,12,17,0.32)');
    cg.addColorStop(1, 'rgba(10,12,17,0)');
    rwCtx.fillStyle = cg;
    rwCtx.beginPath();
    rwCtx.arc(0, 0, rx, 0, Math.PI * 2);
    rwCtx.fill();
    rwCtx.restore();
  }
  // Rubber tire touchdown bands
  const sk = rwCtx.createLinearGradient(0, 120, 0, 392);
  sk.addColorStop(0, 'rgba(6,8,12,0)');
  sk.addColorStop(0.35, 'rgba(6,8,12,0.52)');
  sk.addColorStop(0.5, 'rgba(6,8,12,0.22)');
  sk.addColorStop(0.65, 'rgba(6,8,12,0.52)');
  sk.addColorStop(1, 'rgba(6,8,12,0)');
  rwCtx.fillStyle = sk;
  rwCtx.fillRect(0, 120, 1024, 272);
  // Crisp white runway markings
  rwCtx.fillStyle = '#e5e9f0';
  rwCtx.fillRect(0, 20, 1024, 12);
  rwCtx.fillRect(0, 480, 1024, 12);
  rwCtx.fillStyle = '#f5f7fb';
  for (let x = 24; x < 1024; x += 108) rwCtx.fillRect(x, 248, 56, 16);
  // Touchdown zone bars
  for (let y = 64; y <= 448; y += 38) {
    if (Math.abs(y - 256) < 42) continue;
    rwCtx.fillRect(14, y - 8, 54, 14);
  }
  const runway = reg(finalizeColor(rwC, aniso, 5, 1));
  const runwayRough = reg(finalizeLinear(rwRC, aniso, 5, 1));
  const runwayBump = reg(finalizeLinear(rwBC, aniso, 5, 1));

  // --- 2. Yellow-centerline taxiway ---
  const taxiway = reg(
    (() => {
      const [c, ctx] = makeCanvas(512, 128);
      ctx.fillStyle = '#252a33';
      ctx.fillRect(0, 0, 512, 128);
      for (let i = 0; i < 6000; i++) {
        const v = 28 + Math.floor(Math.random() * 26);
        ctx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
        ctx.fillRect(Math.random() * 512, Math.random() * 128, 2, 2);
      }
      ctx.fillStyle = '#ebb942';
      ctx.fillRect(0, 60, 512, 8);
      ctx.fillStyle = 'rgba(235,185,66,0.5)';
      ctx.fillRect(0, 10, 512, 4);
      ctx.fillRect(0, 114, 512, 4);
      return finalizeColor(c, aniso, 6, 1);
    })(),
  );

  // --- 3. Concrete apron slabs (color + roughness + bump joints) ---
  const [apC, apCtx] = makeCanvas(512, 512);
  const [apRC, apRCtx] = makeCanvas(512, 512);
  const [apBC, apBCtx] = makeCanvas(512, 512);
  apCtx.fillStyle = '#5c626d';
  apCtx.fillRect(0, 0, 512, 512);
  apRCtx.fillStyle = '#cccccc';
  apRCtx.fillRect(0, 0, 512, 512);
  apBCtx.fillStyle = '#929292';
  apBCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 11000; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const v = 46 + Math.floor(Math.random() * 28);
    apCtx.fillStyle = `rgb(${v},${v + 2},${v + 6})`;
    apCtx.fillRect(x, y, 2, 2);
    const bv = 115 + Math.floor(Math.random() * 50);
    apBCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    apBCtx.fillRect(x, y, 2, 2);
  }
  // Subtle oil/wet sheen spots near parking gates
  for (let s = 0; s < 10; s++) {
    const sx = Math.random() * 512;
    const sy = Math.random() * 512;
    const sr = 28 + Math.random() * 64;
    const g = apRCtx.createRadialGradient(sx, sy, 2, sx, sy, sr);
    g.addColorStop(0, 'rgba(38,38,38,0.82)');
    g.addColorStop(1, 'rgba(204,204,204,0)');
    apRCtx.fillStyle = g;
    apRCtx.beginPath();
    apRCtx.arc(sx, sy, sr, 0, Math.PI * 2);
    apRCtx.fill();
  }
  // Expansion joints
  apCtx.strokeStyle = 'rgba(14,18,24,0.72)';
  apCtx.lineWidth = 3;
  apBCtx.strokeStyle = '#181818';
  apBCtx.lineWidth = 5;
  for (let i = 0; i <= 512; i += 128) {
    apCtx.beginPath();
    apCtx.moveTo(i, 0);
    apCtx.lineTo(i, 512);
    apCtx.moveTo(0, i);
    apCtx.lineTo(512, i);
    apCtx.stroke();
    apBCtx.beginPath();
    apBCtx.moveTo(i, 0);
    apBCtx.lineTo(i, 512);
    apBCtx.moveTo(0, i);
    apBCtx.lineTo(512, i);
    apBCtx.stroke();
  }
  const apron = reg(finalizeColor(apC, aniso, 12, 8));
  const apronRough = reg(finalizeLinear(apRC, aniso, 12, 8));
  const apronBump = reg(finalizeLinear(apBC, aniso, 12, 8));

  // --- 4. Natural meadow grass blended with soil & dry sage patches ---
  const [grC, grCtx] = makeCanvas(512, 512);
  const [grBC, grBCtx] = makeCanvas(512, 512);
  grCtx.fillStyle = '#4c5e3a';
  grCtx.fillRect(0, 0, 512, 512);
  grBCtx.fillStyle = '#808080';
  grBCtx.fillRect(0, 0, 512, 512);
  // Subtle soil, dry meadow straw & muted olive variation
  for (let p = 0; p < 28; p++) {
    const px = Math.random() * 512;
    const py = Math.random() * 512;
    const pr = 30 + Math.random() * 82;
    const pg = grCtx.createRadialGradient(px, py, 6, px, py, pr);
    const kind = Math.random();
    const col =
      kind < 0.35
        ? 'rgba(104,96,64,0.44)'
        : kind < 0.7
          ? 'rgba(62,78,44,0.46)'
          : 'rgba(108,112,72,0.34)';
    pg.addColorStop(0, col);
    pg.addColorStop(1, 'rgba(76,94,58,0)');
    grCtx.fillStyle = pg;
    grCtx.beginPath();
    grCtx.arc(px, py, pr, 0, Math.PI * 2);
    grCtx.fill();
  }
  for (let i = 0; i < 24000; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const g = 74 + Math.floor(Math.random() * 44);
    const dry = Math.random() > 0.76 ? 18 : 0;
    const r = Math.floor(g * 0.78 + dry);
    const b = Math.floor(g * 0.50);
    grCtx.fillStyle = `rgb(${r},${g},${b})`;
    grCtx.fillRect(x, y, 2, 3);
    const bv = 78 + Math.floor(Math.random() * 102);
    grBCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    grBCtx.fillRect(x, y, 2, 2);
  }
  const grassGround = reg(finalizeColor(grC, aniso, 28, 28));
  const grassBump = reg(finalizeLinear(grBC, aniso, 28, 28));

  // --- 4b. Warm golden desert sand with subtle wind ripples (Dubai) ---
  const desertGround = reg(
    (() => {
      const [c, ctx] = makeCanvas(512, 512);
      ctx.fillStyle = '#9c8360';
      ctx.fillRect(0, 0, 512, 512);
      for (let y = 0; y < 512; y += 8) {
        ctx.fillStyle = y % 16 === 0 ? 'rgba(208,180,136,0.18)' : 'rgba(92,70,46,0.16)';
        ctx.fillRect(0, y, 512, 4);
      }
      for (let i = 0; i < 14000; i++) {
        const v = 128 + Math.floor(Math.random() * 48);
        ctx.fillStyle = `rgb(${v},${Math.floor(v * 0.84)},${Math.floor(v * 0.62)})`;
        ctx.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
      }
      return finalizeColor(c, aniso, 22, 22);
    })(),
  );

  // --- 4c. Corrugated steel cargo hangar facade ---
  const hangarWall = reg(
    (() => {
      const [c, ctx] = makeCanvas(512, 256);
      ctx.fillStyle = '#c8cfd9';
      ctx.fillRect(0, 0, 512, 256);
      for (let x = 0; x < 512; x += 8) {
        ctx.fillStyle = x % 16 === 0 ? 'rgba(255,255,255,0.22)' : 'rgba(40,48,62,0.18)';
        ctx.fillRect(x, 0, 4, 256);
      }
      // Subtle painted aviation stripe & door seam
      ctx.fillStyle = '#2d4e78';
      ctx.fillRect(0, 178, 512, 22);
      ctx.fillStyle = '#39414d';
      ctx.fillRect(108, 72, 296, 184);
      ctx.strokeStyle = '#6c7788';
      ctx.lineWidth = 4;
      for (let y = 96; y < 256; y += 26) {
        ctx.beginPath();
        ctx.moveTo(108, y);
        ctx.lineTo(404, y);
        ctx.stroke();
      }
      return finalizeColor(c, aniso);
    })(),
  );

  // --- 4d. High-visibility orange & white striped windsock ---
  const windsock = reg(
    (() => {
      const [c, ctx] = makeCanvas(256, 64);
      for (let i = 0; i < 5; i++) {
        ctx.fillStyle = i % 2 === 0 ? '#ff571a' : '#f7f9fc';
        ctx.fillRect(i * 52, 0, 52, 64);
      }
      return finalizeColor(c, aniso);
    })(),
  );

  // --- 5. Aircraft aluminum fuselage skin panels & rivets ---
  const [skBC, skBCtx] = makeCanvas(1024, 512);
  const [skRC, skRCtx] = makeCanvas(1024, 512);
  skBCtx.fillStyle = '#888888';
  skBCtx.fillRect(0, 0, 1024, 512);
  skRCtx.fillStyle = '#383838'; // glossy painted clearcoat metal
  skRCtx.fillRect(0, 0, 1024, 512);
  skBCtx.strokeStyle = '#404040';
  skBCtx.lineWidth = 2;
  skRCtx.strokeStyle = '#8a8a8a';
  skRCtx.lineWidth = 2;
  for (let x = 0; x <= 1024; x += 64) {
    skBCtx.beginPath();
    skBCtx.moveTo(x, 0);
    skBCtx.lineTo(x, 512);
    skBCtx.stroke();
    skRCtx.beginPath();
    skRCtx.moveTo(x, 0);
    skRCtx.lineTo(x, 512);
    skRCtx.stroke();
  }
  for (let y = 0; y <= 512; y += 64) {
    skBCtx.beginPath();
    skBCtx.moveTo(0, y);
    skBCtx.lineTo(1024, y);
    skBCtx.stroke();
  }
  // Subtle rivets along panel seams
  skBCtx.fillStyle = '#a8a8a8';
  for (let x = 4; x < 1024; x += 64) {
    for (let y = 8; y < 512; y += 16) {
      skBCtx.fillRect(x, y, 2, 2);
    }
  }
  const aircraftSkinBump = reg(finalizeLinear(skBC, aniso, 2, 2));
  const aircraftSkinRough = reg(finalizeLinear(skRC, aniso, 2, 2));

  // --- 6. Nepali red brick masonry (color + bump mortar relief) ---
  const [nbC, nbCtx] = makeCanvas(512, 512);
  const [nbBC, nbBCtx] = makeCanvas(512, 512);
  nbCtx.fillStyle = '#4a241c';
  nbCtx.fillRect(0, 0, 512, 512);
  nbBCtx.fillStyle = '#242424';
  nbBCtx.fillRect(0, 0, 512, 512);
  const rows = 18;
  const cols = 9;
  const bh = 512 / rows;
  const bw = 512 / cols;
  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * (bw * 0.5);
    for (let col = -1; col <= cols; col++) {
      const red = 114 + Math.floor(Math.random() * 54);
      const green = 44 + Math.floor(Math.random() * 24);
      const blue = 30 + Math.floor(Math.random() * 18);
      nbCtx.fillStyle = `rgb(${red},${green},${blue})`;
      nbCtx.fillRect(col * bw + off + 2, r * bh + 2, bw - 4, bh - 4);
      const bv = 160 + Math.floor(Math.random() * 50);
      nbBCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
      nbBCtx.fillRect(col * bw + off + 2, r * bh + 2, bw - 4, bh - 4);
    }
  }
  const nepaliBrick = reg(finalizeColor(nbC, aniso, 4, 1));
  const nepaliBrickBump = reg(finalizeLinear(nbBC, aniso, 4, 1));

  // --- 7. Dubai reflective curtain-wall glass ---
  const [dgC, dgCtx] = makeCanvas(256, 512);
  const [dgRC, dgRCtx] = makeCanvas(256, 512);
  const grad = dgCtx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, '#0f223d');
  grad.addColorStop(0.5, '#0b182c');
  grad.addColorStop(1, '#192f4d');
  dgCtx.fillStyle = grad;
  dgCtx.fillRect(0, 0, 256, 512);
  dgRCtx.fillStyle = '#262626'; // glass mirror sheen
  dgRCtx.fillRect(0, 0, 256, 512);
  for (let y = 6; y < 512; y += 13) {
    dgRCtx.fillStyle = '#b0b0b0'; // matte mullions
    dgRCtx.fillRect(0, y - 2, 256, 2);
    for (let x = 6; x < 256; x += 20) {
      const r = Math.random();
      if (r > 0.56) {
        dgCtx.fillStyle = r > 0.8 ? 'rgba(255,218,140,0.92)' : 'rgba(145,204,255,0.58)';
        dgCtx.fillRect(x, y, 14, 7);
      }
    }
  }
  const dubaiGlass = reg(finalizeColor(dgC, aniso, 1, 2));
  const dubaiGlassRough = reg(finalizeLinear(dgRC, aniso, 1, 2));

  // --- 8. Sparkling snow terrain (color + bump) ---
  const [snC, snCtx] = makeCanvas(512, 512);
  const [snBC, snBCtx] = makeCanvas(512, 512);
  snCtx.fillStyle = '#dde7f4';
  snCtx.fillRect(0, 0, 512, 512);
  snBCtx.fillStyle = '#808080';
  snBCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 12000; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const bright = Math.random() > 0.6;
    snCtx.fillStyle = bright ? 'rgba(255,255,255,0.82)' : 'rgba(160,182,212,0.28)';
    snCtx.fillRect(x, y, 2, 2);
    snBCtx.fillStyle = bright ? '#cfcfcf' : '#585858';
    snBCtx.fillRect(x, y, 2, 2);
  }
  const snowGround = reg(finalizeColor(snC, aniso, 20, 20));
  const snowBump = reg(finalizeLinear(snBC, aniso, 20, 20));

  // --- 9. Wet winter highway road ---
  const [srC, srCtx] = makeCanvas(512, 512);
  const [srRC, srRCtx] = makeCanvas(512, 512);
  srCtx.fillStyle = '#171b23';
  srCtx.fillRect(0, 0, 512, 512);
  srRCtx.fillStyle = '#909090';
  srRCtx.fillRect(0, 0, 512, 512);
  // Slick reflective tire tracks
  [148, 210, 302, 364].forEach((tx) => {
    srRCtx.fillStyle = '#242424';
    srRCtx.fillRect(tx, 0, 26, 512);
    srCtx.fillStyle = 'rgba(8,10,15,0.45)';
    srCtx.fillRect(tx, 0, 26, 512);
  });
  const l = srCtx.createLinearGradient(0, 0, 82, 0);
  l.addColorStop(0, 'rgba(220,232,248,0.92)');
  l.addColorStop(1, 'rgba(220,232,248,0)');
  srCtx.fillStyle = l;
  srCtx.fillRect(0, 0, 82, 512);
  const r = srCtx.createLinearGradient(430, 0, 512, 0);
  r.addColorStop(0, 'rgba(220,232,248,0)');
  r.addColorStop(1, 'rgba(220,232,248,0.92)');
  srCtx.fillStyle = r;
  srCtx.fillRect(430, 0, 82, 512);
  srCtx.fillStyle = '#e7ba4f';
  for (let y = 16; y < 512; y += 96) srCtx.fillRect(251, y, 10, 52);
  srCtx.fillStyle = 'rgba(220,228,240,0.75)';
  srCtx.fillRect(68, 0, 5, 512);
  srCtx.fillRect(439, 0, 5, 512);
  const snowRoad = reg(finalizeColor(srC, aniso, 1, 14));
  const snowRoadRough = reg(finalizeLinear(srRC, aniso, 1, 14));

  // --- 10. Walnut wood door (color + grain bump) ---
  const [wdC, wdCtx] = makeCanvas(512, 1024);
  const [wdBC, wdBCtx] = makeCanvas(512, 1024);
  const wg = wdCtx.createLinearGradient(0, 0, 512, 0);
  wg.addColorStop(0, '#3a1f12');
  wg.addColorStop(0.5, '#5e341d');
  wg.addColorStop(1, '#341b0f');
  wdCtx.fillStyle = wg;
  wdCtx.fillRect(0, 0, 512, 1024);
  wdBCtx.fillStyle = '#808080';
  wdBCtx.fillRect(0, 0, 512, 1024);
  for (let x = 0; x < 512; x += 2) {
    const dark = Math.random() > 0.5;
    wdCtx.strokeStyle = dark ? 'rgba(18,9,4,0.14)' : 'rgba(130,84,50,0.11)';
    wdBCtx.strokeStyle = dark ? '#585858' : '#a8a8a8';
    wdCtx.beginPath();
    wdCtx.moveTo(x, 0);
    const c1 = x + (Math.random() - 0.5) * 16;
    const c2 = x + (Math.random() - 0.5) * 16;
    wdCtx.bezierCurveTo(c1, 340, c2, 680, x, 1024);
    wdCtx.stroke();
    wdBCtx.beginPath();
    wdBCtx.moveTo(x, 0);
    wdBCtx.bezierCurveTo(c1, 340, c2, 680, x, 1024);
    wdBCtx.stroke();
  }
  [
    [68, 92, 166, 330],
    [278, 92, 166, 330],
    [68, 492, 166, 400],
    [278, 492, 166, 400],
  ].forEach(([x, y, w, h]) => {
    wdCtx.strokeStyle = '#1e0e06';
    wdCtx.lineWidth = 10;
    wdCtx.strokeRect(x, y, w, h);
    wdBCtx.strokeStyle = '#202020';
    wdBCtx.lineWidth = 12;
    wdBCtx.strokeRect(x, y, w, h);
  });
  const woodDoor = reg(finalizeColor(wdC, aniso));
  const woodDoorBump = reg(finalizeLinear(wdBC, aniso));

  // --- 11. Warm house window ---
  const houseWindow = reg(
    (() => {
      const [c, ctx] = makeCanvas(256, 256);
      const g = ctx.createRadialGradient(128, 120, 12, 128, 128, 175);
      g.addColorStop(0, '#fff4cf');
      g.addColorStop(0.56, '#f2b856');
      g.addColorStop(1, '#9a541a');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 256, 256);
      ctx.strokeStyle = '#281a12';
      ctx.lineWidth = 14;
      ctx.strokeRect(0, 0, 256, 256);
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(128, 0);
      ctx.lineTo(128, 256);
      ctx.moveTo(0, 128);
      ctx.lineTo(256, 128);
      ctx.stroke();
      return finalizeColor(c, aniso);
    })(),
  );

  // --- 12. Sprites ---
  const glowSprite = reg(
    (() => {
      const [c, ctx] = makeCanvas(128, 128);
      const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
      g.addColorStop(0, 'rgba(255,255,255,1)');
      g.addColorStop(0.22, 'rgba(255,244,210,0.88)');
      g.addColorStop(0.55, 'rgba(255,204,120,0.24)');
      g.addColorStop(1, 'rgba(255,180,90,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 128, 128);
      return finalizeColor(c, aniso);
    })(),
  );

  const smokePuff = reg(
    (() => {
      const [c, ctx] = makeCanvas(128, 128);
      const g = ctx.createRadialGradient(64, 64, 6, 64, 64, 58);
      g.addColorStop(0, 'rgba(240,244,250,0.82)');
      g.addColorStop(0.48, 'rgba(210,218,230,0.42)');
      g.addColorStop(1, 'rgba(200,210,224,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 128, 128);
      return finalizeColor(c, aniso);
    })(),
  );

  const cloudPuff = reg(
    (() => {
      const [c, ctx] = makeCanvas(512, 256);
      ctx.clearRect(0, 0, 512, 256);
      const puffs = [
        [120, 152, 82],
        [210, 112, 98],
        [286, 108, 108],
        [374, 150, 84],
        [168, 162, 74],
        [324, 162, 76],
      ];
      puffs.forEach(([x, y, r]) => {
        const g = ctx.createRadialGradient(x, y - 14, 10, x, y, r);
        g.addColorStop(0, 'rgba(255,255,255,0.92)');
        g.addColorStop(0.5, 'rgba(226,234,248,0.45)');
        g.addColorStop(1, 'rgba(200,215,240,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      });
      return finalizeColor(c, aniso);
    })(),
  );

  const snowflake = reg(
    (() => {
      const [c, ctx] = makeCanvas(64, 64);
      const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 28);
      g.addColorStop(0, 'rgba(255,255,255,1)');
      g.addColorStop(0.45, 'rgba(235,244,255,0.72)');
      g.addColorStop(1, 'rgba(220,235,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 64, 64);
      return finalizeColor(c, aniso);
    })(),
  );

  // --- 13. Apron painted parking stand markings ---
  const standMarking = reg(
    (() => {
      const [c, ctx] = makeCanvas(512, 512);
      ctx.clearRect(0, 0, 512, 512);
      ctx.strokeStyle = 'rgba(236,56,48,0.78)';
      ctx.lineWidth = 8;
      ctx.strokeRect(24, 24, 464, 464);
      ctx.strokeStyle = '#f2bf3c';
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.moveTo(256, 488);
      ctx.lineTo(256, 128);
      ctx.moveTo(192, 128);
      ctx.lineTo(320, 128);
      ctx.stroke();
      ctx.fillStyle = '#f2bf3c';
      ctx.font = 'bold 46px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('STAND 2', 256, 86);
      return finalizeColor(c, aniso);
    })(),
  );

  // --- 14. Natural architectural materials, bark & botanical alpha-cutout textures ---
  const [stC, stCtx] = makeCanvas(512, 512);
  const [stBC, stBCtx] = makeCanvas(512, 512);
  stCtx.fillStyle = '#c8c2b6';
  stCtx.fillRect(0, 0, 512, 512);
  stBCtx.fillStyle = '#808080';
  stBCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 14000; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const v = 182 + Math.floor(Math.random() * 44);
    stCtx.fillStyle = `rgba(${v},${v - 5},${v - 14},0.36)`;
    stCtx.fillRect(x, y, 3, 3);
    const bv = 105 + Math.floor(Math.random() * 55);
    stBCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    stBCtx.fillRect(x, y, 2, 2);
  }
  // Subtle weathering drip streaks
  for (let s = 0; s < 26; s++) {
    const sx = Math.random() * 512;
    const wg = stCtx.createLinearGradient(0, 0, 0, 120 + Math.random() * 140);
    wg.addColorStop(0, 'rgba(68,62,54,0.16)');
    wg.addColorStop(1, 'rgba(68,62,54,0)');
    stCtx.fillStyle = wg;
    stCtx.fillRect(sx, 0, 6 + Math.random() * 12, 240);
  }
  const stuccoWall = reg(finalizeColor(stC, aniso, 2, 2));
  const stuccoBump = reg(finalizeLinear(stBC, aniso, 2, 2));

  // Horizontal clapboard siding (South Dakota houses)
  const [siC, siCtx] = makeCanvas(512, 512);
  const [siBC, siBCtx] = makeCanvas(512, 512);
  siCtx.fillStyle = '#cfd5db';
  siCtx.fillRect(0, 0, 512, 512);
  siBCtx.fillStyle = '#909090';
  siBCtx.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 32) {
    const bg = siCtx.createLinearGradient(0, y, 0, y + 32);
    bg.addColorStop(0, 'rgba(255,255,255,0.18)');
    bg.addColorStop(0.84, 'rgba(180,188,198,0.06)');
    bg.addColorStop(1, 'rgba(24,28,34,0.38)');
    siCtx.fillStyle = bg;
    siCtx.fillRect(0, y, 512, 32);
    const bbg = siBCtx.createLinearGradient(0, y, 0, y + 32);
    bbg.addColorStop(0, '#c8c8c8');
    bbg.addColorStop(0.88, '#808080');
    bbg.addColorStop(1, '#202020');
    siBCtx.fillStyle = bbg;
    siBCtx.fillRect(0, y, 512, 32);
  }
  const sidingWall = reg(finalizeColor(siC, aniso, 2, 2));
  const sidingBump = reg(finalizeLinear(siBC, aniso, 2, 2));

  // Cut natural ashlar stone masonry
  const [soC, soCtx] = makeCanvas(512, 512);
  const [soBC, soBCtx] = makeCanvas(512, 512);
  soCtx.fillStyle = '#3f3d3a';
  soCtx.fillRect(0, 0, 512, 512);
  soBCtx.fillStyle = '#262626';
  soBCtx.fillRect(0, 0, 512, 512);
  for (let row = 0; row < 12; row++) {
    let x = (row % 2) * -32;
    const h = 512 / 12;
    while (x < 512) {
      const w = 54 + Math.floor(Math.random() * 68);
      const tone = 104 + Math.floor(Math.random() * 48);
      soCtx.fillStyle = `rgb(${tone + 6},${tone + 2},${tone - 4})`;
      soCtx.fillRect(x + 2, row * h + 2, w - 4, h - 4);
      const bv = 148 + Math.floor(Math.random() * 70);
      soBCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
      soBCtx.fillRect(x + 2, row * h + 2, w - 4, h - 4);
      x += w;
    }
  }
  const stoneWall = reg(finalizeColor(soC, aniso, 2, 1));
  const stoneBump = reg(finalizeLinear(soBC, aniso, 2, 1));

  // Asphalt / slate roof shingles
  const [rfC, rfCtx] = makeCanvas(512, 512);
  const [rfBC, rfBCtx] = makeCanvas(512, 512);
  rfCtx.fillStyle = '#333840';
  rfCtx.fillRect(0, 0, 512, 512);
  rfBCtx.fillStyle = '#404040';
  rfBCtx.fillRect(0, 0, 512, 512);
  for (let r = 0; r < 16; r++) {
    const off = (r % 2) * 24;
    const y = r * 32;
    for (let x = -32; x < 512; x += 48) {
      const t = 42 + Math.floor(Math.random() * 28);
      rfCtx.fillStyle = `rgb(${t},${t + 3},${t + 8})`;
      rfCtx.fillRect(x + off + 1, y + 1, 46, 30);
      const bt = 135 + Math.floor(Math.random() * 60);
      rfBCtx.fillStyle = `rgb(${bt},${bt},${bt})`;
      rfBCtx.fillRect(x + off + 1, y + 1, 46, 30);
    }
  }
  const roofShingle = reg(finalizeColor(rfC, aniso, 3, 2));
  const roofShingleBump = reg(finalizeLinear(rfBC, aniso, 3, 2));

  // Natural fissured tree bark
  const [bkC, bkCtx] = makeCanvas(256, 512);
  const [bkBC, bkBCtx] = makeCanvas(256, 512);
  bkCtx.fillStyle = '#453528';
  bkCtx.fillRect(0, 0, 256, 512);
  bkBCtx.fillStyle = '#707070';
  bkBCtx.fillRect(0, 0, 256, 512);
  for (let i = 0; i < 420; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 512;
    const w = 2 + Math.random() * 6;
    const h = 30 + Math.random() * 90;
    const dark = Math.random() > 0.45;
    bkCtx.fillStyle = dark ? 'rgba(30,22,16,0.52)' : 'rgba(104,84,66,0.34)';
    bkCtx.fillRect(x, y, w, h);
    bkBCtx.fillStyle = dark ? '#303030' : '#b8b8b8';
    bkBCtx.fillRect(x, y, w, h);
  }
  const treeBark = reg(finalizeColor(bkC, aniso, 1, 2));
  const treeBarkBump = reg(finalizeLinear(bkBC, aniso, 1, 2));

  // Alpha-cutout natural botanical leaf cluster sprig
  const leafCluster = reg(
    (() => {
      const [c, ctx] = makeCanvas(256, 256);
      ctx.clearRect(0, 0, 256, 256);
      // Twigs inside cluster
      ctx.strokeStyle = '#3d3024';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(128, 224);
      ctx.quadraticCurveTo(126, 140, 128, 56);
      ctx.moveTo(127, 165);
      ctx.lineTo(66, 108);
      ctx.moveTo(127, 148);
      ctx.lineTo(192, 96);
      ctx.stroke();
      // Varied natural leaf blades
      const greens = ['#354f2b', '#446233', '#2d4626', '#536e3b', '#3c582e', '#63763f'];
      for (let i = 0; i < 64; i++) {
        const ang = Math.random() * Math.PI * 2;
        const rad = Math.pow(Math.random(), 0.72) * 86;
        const lx = 128 + Math.cos(ang) * rad;
        const ly = 124 + Math.sin(ang) * rad * 0.92;
        ctx.save();
        ctx.translate(lx, ly);
        ctx.rotate(ang + (Math.random() - 0.5) * 1.4);
        ctx.fillStyle = greens[i % greens.length];
        ctx.beginPath();
        ctx.ellipse(0, 0, 20 + Math.random() * 14, 9 + Math.random() * 7, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      return finalizeColor(c, aniso);
    })(),
  );

  // Alpha-cutout snow-dusted conifer pine bough
  const pineNeedle = reg(
    (() => {
      const [c, ctx] = makeCanvas(256, 256);
      ctx.clearRect(0, 0, 256, 256);
      for (let branch = 0; branch < 9; branch++) {
        const y = 34 + branch * 22;
        const span = 28 + branch * 11;
        for (let side = -1; side <= 1; side += 2) {
          for (let n = 0; n < 14; n++) {
            const t = n / 13;
            const nx = 128 + side * span * t;
            const ny = y + t * 14;
            ctx.strokeStyle = n % 3 === 0 ? '#27422e' : '#1b3122';
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.moveTo(nx, ny);
            ctx.lineTo(nx + side * (10 + Math.random() * 12), ny + 10 + Math.random() * 12);
            ctx.stroke();
            if (Math.random() > 0.45 && t > 0.25) {
              ctx.strokeStyle = 'rgba(218,228,242,0.85)';
              ctx.lineWidth = 2.6;
              ctx.beginPath();
              ctx.moveTo(nx, ny - 1);
              ctx.lineTo(nx + side * 8, ny + 4);
              ctx.stroke();
            }
          }
        }
      }
      return finalizeColor(c, aniso);
    })(),
  );

  // Alpha-cutout feathered date palm frond
  const palmFrond = reg(
    (() => {
      const [c, ctx] = makeCanvas(128, 256);
      ctx.clearRect(0, 0, 128, 256);
      ctx.strokeStyle = '#5a6332';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(64, 250);
      ctx.lineTo(64, 14);
      ctx.stroke();
      for (let y = 26; y < 238; y += 9) {
        const w = Math.sin(((y - 16) / 230) * Math.PI) * 56;
        ctx.strokeStyle = y % 18 === 0 ? '#3e5d2c' : '#4f6e34';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(64, y);
        ctx.lineTo(64 - w, y - 16);
        ctx.moveTo(64, y);
        ctx.lineTo(64 + w, y - 16);
        ctx.stroke();
      }
      return finalizeColor(c, aniso);
    })(),
  );

  // Alpha-cutout wild roadside grass tuft
  const grassTuft = reg(
    (() => {
      const [c, ctx] = makeCanvas(256, 128);
      ctx.clearRect(0, 0, 256, 128);
      for (let i = 0; i < 42; i++) {
        const x = 18 + Math.random() * 220;
        const h = 42 + Math.random() * 76;
        const lean = (Math.random() - 0.5) * 44;
        ctx.strokeStyle = i % 3 === 0 ? '#6f7344' : i % 2 === 0 ? '#445930' : '#566838';
        ctx.lineWidth = 3 + Math.random() * 2;
        ctx.beginPath();
        ctx.moveTo(x, 128);
        ctx.quadraticCurveTo(x + lean * 0.4, 128 - h * 0.55, x + lean, 128 - h);
        ctx.stroke();
      }
      return finalizeColor(c, aniso);
    })(),
  );

  // --- 15. Architectural signage for airports & individual commercial buildings ---
  const shopSigns: Record<string, THREE.CanvasTexture> = {
    hotelHimalaya: reg(makeBuildingSign('HOTEL HIMALAYA', 'BOUTIQUE SUITES', '#241f1c', '#f0ece4', '#d4a657', aniso)),
    everestCafe: reg(makeBuildingSign('EVEREST CAFE', 'COFFEE & BAKERY', '#1f2b22', '#f2efe6', '#d8b068', aniso)),
    himalayanJava: reg(makeBuildingSign('HIMALAYAN JAVA', 'COFFEE · KATHMANDU', '#281d15', '#f5efe6', '#d4a657', aniso)),
    ktmDutyFree: reg(makeBuildingSign('KATHMANDU DUTY FREE', 'INTERNATIONAL HALL', '#1a2232', '#edf1f7', '#cfa458', aniso)),
    alMarwah: reg(makeBuildingSign('AL MARWAH HOTEL', 'DUBAI CREEK', '#121b2b', '#eef2f6', '#d2ae66', aniso)),
    dubaiMall: reg(makeBuildingSign('THE DUBAI MALL', 'DOWNTOWN DUBAI', '#141922', '#f5f1e8', '#d4af5c', aniso)),
    creekCafe: reg(makeBuildingSign('CREEK BISTRO', 'LOUNGE & DINING', '#1e1b18', '#f0eae0', '#c8a45c', aniso)),
    dxbLounge: reg(makeBuildingSign('EMIRATES LOUNGE', 'TERMINAL 3', '#1d1616', '#f5f0e8', '#c89b44', aniso)),
    oharePlaza: reg(makeBuildingSign("O'HARE PLAZA HOTEL", 'CONFERENCE CENTER', '#142030', '#eef3f8', '#7ba4d8', aniso)),
    lakeshore: reg(makeBuildingSign('LAKESHORE BISTRO', 'BAR & GRILL', '#1e242c', '#f0ece4', '#d4b472', aniso)),
    fallsInn: reg(makeBuildingSign('FALLS INN & SUITES', 'SIOUX FALLS', '#1c2836', '#eef2f6', '#d4b168', aniso)),
    siouxFallsDowntown: reg(makeBuildingSign('DOWNTOWN SIOUX FALLS', 'SOUTH DAKOTA', '#1a2534', '#eef2f6', '#d4b068', aniso)),
    prairieGrill: reg(makeBuildingSign('PRAIRIE GRILL', 'LOCAL KITCHEN', '#281f1a', '#f2ece2', '#c88c4a', aniso)),
    carRental: reg(makeBuildingSign('CAR RENTAL CENTER', 'EXPRESS PICKUP', '#182430', '#e6edf6', '#6da0d8', aniso)),
    vermillionWelcome: reg(makeBuildingSign('VERMILLION', 'SOUTH DAKOTA · EST. 1859', '#1a2634', '#f2eee6', '#d4b068', aniso)),
    cherryCoffee: reg(makeBuildingSign('CHERRY ST COFFEE', 'ROASTERY', '#261e18', '#f4ede2', '#d2a862', aniso)),
    mainMarket: reg(makeBuildingSign('MAIN ST MARKET', 'GROCERIES & DELI', '#1f2b22', '#eef2ea', '#c8a85c', aniso)),
    airCargo: reg(makeBuildingSign('AIR CARGO', 'FREIGHT TERMINAL', '#1c232d', '#e8edf4', '#d49a3a', aniso)),
  };

  const signKtm = reg(makeSignTexture('TRIBHUVAN INTERNATIONAL AIRPORT', 'KATHMANDU, NEPAL', '#141a26', '#cfa052', aniso));
  const signDubai = reg(makeSignTexture('DUBAI INTERNATIONAL AIRPORT', 'DUBAI, UNITED ARAB EMIRATES', '#101b2e', '#d2b068', aniso));
  const signChicago = reg(makeSignTexture("O'HARE INTERNATIONAL AIRPORT", 'CHICAGO, USA', '#101f34', '#7baee0', aniso));
  const signSiouxFalls = reg(makeSignTexture('SIOUX FALLS REGIONAL AIRPORT', 'SOUTH DAKOTA, USA', '#142234', '#d6b46c', aniso));

  const decalFz = reg(makeDecalTexture('flydubai', 'OPERATING EK 2154 / FZ 574', '#0b5ea8', '#f27d21', aniso));
  const decalEk = reg(makeDecalTexture('Emirates', 'EK 235 · BOEING 777-300ER', '#9e1c22', '#c89b44', aniso));
  const decalUa = reg(makeDecalTexture('UNITED', 'UA 2113 · BOEING 737-800', '#0f3b80', '#4f86d6', aniso));

  const celebrationTitle = reg(
    (() => {
      const [c, ctx] = makeCanvas(1536, 400);
      ctx.clearRect(0, 0, 1536, 400);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.shadowColor = 'rgba(246,193,92,0.95)';
      ctx.shadowBlur = 44;
      const g = ctx.createLinearGradient(0, 60, 0, 330);
      g.addColorStop(0, '#fff7dc');
      g.addColorStop(0.5, '#f5c768');
      g.addColorStop(1, '#c9882f');
      ctx.fillStyle = g;
      ctx.font = '700 104px "Cormorant Garamond", Georgia, serif';
      ctx.fillText('HAPPY NEW YEAR', 768, 128);
      ctx.font = '700 168px "Cormorant Garamond", Georgia, serif';
      ctx.fillText('2027!', 768, 282);
      return finalizeColor(c, aniso);
    })(),
  );

  const addressPlaque = reg(
    (() => {
      const [c, ctx] = makeCanvas(512, 160);
      ctx.fillStyle = '#1b150f';
      ctx.fillRect(0, 0, 512, 160);
      ctx.strokeStyle = '#d4aa5a';
      ctx.lineWidth = 8;
      ctx.strokeRect(10, 10, 492, 140);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#f3d085';
      ctx.font = 'bold 50px "Cormorant Garamond", Georgia, serif';
      ctx.fillText('208 E Cherry St', 256, 72);
      ctx.font = '600 26px "Plus Jakarta Sans", sans-serif';
      ctx.fillStyle = '#dec080';
      ctx.fillText('APT 101 · VERMILLION, SD', 256, 120);
      return finalizeColor(c, aniso);
    })(),
  );

  return {
    runway,
    runwayRough,
    runwayBump,
    taxiway,
    apron,
    apronRough,
    apronBump,
    grassGround,
    grassBump,
    desertGround,
    hangarWall,
    windsock,
    aircraftSkinBump,
    aircraftSkinRough,
    nepaliBrick,
    nepaliBrickBump,
    dubaiGlass,
    dubaiGlassRough,
    snowGround,
    snowBump,
    snowRoad,
    snowRoadRough,
    woodDoor,
    woodDoorBump,
    houseWindow,
    glowSprite,
    smokePuff,
    cloudPuff,
    snowflake,
    stuccoWall,
    stuccoBump,
    sidingWall,
    sidingBump,
    stoneWall,
    stoneBump,
    roofShingle,
    roofShingleBump,
    treeBark,
    treeBarkBump,
    leafCluster,
    pineNeedle,
    palmFrond,
    grassTuft,
    shopSigns,
    signKtm,
    signDubai,
    signChicago,
    signSiouxFalls,
    standMarking,
    decalFz,
    decalEk,
    decalUa,
    celebrationTitle,
    addressPlaque,
    dispose: () => all.forEach((t) => t.dispose()),
  };
}
