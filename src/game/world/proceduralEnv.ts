import * as THREE from 'three';

export type EnvMood = 'studio' | 'day' | 'sunrise' | 'sunset' | 'night' | 'storm';

const envCache = new Map<EnvMood, THREE.Texture>();

function createEquirectCanvas(mood: EnvMood): HTMLCanvasElement {
  const w = 256;
  const h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  if (mood === 'studio') {
    grad.addColorStop(0.0, '#1e3a5f');
    grad.addColorStop(0.32, '#0f172a');
    grad.addColorStop(0.5, '#1e293b');
    grad.addColorStop(0.55, '#090d16');
    grad.addColorStop(1.0, '#04070d');
  } else if (mood === 'sunrise') {
    grad.addColorStop(0.0, '#1e3a8a');
    grad.addColorStop(0.38, '#93c5fd');
    grad.addColorStop(0.49, '#fdba74');
    grad.addColorStop(0.54, '#7c2d12');
    grad.addColorStop(1.0, '#1c1917');
  } else if (mood === 'sunset') {
    grad.addColorStop(0.0, '#312e81');
    grad.addColorStop(0.34, '#7e22ce');
    grad.addColorStop(0.46, '#f97316');
    grad.addColorStop(0.53, '#fbbf24');
    grad.addColorStop(0.57, '#291524');
    grad.addColorStop(1.0, '#0c0a09');
  } else if (mood === 'night') {
    grad.addColorStop(0.0, '#050814');
    grad.addColorStop(0.42, '#0f1e3f');
    grad.addColorStop(0.52, '#1e293b');
    grad.addColorStop(1.0, '#03060c');
  } else if (mood === 'storm') {
    grad.addColorStop(0.0, '#1e293b');
    grad.addColorStop(0.42, '#334155');
    grad.addColorStop(0.52, '#475569');
    grad.addColorStop(1.0, '#0f172a');
  } else {
    grad.addColorStop(0.0, '#1d4ed8');
    grad.addColorStop(0.36, '#60a5fa');
    grad.addColorStop(0.49, '#e0f2fe');
    grad.addColorStop(0.53, '#3f6212');
    grad.addColorStop(1.0, '#14532d');
  }

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Soft reflection softboxes / sun bloom lobes so clearcoat paint gleams!
  if (mood === 'studio') {
    // Overhead circular ring light reflection
    ctx.fillStyle = 'rgba(224,242,254,0.9)';
    ctx.fillRect(20, 14, 216, 10);
    // Warm left & cool right studio softboxes
    ctx.fillStyle = 'rgba(255,237,213,0.75)';
    ctx.fillRect(32, 34, 48, 16);
    ctx.fillStyle = 'rgba(56,189,248,0.8)';
    ctx.fillRect(168, 30, 56, 18);
    // Orange accent floor strip
    ctx.fillStyle = 'rgba(255,90,31,0.55)';
    ctx.fillRect(0, 72, w, 6);
  } else if (mood === 'sunset' || mood === 'sunrise' || mood === 'day') {
    const sunX = mood === 'sunrise' ? w * 0.25 : mood === 'sunset' ? w * 0.72 : w * 0.5;
    const sunY = mood === 'day' ? h * 0.22 : h * 0.44;
    const rg = ctx.createRadialGradient(sunX, sunY, 2, sunX, sunY, 26);
    rg.addColorStop(0, mood === 'day' ? 'rgba(255,255,245,0.95)' : 'rgba(255,214,153,0.95)');
    rg.addColorStop(0.4, mood === 'day' ? 'rgba(255,255,240,0.4)' : 'rgba(251,146,60,0.45)');
    rg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = rg;
    ctx.fillRect(sunX - 28, sunY - 28, 56, 56);
  } else if (mood === 'night') {
    // Distant neon city horizon dots for glossy night reflections
    for (let i = 0; i < 42; i++) {
      ctx.fillStyle = i % 3 === 0 ? 'rgba(34,211,238,0.75)' : i % 3 === 1 ? 'rgba(255,140,66,0.7)' : 'rgba(254,240,138,0.65)';
      ctx.fillRect((i * 19) % w, 58 + (i % 5), 5, 3);
    }
  }

  return canvas;
}

export function getEnvironmentMap(renderer: THREE.WebGLRenderer, mood: EnvMood): THREE.Texture {
  const existing = envCache.get(mood);
  if (existing) return existing;

  const canvas = createEquirectCanvas(mood);
  const srcTex = new THREE.CanvasTexture(canvas);
  srcTex.mapping = THREE.EquirectangularReflectionMapping;
  srcTex.colorSpace = THREE.SRGBColorSpace;

  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const rt = pmrem.fromEquirectangular(srcTex);
  srcTex.dispose();
  pmrem.dispose();

  envCache.set(mood, rt.texture);
  return rt.texture;
}

export function pickEnvMood(hour: number, weather: string, isShowroom: boolean): EnvMood {
  if (isShowroom) return 'studio';
  if (weather === 'storm') return 'storm';
  if (hour < 5.5 || hour > 20.1) return 'night';
  if (hour >= 5.5 && hour < 8.4) return 'sunrise';
  if (hour >= 16.0 && hour <= 20.1) return 'sunset';
  return 'day';
}
