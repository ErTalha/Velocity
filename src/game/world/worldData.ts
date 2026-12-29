import * as THREE from 'three';

export interface RoadSample {
  x: number;
  y: number;
  z: number;
  tx: number; // unit tangent x
  tz: number; // unit tangent z
  nx: number; // unit normal (right) x
  nz: number; // unit normal (right) z
  width: number;
  surface: 'asphalt' | 'dirt' | 'bridge';
  t: number;
}

export interface BuildingDef {
  id: string;
  x: number;
  z: number;
  w: number;
  d: number;
  h: number;
  color: string;
  accent: string;
  kind: 'tower' | 'midrise' | 'garage' | 'petrol' | 'grandstand';
  yaw?: number;
}

export interface LandmarkDef {
  id: string;
  name: string;
  kind: 'garage' | 'petrol' | 'viewpoint' | 'circuit' | 'school' | 'drift' | 'harbor' | 'desert';
  x: number;
  z: number;
  yaw: number;
  description: string;
}

export interface CollectibleDef {
  id: string;
  x: number;
  z: number;
  label: string;
}

export interface CheckpointDef {
  x: number;
  z: number;
  yaw: number;
  radius: number;
  isFinish?: boolean;
  isParkingBox?: boolean;
}

export const WORLD_SIZE = 900;
export const WATER_LEVEL = -1.6;

// Main Loop Highway control points (counter-clockwise from South-Center)
const MAIN_LOOP_POINTS: [number, number, number][] = [
  [0, 0.08, 118],
  [85, 0.08, 118],
  [148, 0.08, 102],
  [172, 0.08, 42],
  [168, 0.08, -32],
  [142, 0.08, -108],
  [78, 0.08, -148],
  [0, 0.08, -158],
  [-86, 0.08, -144],
  [-152, 0.08, -98],
  [-176, 0.08, -28],
  [-168, 0.08, 52],
  [-136, 0.08, 106],
  [-74, 0.08, 120]
];

// Cross-town Boulevard (connects West Proving Grounds to Downtown to East Drift Plaza)
const BLVD_POINTS: [number, number, number][] = [
  [-168, 0.08, 12],
  [-92, 0.08, 12],
  [0, 0.08, 12],
  [88, 0.08, 12],
  [166, 0.08, 12]
];

// North-South Avenue (Downtown spine down to Harbor Pier / Arch Bridge)
const AVENUE_POINTS: [number, number, number][] = [
  [0, 0.08, -154],
  [0, 0.08, -74],
  [0, 0.08, 12],
  [0, 0.08, 118],
  [0, 2.2, 168],   // Arch bridge rise
  [0, 0.15, 224],  // South peninsula island road
  [68, 0.15, 234],
  [112, 0.15, 194],
  [124, 0.08, 114]
];

// Off-Road Dirt Trail winding through Northeast forest & desert mesa
const DIRT_TRAIL_POINTS: [number, number, number][] = [
  [78, 0.12, -148],
  [118, 0.25, -198],
  [196, 0.45, -190],
  [248, 0.5, -124],
  [252, 0.35, -36],
  [234, 0.2, 48],
  [172, 0.08, 42]
];

export const MAIN_LOOP_CURVE = new THREE.CatmullRomCurve3(
  MAIN_LOOP_POINTS.map(([x, y, z]) => new THREE.Vector3(x, y, z)),
  true,
  'catmullrom',
  0.45
);

export const BLVD_CURVE = new THREE.CatmullRomCurve3(
  BLVD_POINTS.map(([x, y, z]) => new THREE.Vector3(x, y, z)),
  false,
  'catmullrom',
  0.35
);

export const AVENUE_CURVE = new THREE.CatmullRomCurve3(
  AVENUE_POINTS.map(([x, y, z]) => new THREE.Vector3(x, y, z)),
  false,
  'catmullrom',
  0.4
);

export const DIRT_CURVE = new THREE.CatmullRomCurve3(
  DIRT_TRAIL_POINTS.map(([x, y, z]) => new THREE.Vector3(x, y, z)),
  false,
  'catmullrom',
  0.5
);

