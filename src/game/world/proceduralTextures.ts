import * as THREE from 'three';

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

export interface ProceduralTextureSet {
  asphalt: THREE.CanvasTexture;
  dirt: THREE.CanvasTexture;
  terrainNoise: THREE.CanvasTexture;
  buildingFacade: THREE.CanvasTexture;
  garageFloor: THREE.CanvasTexture;
  checker: THREE.CanvasTexture;
}

let cached: ProceduralTextureSet | null = null;
const plateCache = new Map<string, THREE.CanvasTexture>();

export function getLicensePlateTexture(plateText: string): THREE.CanvasTexture {
  const clean = (plateText || 'VEL-01').toUpperCase().slice(0, 8);
  const hit = plateCache.get(clean);
  if (hit) return hit;

  const [c, ctx] = makeCanvas(256, 72);
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 256, 72);
  ctx.fillStyle = '#ff5a1f';
  ctx.fillRect(0, 0, 256, 10);
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 62, 256, 10);
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, 252, 68);
  ctx.fillStyle = '#1e3a8a';
  ctx.fillRect(4, 10, 26, 52);
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 12px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('SV', 17, 41);
  ctx.fillStyle = '#0f172a';
  ctx.font = '900 36px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(clean, 140, 38);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  plateCache.set(clean, tex);
  return tex;
}

