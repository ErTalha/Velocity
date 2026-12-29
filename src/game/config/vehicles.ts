export type VehicleId = 'veloce_rgt' | 'solis_apex' | 'atlas_dune';
export type VehicleClass = 'Sports' | 'Supercar' | 'Off-Road';
export type WheelStyle = 'twin5' | 'mesh' | 'offroad';
export type SpoilerStyle = 'none' | 'lip' | 'gt_wing';
export type DecalStyle = 'none' | 'stripe' | 'side_bolt';

export interface VehicleCustomizations {
  paintColor: string;
  secondaryColor: string;
  wheelStyle: WheelStyle;
  wheelColor: string;
  windowTint: number; // 0.1 to 0.9
  spoiler: SpoilerStyle;
  suspensionOffset: number; // -0.06 (low) to +0.08 (lifted)
  underglow: string | null;
  decal: DecalStyle;
  plate: string;
}

export interface VehicleUpgrades {
  engine: number; // 0..5
  transmission: number; // 0..5
  brakes: number; // 0..5
  tires: number; // 0..5
  suspension: number; // 0..5
  nitro: number; // 0..5
}

export interface VehicleSpec {
  id: VehicleId;
  name: string;
  brand: string;
  category: VehicleClass;
  price: number;
  tagline: string;
  defaultColor: string;
  defaultSecondary: string;
  // Core gameplay physics numbers
  topSpeedKmh: number;
  acceleration: number; // m/s^2 base
  braking: number;
  handling: number; // steering/corner grip
  driftFactor: number; // higher = easier playful drift
  offroadGrip: number; // 0..1 relative to asphalt
  weightKg: number;
  nitroCapacity: number; // seconds-equivalent
  nitroPower: number;
  // Visual dimensions
  length: number;
  width: number;
  height: number;
  wheelbase: number;
  wheelRadius: number;
  rideHeight: number;
  bodyStyle: 'coupe' | 'supercar' | 'suv';
}

export const DEFAULT_UPGRADES: VehicleUpgrades = {
  engine: 0,
  transmission: 0,
  brakes: 0,
  tires: 0,
  suspension: 0,
  nitro: 0
};

export const UPGRADE_META: {
  key: keyof VehicleUpgrades;
  label: string;
  shortDesc: string;
  baseCost: number;
}[] = [
  { key: 'engine', label: 'Engine', shortDesc: 'Horsepower & top speed', baseCost: 1200 },
  { key: 'transmission', label: 'Gearbox', shortDesc: 'Shift snap & accel curve', baseCost: 1000 },
  { key: 'brakes', label: 'Brakes', shortDesc: 'Shorter stopping distance', baseCost: 850 },
  { key: 'tires', label: 'Tires', shortDesc: 'Cornering grip & traction', baseCost: 1100 },
  { key: 'suspension', label: 'Suspension', shortDesc: 'Stability & bump control', baseCost: 950 },
  { key: 'nitro', label: 'Nitro System', shortDesc: 'Boost tank & thrust', baseCost: 1050 }
];

export function getUpgradeCost(key: keyof VehicleUpgrades, currentLevel: number): number {
  const meta = UPGRADE_META.find((m) => m.key === key);
  const base = meta ? meta.baseCost : 1000;
  return Math.round(base * Math.pow(1.65, currentLevel));
}

export const VEHICLES: VehicleSpec[] = [
  {
    id: 'veloce_rgt',
    name: 'Veloce R-GT',
    brand: 'Korsakov Motors',
    category: 'Sports',
    price: 0,
    tagline: 'Razor-sharp rear-bias coupe tuned for canyon switchbacks and sweeping drifts.',
    defaultColor: '#ff4d1a',
    defaultSecondary: '#111827',
    topSpeedKmh: 258,
    acceleration: 15.2,
    braking: 22.0,
    handling: 1.0,
    driftFactor: 1.05,
    offroadGrip: 0.68,
    weightKg: 1380,
    nitroCapacity: 100,
    nitroPower: 1.38,
    length: 4.5,
    width: 1.98,
    height: 1.28,
    wheelbase: 2.75,
    wheelRadius: 0.36,
    rideHeight: 0.24,
    bodyStyle: 'coupe'
  },
  {
    id: 'solis_apex',
    name: 'Solis Apex',
    brand: 'Aurelia Dynamics',
    category: 'Supercar',
    price: 42000,
    tagline: 'Low-slung mid-engine wedge built for triple-digit coastal straights and circuit glory.',
    defaultColor: '#06b6d4',
    defaultSecondary: '#0f172a',
    topSpeedKmh: 332,
    acceleration: 19.8,
    braking: 27.5,
    handling: 1.18,
    driftFactor: 0.92,
    offroadGrip: 0.56,
    weightKg: 1290,
    nitroCapacity: 115,
    nitroPower: 1.48,
    length: 4.65,
    width: 2.08,
    height: 1.12,
    wheelbase: 2.82,
    wheelRadius: 0.36,
    rideHeight: 0.19,
    bodyStyle: 'supercar'
  },
  {
    id: 'atlas_dune',
    name: 'Atlas Dune X',
    brand: 'RidgeLine Built',
    category: 'Off-Road',
    price: 26000,
    tagline: 'Long-travel AWD trail monster that devours desert dunes, dirt roads, and steep passes.',
    defaultColor: '#eab308',
    defaultSecondary: '#1f2937',
    topSpeedKmh: 214,
    acceleration: 13.6,
    braking: 20.5,
    handling: 0.92,
    driftFactor: 1.12,
    offroadGrip: 0.98,
    weightKg: 2180,
    nitroCapacity: 125,
    nitroPower: 1.32,
    length: 4.82,
    width: 2.12,
    height: 1.78,
    wheelbase: 2.95,
    wheelRadius: 0.45,
    rideHeight: 0.42,
    bodyStyle: 'suv'
  }
];