function buildSamples(
  curve: THREE.CatmullRomCurve3,
  count: number,
  width: number,
  surface: 'asphalt' | 'dirt' | 'bridge'
): RoadSample[] {
  const out: RoadSample[] = [];
  for (let i = 0; i < count; i++) {
    const t = i / (curve.closed ? count : Math.max(1, count - 1));
    const p = curve.getPointAt(t);
    const tan = curve.getTangentAt(t);
    const len = Math.hypot(tan.x, tan.z) || 1;
    const tx = tan.x / len;
    const tz = tan.z / len;
    const nx = -tz;
    const nz = tx;
    const isBridge = surface === 'asphalt' && p.y > 0.7;
    out.push({
      x: p.x,
      y: p.y,
      z: p.z,
      tx,
      tz,
      nx,
      nz,
      width,
      surface: isBridge ? 'bridge' : surface,
      t
    });
  }
  return out;
}

export const MAIN_LOOP_SAMPLES = buildSamples(MAIN_LOOP_CURVE, 180, 16, 'asphalt');
export const BLVD_SAMPLES = buildSamples(BLVD_CURVE, 64, 14, 'asphalt');
export const AVENUE_SAMPLES = buildSamples(AVENUE_CURVE, 96, 14, 'asphalt');
export const DIRT_SAMPLES = buildSamples(DIRT_CURVE, 84, 10.5, 'dirt');

const ALL_ROAD_SAMPLES = [
  ...MAIN_LOOP_SAMPLES,
  ...BLVD_SAMPLES,
  ...AVENUE_SAMPLES,
  ...DIRT_SAMPLES
];

// Fast spatial check for road proximity (coarse stride = 3 for O(n/3) speed)
function nearestRoadInfo(x: number, z: number): { dist: number; sample: RoadSample } {
  let bestD2 = Infinity;
  let best = ALL_ROAD_SAMPLES[0];
  for (let i = 0; i < ALL_ROAD_SAMPLES.length; i += 3) {
    const s = ALL_ROAD_SAMPLES[i];
    const dx = x - s.x;
    const dz = z - s.z;
    const d2 = dx * dx + dz * dz;
    if (d2 < bestD2) {
      bestD2 = d2;
      best = s;
    }
  }
  return { dist: Math.sqrt(bestD2), sample: best };
}

// Flat zone helpers: Downtown, Drift Plaza, Driving School Proving Grounds
function flatPadFactor(x: number, z: number): number {
  // Downtown grid
  const dCenter = Math.max(Math.abs(x) - 102, Math.abs(z - 16) - 86, 0);
  const fCenter = Math.max(0, Math.min(1, 1 - dCenter / 24));
  // Drift Plaza (east south inside loop)
  const dDrift = Math.hypot(x - 110, z - 66);
  const fDrift = Math.max(0, Math.min(1, 1 - Math.max(0, dDrift - 34) / 14));
  // Proving Grounds / Parking Lot (west side)
  const dSchool = Math.max(Math.abs(x + 114) - 42, Math.abs(z - 58) - 34, 0);
  const fSchool = Math.max(0, Math.min(1, 1 - dSchool / 14));
  return Math.max(fCenter, fDrift, fSchool);
}

