import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const outDir = path.resolve('public/icons');
fs.mkdirSync(outDir, { recursive: true });

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) {
      c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function encodePNG(width, height, rgba) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0;
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }
  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    signature,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', idat),
    pngChunk('IEND', Buffer.alloc(0))
  ]);
}

function lerp(a, b, t) {
  return a + (b - a) * Math.max(0, Math.min(1, t));
}

function clamp01(v) {
  return Math.max(0, Math.min(1, v));
}

function distToSegment(px, py, ax, ay, bx, by) {
  const vx = bx - ax;
  const vy = by - ay;
  const wx = px - ax;
  const wy = py - ay;
  const c1 = vx * wx + vy * wy;
  if (c1 <= 0) return Math.hypot(px - ax, py - ay);
  const c2 = vx * vx + vy * vy;
  if (c2 <= c1) return Math.hypot(px - bx, py - by);
  const b = c1 / c2;
  return Math.hypot(px - (ax + b * vx), py - (ay + b * vy));
}

function drawIcon(size, maskable = false) {
  const rgba = Buffer.alloc(size * size * 4);
  const cx = size * 0.5;
  const cy = size * 0.5;
  const scale = maskable ? 0.72 : 0.88;
  const rOuter = size * 0.42 * scale;
  const strokeW = size * 0.042 * scale;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const nx = x / size;
      const ny = y / size;
      const idx = (y * size + x) * 4;

      // Deep midnight gradient background
      let r = lerp(11, 20, nx * 0.55 + ny * 0.45);
      let g = lerp(18, 30, ny);
      let b = lerp(34, 68, nx * 0.4 + ny * 0.6);

      // Subtle horizon glow
      const glowD = Math.hypot((nx - 0.5) * 1.1, (ny - 0.58) * 1.4);
      const glow = Math.pow(clamp01(1 - glowD * 1.7), 2);
      r = lerp(r, 255, glow * 0.14);
      g = lerp(g, 90, glow * 0.1);
      b = lerp(b, 31, glow * 0.05);

      const dx = x - cx;
      const dy = y - cy;
      const dist = Math.hypot(dx, dy);
      const angle = Math.atan2(dy, dx); // -pi to pi

      // Speedometer arc (open at bottom)
      const inArcAngle = !(angle > 0.72 && angle < Math.PI - 0.72);
      if (inArcAngle) {
        const ringD = Math.abs(dist - rOuter);
        if (ringD < strokeW * 0.55) {
          const t = clamp01((angle + Math.PI) / (Math.PI * 2));
          const ar = lerp(255, 34, t * 0.9);
          const ag = lerp(112, 211, t);
          const ab = lerp(24, 238, t);
          const alpha = clamp01(1 - (ringD - strokeW * 0.35) / (strokeW * 0.2));
          r = lerp(r, ar, alpha);
          g = lerp(g, ag, alpha);
          b = lerp(b, ab, alpha);
        }
      }

      // Stylized "V" emblem coordinates normalized around center
      const ux = (dx / (size * scale));
      const uy = (dy / (size * scale));
      const leftLeg = distToSegment(ux, uy, -0.22, -0.18, -0.02, 0.21);
      const rightLeg = distToSegment(ux, uy, 0.22, -0.18, 0.02, 0.21);
      const accentLeg = distToSegment(ux, uy, 0.13, -0.18, -0.01, 0.11);

      const legW = 0.058;
      const whiteMask = clamp01(1 - (Math.min(leftLeg, rightLeg) - legW * 0.75) / 0.02);
      if (whiteMask > 0) {
        r = lerp(r, 248, whiteMask);
        g = lerp(g, 250, whiteMask);
        b = lerp(b, 252, whiteMask);
      }

      const orangeMask = clamp01(1 - (accentLeg - 0.024) / 0.015);
      if (orangeMask > 0 && ux > -0.04) {
        r = lerp(r, 255, orangeMask * 0.92);
        g = lerp(g, 90, orangeMask * 0.92);
        b = lerp(b, 31, orangeMask * 0.92);
      }

      // Bottom speed bar
      if (Math.abs(uy - 0.295) < 0.016 && Math.abs(ux) < 0.28) {
        const edge = clamp01(1 - Math.abs(ux) / 0.28);
        r = lerp(r, 34, edge * 0.85);
        g = lerp(g, 211, edge * 0.85);
        b = lerp(b, 238, edge * 0.85);
      }

      // Rounded square clip for non-maskable icons
      let a = 255;
      if (!maskable) {
        const rad = size * 0.21;
        const qx = Math.max(Math.abs(dx) - (size * 0.5 - rad), 0);
        const qy = Math.max(Math.abs(dy) - (size * 0.5 - rad), 0);
        const cornerD = Math.hypot(qx, qy) - rad;
        if (cornerD > 0) {
          a = Math.round(clamp01(1 - cornerD / 1.5) * 255);
        }
      }

      rgba[idx] = Math.round(clamp01(r / 255) * 255);
      rgba[idx + 1] = Math.round(clamp01(g / 255) * 255);
      rgba[idx + 2] = Math.round(clamp01(b / 255) * 255);
      rgba[idx + 3] = a;
    }
  }
  return encodePNG(size, size, rgba);
}

const files = [
  { name: 'icon-192.png', size: 192, maskable: false },
  { name: 'icon-512.png', size: 512, maskable: false },
  { name: 'maskable-512.png', size: 512, maskable: true },
  { name: 'apple-touch-icon.png', size: 180, maskable: true }
];

for (const f of files) {
  const buf = drawIcon(f.size, f.maskable);
  fs.writeFileSync(path.join(outDir, f.name), buf);
  console.log(`Generated ${f.name} (${buf.length} bytes)`);
}