export function getProceduralTextures(): ProceduralTextureSet {
  if (cached) return cached;

  // 1. High-Detail Asphalt Road: aggregate noise, wear tracks, subtle tar cracks, shoulders, curbs
  const [ac, actx] = makeCanvas(512, 512);
  actx.fillStyle = '#252b36';
  actx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 22000; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const v = 24 + Math.floor(Math.random() * 34);
    actx.fillStyle = `rgb(${v},${v + 2},${v + 6})`;
    actx.fillRect(x, y, Math.random() > 0.7 ? 2 : 1, Math.random() > 0.7 ? 2 : 1);
  }

  for (let i = 0; i < 6; i++) {
    actx.fillStyle = i % 2 === 0 ? 'rgba(15,20,28,0.16)' : 'rgba(62,72,88,0.12)';
    actx.fillRect(42 + Math.random() * 360, Math.random() * 440, 60 + Math.random() * 60, 40 + Math.random() * 80);
  }

  // Subtle hairline tar seams / cracks
  actx.strokeStyle = 'rgba(10,12,18,0.45)';
  actx.lineWidth = 1.5;
  for (let i = 0; i < 8; i++) {
    let cx = 56 + Math.random() * 400;
    let cy = Math.random() * 512;
    actx.beginPath();
    actx.moveTo(cx, cy);
    for (let s = 0; s < 5; s++) {
      cx += (Math.random() - 0.5) * 28;
      cy += (Math.random() - 0.3) * 24;
      actx.lineTo(cx, cy);
    }
    actx.stroke();
  }

  const gradL = actx.createLinearGradient(76, 0, 206, 0);
  gradL.addColorStop(0, 'rgba(0,0,0,0)');
  gradL.addColorStop(0.5, 'rgba(8,10,16,0.34)');
  gradL.addColorStop(1, 'rgba(0,0,0,0)');
  actx.fillStyle = gradL;
  actx.fillRect(76, 0, 130, 512);
  actx.fillRect(306, 0, 130, 512);

  // Outer concrete drainage shoulders
  actx.fillStyle = '#475569';
  actx.fillRect(0, 0, 18, 512);
  actx.fillRect(494, 0, 18, 512);

  // Red/white motorsport edge curbs
  for (let y = 0; y < 512; y += 64) {
    actx.fillStyle = (y / 64) % 2 === 0 ? '#dc2626' : '#e2e8f0';
    actx.fillRect(10, y, 10, 64);
    actx.fillRect(492, y, 10, 64);
  }

  actx.fillStyle = '#e2e8f0';
  actx.fillRect(28, 0, 8, 512);
  actx.fillRect(476, 0, 8, 512);

  // Double dashed golden center divider
  actx.fillStyle = '#facc15';
  for (let y = 0; y < 512; y += 128) {
    actx.fillRect(247, y + 10, 7, 72);
    actx.fillRect(258, y + 10, 7, 72);
  }

  const asphalt = new THREE.CanvasTexture(ac);
  asphalt.wrapS = THREE.RepeatWrapping;
  asphalt.wrapT = THREE.RepeatWrapping;
  asphalt.anisotropy = 8;
  asphalt.colorSpace = THREE.SRGBColorSpace;

  // 2. Dirt / Off-road trail
  const [dc, dctx] = makeCanvas(256, 256);
  dctx.fillStyle = '#9a6e43';
  dctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 11000; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const r = 110 + Math.floor(Math.random() * 75);
    const g = Math.floor(r * 0.72);
    const b = Math.floor(r * 0.44);
    dctx.fillStyle = `rgb(${r},${g},${b})`;
    dctx.fillRect(x, y, 3, 2);
  }
  dctx.fillStyle = 'rgba(62,38,18,0.36)';
  dctx.fillRect(52, 0, 38, 256);
  dctx.fillRect(166, 0, 38, 256);
  dctx.fillStyle = 'rgba(190,152,102,0.22)';
  dctx.fillRect(108, 0, 40, 256);
  const dirt = new THREE.CanvasTexture(dc);
  dirt.wrapS = THREE.RepeatWrapping;
  dirt.wrapT = THREE.RepeatWrapping;
  dirt.anisotropy = 4;
  dirt.colorSpace = THREE.SRGBColorSpace;

  // 3. Organic terrain micro-detail
  const [tc, tctx] = makeCanvas(256, 256);
  tctx.fillStyle = '#f8f8f8';
  tctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 9000; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const v = 205 + Math.floor(Math.random() * 50);
    tctx.fillStyle = `rgb(${v},${v},${v})`;
    tctx.fillRect(x, y, 2 + (i % 2), 2 + (i % 2));
  }
  const terrainNoise = new THREE.CanvasTexture(tc);
  terrainNoise.wrapS = THREE.RepeatWrapping;
  terrainNoise.wrapT = THREE.RepeatWrapping;
  terrainNoise.repeat.set(44, 44);

  // 4. Modern Glass Skyscraper Facade with mullions & warm/cool windows
  const [bc, bctx] = makeCanvas(256, 512);
  bctx.fillStyle = '#1f2b3f';
  bctx.fillRect(0, 0, 256, 512);
  for (let y = 0; y < 512; y += 28) {
    bctx.fillStyle = '#131c2b';
    bctx.fillRect(0, y, 256, 6);
    for (let x = 6; x < 250; x += 26) {
      const lit = Math.random();
      if (lit > 0.74) {
        const g = bctx.createLinearGradient(x, y + 6, x, y + 24);
        if (lit > 0.9) {
          g.addColorStop(0, '#fef08a');
          g.addColorStop(1, '#f59e0b');
        } else {
          g.addColorStop(0, '#bae6fd');
          g.addColorStop(1, '#38bdf8');
        }
        bctx.fillStyle = g;
      } else {
        bctx.fillStyle = lit > 0.4 ? '#2b3f5e' : '#24354f';
      }
      bctx.fillRect(x, y + 7, 19, 18);
    }
  }
  const buildingFacade = new THREE.CanvasTexture(bc);
  buildingFacade.wrapS = THREE.RepeatWrapping;
  buildingFacade.wrapT = THREE.RepeatWrapping;
  buildingFacade.colorSpace = THREE.SRGBColorSpace;

  // 5. Garage turntable floor
  const [gc, gctx] = makeCanvas(512, 512);
  const bgGrad = gctx.createRadialGradient(256, 256, 24, 256, 256, 256);
  bgGrad.addColorStop(0, '#1f2937');
  bgGrad.addColorStop(0.65, '#111827');
  bgGrad.addColorStop(1, '#0b101b');
  gctx.fillStyle = bgGrad;
  gctx.fillRect(0, 0, 512, 512);
  gctx.strokeStyle = 'rgba(148,163,184,0.14)';
  gctx.lineWidth = 2;
  for (let i = 0; i <= 512; i += 64) {
    gctx.beginPath();
    gctx.moveTo(i, 0);
    gctx.lineTo(i, 512);
    gctx.stroke();
    gctx.beginPath();
    gctx.moveTo(0, i);
    gctx.lineTo(512, i);
    gctx.stroke();
  }
  gctx.strokeStyle = '#ff5a1f';
  gctx.lineWidth = 7;
  gctx.beginPath();
  gctx.arc(256, 256, 198, 0, Math.PI * 2);
  gctx.stroke();
  gctx.strokeStyle = 'rgba(34,211,238,0.65)';
  gctx.lineWidth = 3;
  gctx.beginPath();
  gctx.arc(256, 256, 216, 0, Math.PI * 2);
  gctx.stroke();
  const garageFloor = new THREE.CanvasTexture(gc);
  garageFloor.colorSpace = THREE.SRGBColorSpace;

  // 6. Checkered start/finish line
  const [cc, cctx] = makeCanvas(256, 64);
  for (let y = 0; y < 64; y += 16) {
    for (let x = 0; x < 256; x += 16) {
      cctx.fillStyle = ((x + y) / 16) % 2 === 0 ? '#f8fafc' : '#0f172a';
      cctx.fillRect(x, y, 16, 16);
    }
  }
  const checker = new THREE.CanvasTexture(cc);
  checker.colorSpace = THREE.SRGBColorSpace;

  cached = { asphalt, dirt, terrainNoise, buildingFacade, garageFloor, checker };
  return cached;
}