// Deterministic terrain heightfield
export function getRawTerrainHeight(x: number, z: number): number {
  // Ocean bay in the south (with raised peninsula island around z=225, x=55)
  const peninsula = Math.exp(-((x - 52) * (x - 52) / (98 * 98) + (z - 222) * (z - 222) / (46 * 46)));
  if (z > 142) {
    const shoreT = Math.max(0, Math.min(1, (z - 142) / 38));
    const seaDepth = -3.8 * shoreT;
    return seaDepth * (1 - peninsula * 1.15) + peninsula * 0.2;
  }

  // Rolling hills, mountains in the north, desert mesas in the east
  let h =
    Math.sin(x * 0.011) * Math.cos(z * 0.012) * 3.8 +
    Math.sin(x * 0.024 + 1.2) * Math.sin(z * 0.021 - 0.5) * 1.8;

  // Northern alpine ridge behind highway
  if (z < -175) {
    const mT = Math.min(1, (-175 - z) / 160);
    h += mT * mT * 42 + Math.abs(Math.sin(x * 0.028)) * mT * 14;
  }
  // Distant western/eastern hills
  const edgeD = Math.max(0, Math.hypot(x, z) - 210);
  h += Math.min(28, edgeD * 0.095) * (0.65 + 0.35 * Math.sin(x * 0.018 + z * 0.014));

  // Keep valley floor mostly gentle
  const valleyMask = Math.max(0, Math.min(1, (Math.hypot(x, z) - 165) / 60));
  h *= 0.25 + valleyMask * 0.75;

  // Smooth beach slope near coast
  if (z > 120) {
    const beachT = (z - 120) / 22;
    h *= 1 - beachT;
  }
  return h;
}

export function getTerrainHeight(x: number, z: number): number {
  const raw = getRawTerrainHeight(x, z);
  const pad = flatPadFactor(x, z);
  const { dist, sample } = nearestRoadInfo(x, z);

  // On bridge, ground below stays water!
  if (sample.surface === 'bridge' && dist < sample.width * 0.85) {
    return sample.y;
  }

  const roadHalf = sample.width * 0.58;
  let roadBlend = 0;
  if (dist < roadHalf + 18) {
    roadBlend = Math.max(0, Math.min(1, 1 - Math.max(0, dist - roadHalf) / 18));
    roadBlend = roadBlend * roadBlend * (3 - 2 * roadBlend);
  }

  let h = raw * (1 - pad);
  if (sample.surface !== 'bridge') {
    h = h * (1 - roadBlend) + (sample.y - 0.04) * roadBlend;
  }
  // Clamp ocean coast strictly below sea level unless on peninsula/bridge
  if (z > 144) {
    const peninsula = Math.exp(-((x - 52) * (x - 52) / (98 * 98) + (z - 222) * (z - 222) / (46 * 46)));
    if (peninsula < 0.35) {
      return Math.min(h, -0.35);
    }
  }
  return h;
}

export function getDriveSurface(x: number, z: number): {
  height: number;
  surface: 'asphalt' | 'dirt' | 'sand' | 'grass' | 'bridge';
} {
  // Check bridge corridor first (exact elevated deck!)
  if (Math.abs(x) < 9 && z > 122 && z < 218) {
    const { dist, sample } = nearestRoadInfo(x, z);
    if (sample.surface === 'bridge' && dist < sample.width * 0.56) {
      return { height: sample.y, surface: 'bridge' };
    }
  }

  // Flat pads (drift plaza, proving grounds, downtown)
  if (Math.hypot(x - 110, z - 66) < 35) {
    return { height: 0.06, surface: 'asphalt' };
  }
  if (Math.abs(x + 114) < 41 && Math.abs(z - 58) < 33) {
    return { height: 0.06, surface: 'asphalt' };
  }

  const { dist, sample } = nearestRoadInfo(x, z);
  if (dist < sample.width * 0.55) {
    return {
      height: sample.y,
      surface: sample.surface
    };
  }

  const h = getTerrainHeight(x, z);
  if (z > 120 && z < 160 && h > -0.6) {
    return { height: h, surface: 'sand' };
  }
  if (x > 165 && z > -150 && z < 130) {
    return { height: h, surface: 'sand' };
  }
  return { height: h, surface: 'grass' };
}

export function isOnRoad(x: number, z: number, margin = 2.5): boolean {
  const { dist, sample } = nearestRoadInfo(x, z);
  return dist < sample.width * 0.5 + margin;
}

export function getNearestRoadPoint(x: number, z: number): RoadSample {
  return nearestRoadInfo(x, z).sample;
}

