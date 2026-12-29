export type GraphicsPresetId = 'battery' | 'low' | 'medium' | 'high' | 'ultra' | 'auto';
export type WaterQualityId = 'simple' | 'medium' | 'high';

export interface GraphicsOverrides {
  shadows?: boolean;
  reflections?: boolean;
  waterQuality?: WaterQualityId;
  vegetationDensity?: number; // 0.4 .. 1.0
  vignette?: boolean;
}

export interface GraphicsConfig {
  id: Exclude<GraphicsPresetId, 'auto'>;
  label: string;
  dpr: number;
  shadows: boolean;
  shadowMapSize: number;
  drawDistance: number;
  rainCount: number;
  particleCount: number;
  trafficCount: number;
  antialias: boolean;
  showClouds: boolean;
  reflections: boolean;
  clearcoat: boolean;
  waterQuality: WaterQualityId;
  vegetationDensity: number;
  vignette: boolean;
  fpsCap: number; // 0 = uncapped
}

export const GRAPHICS_PRESETS: Record<Exclude<GraphicsPresetId, 'auto'>, GraphicsConfig> = {
  battery: {
    id: 'battery',
    label: 'Battery Saver',
    dpr: 0.75,
    shadows: false,
    shadowMapSize: 512,
    drawDistance: 270,
    rainCount: 150,
    particleCount: 45,
    trafficCount: 6,
    antialias: false,
    showClouds: false,
    reflections: false,
    clearcoat: false,
    waterQuality: 'simple',
    vegetationDensity: 0.45,
    vignette: false,
    fpsCap: 30
  },
  low: {
    id: 'low',
    label: 'Low',
    dpr: 1.0,
    shadows: false,
    shadowMapSize: 512,
    drawDistance: 360,
    rainCount: 280,
    particleCount: 75,
    trafficCount: 8,
    antialias: false,
    showClouds: true,
    reflections: true,
    clearcoat: false,
    waterQuality: 'simple',
    vegetationDensity: 0.65,
    vignette: false,
    fpsCap: 0
  },
  medium: {
    id: 'medium',
    label: 'Medium',
    dpr: 1.25,
    shadows: true,
    shadowMapSize: 1024,
    drawDistance: 500,
    rainCount: 520,
    particleCount: 115,
    trafficCount: 12,
    antialias: true,
    showClouds: true,
    reflections: true,
    clearcoat: true,
    waterQuality: 'medium',
    vegetationDensity: 0.85,
    vignette: true,
    fpsCap: 0
  },
  high: {
    id: 'high',
    label: 'High',
    dpr: 1.5,
    shadows: true,
    shadowMapSize: 2048,
    drawDistance: 660,
    rainCount: 860,
    particleCount: 165,
    trafficCount: 15,
    antialias: true,
    showClouds: true,
    reflections: true,
    clearcoat: true,
    waterQuality: 'high',
    vegetationDensity: 1.0,
    vignette: true,
    fpsCap: 0
  },
  ultra: {
    id: 'ultra',
    label: 'Ultra',
    dpr: 2.0,
    shadows: true,
    shadowMapSize: 2048,
    drawDistance: 840,
    rainCount: 1250,
    particleCount: 220,
    trafficCount: 18,
    antialias: true,
    showClouds: true,
    reflections: true,
    clearcoat: true,
    waterQuality: 'high',
    vegetationDensity: 1.0,
    vignette: true,
    fpsCap: 0
  }
};

export function resolveGraphicsConfig(
  preset: GraphicsPresetId,
  overrides?: GraphicsOverrides,
  autoTier?: Exclude<GraphicsPresetId, 'auto'>
): GraphicsConfig {
  let base: GraphicsConfig;
  if (preset === 'auto') {
    if (autoTier) {
      base = GRAPHICS_PRESETS[autoTier];
    } else {
      const isTouch = typeof window !== 'undefined' && ('ontouchstart' in window || navigator.maxTouchPoints > 0);
      const cores = typeof navigator !== 'undefined' ? navigator.hardwareConcurrency || 4 : 4;
      base = isTouch ? (cores >= 6 ? GRAPHICS_PRESETS.medium : GRAPHICS_PRESETS.low) : GRAPHICS_PRESETS.high;
    }
  } else {
    base = GRAPHICS_PRESETS[preset];
  }

  if (!overrides) return base;
  return {
    ...base,
    shadows: overrides.shadows ?? base.shadows,
    reflections: overrides.reflections ?? base.reflections,
    waterQuality: overrides.waterQuality ?? base.waterQuality,
    vegetationDensity: overrides.vegetationDensity ?? base.vegetationDensity,
    vignette: overrides.vignette ?? base.vignette
  };
}