export const PAINT_SWATCHES = [
  '#ff4d1a', // Velocity Orange
  '#06b6d4', // Solis Cyan
  '#eab308', // Desert Gold
  '#ef4444', // Crimson Flare
  '#22c55e', // Emerald Pulse
  '#3b82f6', // Cobalt Electric
  '#a855f7', // Ultraviolet
  '#f8fafc', // Pearl White
  '#1e293b', // Stealth Slate
  '#ec4899'  // Sunset Rose
];

export const UNDERGLOW_OPTIONS: { label: string; value: string | null }[] = [
  { label: 'Off', value: null },
  { label: 'Cyan', value: '#22d3ee' },
  { label: 'Orange', value: '#ff5a1f' },
  { label: 'Violet', value: '#a855f7' },
  { label: 'Emerald', value: '#10b981' },
  { label: 'White', value: '#f8fafc' }
];

export function getVehicleSpec(id: VehicleId): VehicleSpec {
  return VEHICLES.find((v) => v.id === id) ?? VEHICLES[0];
}

export function getDefaultCustomization(id: VehicleId): VehicleCustomizations {
  const spec = getVehicleSpec(id);
  return {
    paintColor: spec.defaultColor,
    secondaryColor: spec.defaultSecondary,
    wheelStyle: spec.bodyStyle === 'suv' ? 'offroad' : spec.bodyStyle === 'supercar' ? 'mesh' : 'twin5',
    wheelColor: spec.bodyStyle === 'supercar' ? '#d4d4d8' : '#1f2937',
    windowTint: 0.65,
    spoiler: spec.bodyStyle === 'supercar' ? 'gt_wing' : spec.bodyStyle === 'coupe' ? 'lip' : 'none',
    suspensionOffset: 0,
    underglow: null,
    decal: spec.bodyStyle === 'coupe' ? 'stripe' : 'none',
    plate: spec.id === 'veloce_rgt' ? 'VEL-01' : spec.id === 'solis_apex' ? 'APEX-9' : 'DUNE-X'
  };
}

export interface EffectiveStats {
  topSpeedKmh: number;
  acceleration: number;
  braking: number;
  handling: number;
  offroadGrip: number;
  nitroCapacity: number;
  nitroPower: number;
  rating: number; // 0..100 display index
  // Normalized 0..100 display bars
  speedScore: number;
  accelScore: number;
  handlingScore: number;
  brakeScore: number;
  offroadScore: number;
  nitroScore: number;
}

export function computeEffectiveStats(spec: VehicleSpec, upg: VehicleUpgrades): EffectiveStats {
  const topSpeedKmh = spec.topSpeedKmh * (1 + upg.engine * 0.038 + upg.transmission * 0.012);
  const acceleration = spec.acceleration * (1 + upg.engine * 0.055 + upg.transmission * 0.048);
  const braking = spec.braking * (1 + upg.brakes * 0.085);
  const handling = spec.handling * (1 + upg.tires * 0.06 + upg.suspension * 0.045);
  const offroadGrip = Math.min(1.08, spec.offroadGrip + upg.tires * 0.025 + upg.suspension * 0.02);
  const nitroCapacity = spec.nitroCapacity * (1 + upg.nitro * 0.14);
  const nitroPower = spec.nitroPower + upg.nitro * 0.045;

  const speedScore = Math.min(100, Math.round((topSpeedKmh / 410) * 100));
  const accelScore = Math.min(100, Math.round((acceleration / 30) * 100));
  const handlingScore = Math.min(100, Math.round((handling / 1.75) * 100));
  const brakeScore = Math.min(100, Math.round((braking / 38) * 100));
  const offroadScore = Math.min(100, Math.round((offroadGrip / 1.08) * 100));
  const nitroScore = Math.min(100, Math.round(((nitroCapacity / 210) * 0.6 + ((nitroPower - 1) / 0.8) * 0.4) * 100));
  const rating = Math.round((speedScore + accelScore + handlingScore + brakeScore) / 4);

  return {
    topSpeedKmh,
    acceleration,
    braking,
    handling,
    offroadGrip,
    nitroCapacity,
    nitroPower,
    rating,
    speedScore,
    accelScore,
    handlingScore,
    brakeScore,
    offroadScore,
    nitroScore
  };
}