// Buildings — downtown skyline, garage, petrol stations, grandstands
export const BUILDINGS: BuildingDef[] = [
  // North-West Downtown block
  { id: 't1', x: -34, z: -22, w: 20, d: 22, h: 48, color: '#1e293b', accent: '#22d3ee', kind: 'tower' },
  { id: 't2', x: -64, z: -24, w: 22, d: 18, h: 34, color: '#273449', accent: '#38bdf8', kind: 'midrise' },
  { id: 't3', x: -36, z: -58, w: 22, d: 20, h: 64, color: '#162032', accent: '#f97316', kind: 'tower' },
  { id: 't4', x: -68, z: -62, w: 20, d: 20, h: 28, color: '#334155', accent: '#fbbf24', kind: 'midrise' },
  // North-East Downtown block
  { id: 't5', x: 34, z: -24, w: 22, d: 20, h: 56, color: '#1b263b', accent: '#22d3ee', kind: 'tower' },
  { id: 't6', x: 64, z: -22, w: 18, d: 18, h: 32, color: '#293548', accent: '#a855f7', kind: 'midrise' },
  { id: 't7', x: 36, z: -62, w: 24, d: 20, h: 72, color: '#0f172a', accent: '#ff5a1f', kind: 'tower' },
  { id: 't8', x: 68, z: -60, w: 20, d: 22, h: 40, color: '#1e293b', accent: '#38bdf8', kind: 'tower' },
  // South-West block (includes Solis Garage!)
  { id: 'garage_hq', x: -38, z: 48, w: 26, d: 20, h: 11, color: '#1e293b', accent: '#ff5a1f', kind: 'garage' },
  { id: 't9', x: -72, z: 54, w: 18, d: 18, h: 22, color: '#334155', accent: '#22d3ee', kind: 'midrise' },
  { id: 't10', x: -40, z: 84, w: 22, d: 16, h: 26, color: '#1e293b', accent: '#fbbf24', kind: 'midrise' },
  // South-East block (includes Petrol Station & Grandstand near Drift Plaza)
  { id: 'petrol_1', x: 36, z: 46, w: 18, d: 14, h: 6.5, color: '#f8fafc', accent: '#ff5a1f', kind: 'petrol' },
  { id: 't11', x: 40, z: 84, w: 24, d: 18, h: 30, color: '#1e293b', accent: '#22d3ee', kind: 'midrise' },
  { id: 'grandstand_1', x: 110, z: 108, w: 32, d: 9, h: 9.5, color: '#1f2937', accent: '#ff5a1f', kind: 'grandstand', yaw: Math.PI },
  // Highway Petrol Station (north)
  { id: 'petrol_2', x: -34, z: -116, w: 18, d: 12, h: 6.2, color: '#f1f5f9', accent: '#06b6d4', kind: 'petrol' },
  // Harbor towers
  { id: 't12', x: 42, z: 226, w: 16, d: 16, h: 24, color: '#1e293b', accent: '#38bdf8', kind: 'midrise' },
  { id: 't13', x: 76, z: 212, w: 14, d: 14, h: 16, color: '#334155', accent: '#fbbf24', kind: 'midrise' }
];

// Named map landmarks for GPS & Fast Travel
export const LANDMARKS: LandmarkDef[] = [
  { id: 'lm_garage', name: 'Solis Garage HQ', kind: 'garage', x: -38, z: 32, yaw: 0, description: 'Customize paint, aero & performance upgrades.' },
  { id: 'lm_petrol', name: 'Harbor Fuel Plaza', kind: 'petrol', x: 36, z: 32, yaw: 0, description: 'Refuel stop & night-lit canopy.' },
  { id: 'lm_circuit', name: 'Bayfront Start Gate', kind: 'circuit', x: 0, z: 118, yaw: Math.PI / 2, description: 'Main Ring Highway start/finish straight.' },
  { id: 'lm_drift', name: 'Apex Drift Plaza', kind: 'drift', x: 110, z: 66, yaw: 0, description: 'Wide tarmac circle for chaining drifts.' },
  { id: 'lm_school', name: 'Proving Grounds', kind: 'school', x: -114, z: 58, yaw: Math.PI / 2, description: 'Driving School slalom & precision bay.' },
  { id: 'lm_harbor', name: 'Arch Bridge Overlook', kind: 'harbor', x: 0, z: 192, yaw: 0, description: 'Scenic bay crossing toward the peninsula.' },
  { id: 'lm_desert', name: 'Redrock Trailhead', kind: 'desert', x: 244, z: -84, yaw: Math.PI, description: 'Dusty off-road dunes & ridge climbs.' },
  { id: 'lm_view', name: 'North Pine Summit', kind: 'viewpoint', x: 0, z: -158, yaw: -Math.PI / 2, description: 'Sweeping mountain vista overlooking Solis.' }
];

// 8 Collectible glowing energy beacons across the open world
export const COLLECTIBLES: CollectibleDef[] = [
  { id: 'col_bridge', x: 0, z: 168, label: 'Arch Bridge Crest' },
  { id: 'col_peninsula', x: 76, z: 234, label: 'Marina Island Curve' },
  { id: 'col_drift', x: 110, z: 66, label: 'Drift Plaza Apex' },
  { id: 'col_north', x: 0, z: -158, label: 'Pine Pass Overlook' },
  { id: 'col_desert', x: 248, z: -124, label: 'Desert Mesa Trail' },
  { id: 'col_forest', x: 196, z: -190, label: 'Timber Switchback' },
  { id: 'col_school', x: -114, z: 58, label: 'Proving Grounds Pad' },
  { id: 'col_west', x: -176, z: -28, label: 'Sunset Canyon Bend' }
];

// Build checkpoints for each playable event route
export function buildRouteCheckpoints(
  routeId: 'main_loop' | 'coastal_sprint' | 'circuit' | 'drift_plaza' | 'school_course'
): CheckpointDef[] {
  if (routeId === 'main_loop' || routeId === 'circuit') {
    const pts: CheckpointDef[] = [];
    const total = 12;
    for (let i = 0; i < total; i++) {
      const idx = Math.floor((i / total) * MAIN_LOOP_SAMPLES.length);
      const s = MAIN_LOOP_SAMPLES[idx];
      pts.push({
        x: s.x,
        z: s.z,
        yaw: Math.atan2(s.tx, s.tz),
        radius: 13.5,
        isFinish: i === 0
      });
    }
    return pts;
  }

  if (routeId === 'coastal_sprint') {
    const coords: [number, number][] = [
      [0, 118], [0, 168], [0, 224], [68, 234], [112, 194],
      [124, 114], [168, 42], [168, -32], [142, -108], [78, -148], [0, -158]
    ];
    return coords.map(([x, z], i) => {
      const next = coords[Math.min(coords.length - 1, i + 1)];
      const prev = coords[Math.max(0, i - 1)];
      const yaw = Math.atan2(next[0] - prev[0], next[1] - prev[1]);
      return {
        x,
        z,
        yaw,
        radius: 14,
        isFinish: i === coords.length - 1
      };
    });
  }

  if (routeId === 'school_course') {
    const coords: [number, number, boolean?][] = [
      [-146, 58],
      [-128, 70],
      [-112, 46],
      [-96, 70],
      [-82, 58, true]
    ];
    return coords.map(([x, z, park], i) => ({
      x,
      z,
      yaw: Math.PI / 2,
      radius: park ? 5.5 : 8.5,
      isFinish: Boolean(park),
      isParkingBox: Boolean(park)
    }));
  }

  // drift_plaza
  return [
    { x: 110, z: 66, yaw: 0, radius: 42 }
  ];
}

// Deterministic pseudo-random helper for scenery scattering
function seededRandom(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export interface TreeInstance {
  x: number;
  y: number;
  z: number;
  scale: number;
  kind: 'pine' | 'palm';
}

export interface RockInstance {
  x: number;
  y: number;
  z: number;
  scaleX: number;
  scaleY: number;
  scaleZ: number;
  rotY: number;
}

export interface LampInstance {
  x: number;
  y: number;
  z: number;
  yaw: number;
}

export function generateWorldProps(): {
  trees: TreeInstance[];
  rocks: RockInstance[];
  lamps: LampInstance[];
} {
  const rand = seededRandom(42077);
  const trees: TreeInstance[] = [];
  const rocks: RockInstance[] = [];
  const lamps: LampInstance[] = [];

  const isInsideBuilding = (x: number, z: number, pad = 6) =>
    BUILDINGS.some((b) => Math.abs(x - b.x) < b.w * 0.5 + pad && Math.abs(z - b.z) < b.d * 0.5 + pad);

  // Scatter trees
  for (let i = 0; i < 420; i++) {
    const x = (rand() - 0.5) * 640;
    const z = (rand() - 0.5) * 560 - 15;
    if (z > 142 && Math.hypot(x - 52, z - 222) > 58) continue; // ocean
    if (Math.abs(x) < 92 && Math.abs(z - 12) < 86) continue; // downtown core
    if (Math.hypot(x - 110, z - 66) < 42) continue; // drift plaza
    if (Math.abs(x + 114) < 48 && Math.abs(z - 58) < 40) continue; // school
    if (isOnRoad(x, z, 6.5)) continue;
    if (isInsideBuilding(x, z, 7)) continue;
    const h = getTerrainHeight(x, z);
    if (h < 0.05 && z > 130) continue;
    // Desert east side has fewer trees
    if (x > 190 && z > -90 && z < 110 && rand() > 0.25) continue;

    const kind: 'pine' | 'palm' = z > 88 ? 'palm' : 'pine';
    trees.push({
      x,
      y: h,
      z,
      scale: 0.78 + rand() * 0.65,
      kind
    });
  }

  // Scatter desert & mountain rocks
  for (let i = 0; i < 160; i++) {
    const x = (rand() - 0.5) * 680;
    const z = (rand() - 0.5) * 580 - 20;
    if (z > 138) continue;
    if (Math.abs(x) < 105 && Math.abs(z - 12) < 92) continue;
    if (Math.hypot(x - 110, z - 66) < 42) continue;
    if (Math.abs(x + 114) < 50 && Math.abs(z - 58) < 42) continue;
    if (isOnRoad(x, z, 6)) continue;
    if (isInsideBuilding(x, z, 8)) continue;
    const h = getTerrainHeight(x, z);
    rocks.push({
      x,
      y: h + 0.2,
      z,
      scaleX: 1.5 + rand() * 4.5,
      scaleY: 1.1 + rand() * 3.4,
      scaleZ: 1.5 + rand() * 4.2,
      rotY: rand() * Math.PI * 2
    });
  }

  // Streetlights along main loop highway
  for (let i = 0; i < MAIN_LOOP_SAMPLES.length; i += 6) {
    const s = MAIN_LOOP_SAMPLES[i];
    const side = i % 12 === 0 ? 1 : -1;
    const lx = s.x + s.nx * (s.width * 0.5 + 2.4) * side;
    const lz = s.z + s.nz * (s.width * 0.5 + 2.4) * side;
    lamps.push({
      x: lx,
      y: s.y,
      z: lz,
      yaw: Math.atan2(-s.nx * side, -s.nz * side)
    });
  }

  // Boulevard streetlights
  for (let i = 6; i < BLVD_SAMPLES.length - 6; i += 8) {
    const s = BLVD_SAMPLES[i];
    lamps.push({
      x: s.x + s.nx * 8.6,
      y: s.y,
      z: s.z + s.nz * 8.6,
      yaw: Math.atan2(-s.nx, -s.nz)
    });
  }

  // Bridge lamps
  for (let i = 34; i < 66; i += 5) {
    const s = AVENUE_SAMPLES[i];
    if (s.surface === 'bridge') {
      lamps.push({ x: s.x + 7.8, y: s.y, z: s.z, yaw: -Math.PI / 2 });
      lamps.push({ x: s.x - 7.8, y: s.y, z: s.z, yaw: Math.PI / 2 });
    }
  }

  return { trees, rocks, lamps };
}

export const WORLD_PROPS = generateWorldProps();
