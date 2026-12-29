import { EffectiveStats, VehicleSpec } from '../config/vehicles';
import { ControlInput } from '../input';
import { getDriveSurface, WATER_LEVEL } from '../world/worldData';
import { rapierWorld } from './RapierWorld';
import { dynamicVehicles } from '../../store/telemetry';

export interface VehiclePhysicsState {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number;
  angularVel: number;
  steerAngle: number;
  gear: number; // -1 = R, 1..6 = forward
  rpm: number;
  wheelSpin: number;
  nitro: number; // 0..100%
  nitroActive: boolean;
  drifting: boolean;
  driftAngleDeg: number;
  pitch: number;
  roll: number;
  suspensionBump: number;
  surface: 'asphalt' | 'dirt' | 'sand' | 'grass' | 'bridge';
  grounded: boolean;
  impactIntensity: number;
}

const GEAR_RATIOS = [0, 3.6, 2.45, 1.78, 1.35, 1.05, 0.85];
const GEAR_MAX_FRACTIONS = [0, 0.22, 0.39, 0.56, 0.72, 0.87, 1.02];

export function createInitialPhysicsState(x = 0, y = 0.08, z = 118, yaw = Math.PI / 2): VehiclePhysicsState {
  return {
    x,
    y,
    z,
    vx: 0,
    vy: 0,
    vz: 0,
    yaw,
    angularVel: 0,
    steerAngle: 0,
    gear: 1,
    rpm: 950,
    wheelSpin: 0,
    nitro: 100,
    nitroActive: false,
    drifting: false,
    driftAngleDeg: 0,
    pitch: 0,
    roll: 0,
    suspensionBump: 0,
    surface: 'asphalt',
    grounded: true,
    impactIntensity: 0
  };
}

export function stepVehiclePhysics(
  state: VehiclePhysicsState,
  input: ControlInput,
  spec: VehicleSpec,
  stats: EffectiveStats,
  dt: number,
  options: {
    wetness: number;
    manualMode: boolean;
    frozen?: boolean;
  }
) {
  const safeDt = Math.min(dt, 0.05);
  state.impactIntensity = Math.max(0, state.impactIntensity - safeDt * 3.8);

  if (options.frozen) {
    state.vx *= 0.85;
    state.vz *= 0.85;
    state.rpm += ((input.throttle > 0.1 ? 4800 : 950) - state.rpm) * safeDt * 8;
    return;
  }

  // Vehicle basis vectors (forward = sin(yaw), cos(yaw))
  const fx = Math.sin(state.yaw);
  const fz = Math.cos(state.yaw);
  const rx = fz;  // right vector (perpendicular)
  const rz = -fx;

  // Decompose velocity into local forward & lateral components
  let vFwd = state.vx * fx + state.vz * fz;
  let vLat = state.vx * rx + state.vz * rz;
  const speedMs = Math.hypot(state.vx, state.vz);
  const topSpeedMs = stats.topSpeedKmh / 3.6;

  // Surface detection & traction multiplier
  const surf = getDriveSurface(state.x, state.z);
  state.surface = surf.surface;
  let surfaceGrip = 1.0;
  let surfaceDrag = 0.0;
  if (surf.surface === 'dirt') {
    surfaceGrip = 0.58 + stats.offroadGrip * 0.36;
    surfaceDrag = (1 - stats.offroadGrip) * 0.45 + 0.08;
  } else if (surf.surface === 'sand') {
    surfaceGrip = 0.48 + stats.offroadGrip * 0.38;
    surfaceDrag = (1 - stats.offroadGrip) * 0.65 + 0.14;
  } else if (surf.surface === 'grass') {
    surfaceGrip = 0.62 + stats.offroadGrip * 0.28;
    surfaceDrag = (1 - stats.offroadGrip) * 0.38 + 0.1;
  }
  // Rain wetness slightly reduces peak grip for exciting wet-road drifts
  const rainSlip = options.wetness * 0.18;
  surfaceGrip *= 1 - rainSlip;

  // Nitro boost logic
  const wantsNitro = input.nitro && state.nitro > 1 && vFwd > -1 && input.throttle >= 0;
  if (wantsNitro) {
    state.nitroActive = true;
    const drainRate = 28 / (stats.nitroCapacity / 100);
    state.nitro = Math.max(0, state.nitro - drainRate * safeDt);
  } else {
    state.nitroActive = false;
    // Slowly recharge nitro, faster while drifting!
    const regenRate = state.drifting ? 15 : 4.2;
    state.nitro = Math.min(100, state.nitro + regenRate * safeDt);
  }

  // Smooth steering response with gentle high-speed narrowing
  const speedRatio = Math.min(1, speedMs / Math.max(18, topSpeedMs));
  const maxSteerVisual = 0.56 - speedRatio * 0.18;
  const targetSteer = -input.steer * maxSteerVisual;
  state.steerAngle += (targetSteer - state.steerAngle) * Math.min(1, safeDt * 11);

  // Automatic or manual gear selection
  if (!options.manualMode) {
    if (vFwd < -1.5) {
      state.gear = -1;
    } else {
      const fRatio = Math.max(0, vFwd / topSpeedMs);
      let g = 1;
      for (let i = 1; i <= 6; i++) {
        if (fRatio > GEAR_MAX_FRACTIONS[i] - 0.04 && i < 6) g = i + 1;
      }
      state.gear = g;
    }
  } else if (vFwd < -1.5 && input.brake > 0.2 && state.gear > 0 && speedMs < 3) {
    state.gear = -1;
  } else if (state.gear < 0 && input.throttle > 0.2 && speedMs < 2) {
    state.gear = 1;
  }

  // Drive & Brake forces
  let accelForce = 0;
  const activeMaxSpeed = state.nitroActive ? topSpeedMs * (1 + (stats.nitroPower - 1) * 0.55) : topSpeedMs;

  if (input.throttle > 0.02) {
    if (vFwd < -1.2) {
      // Braking from reverse
      accelForce += stats.braking * 1.1 * input.throttle;
    } else {
      // Arcade torque curve tapered gently near top speed
      const speedNorm = Math.max(0, vFwd / activeMaxSpeed);
      const gearMult = options.manualMode && state.gear > 0
        ? (speedNorm > GEAR_MAX_FRACTIONS[state.gear] ? 0.15 : GEAR_RATIOS[state.gear] * 0.42 + 0.58)
        : 1.0;
      const curve = Math.max(0.08, 1 - Math.pow(speedNorm, 1.55));
      accelForce += stats.acceleration * input.throttle * curve * gearMult;
      if (state.nitroActive) {
        accelForce += stats.acceleration * (stats.nitroPower - 1) * 1.45;
      }
    }
  }

  if (input.brake > 0.02) {
    if (vFwd > 1.2) {
      accelForce -= stats.braking * input.brake * surfaceGrip;
    } else {
      // Reverse gear
      const revMax = -18;
      if (vFwd > revMax) {
        accelForce -= stats.acceleration * 0.58 * input.brake;
      }
    }
  }

  // Handbrake longitudinal drag
  if (input.handbrake) {
    const sign = vFwd >= 0 ? -1 : 1;
    accelForce += sign * Math.min(Math.abs(vFwd) / safeDt, stats.braking * 0.65);
  }

  // Natural rolling & aerodynamic drag + surface resistance
  const aeroDrag = 0.00055 * vFwd * Math.abs(vFwd);
  const rollingDrag = vFwd * (0.28 + surfaceDrag);
  vFwd += (accelForce - aeroDrag - rollingDrag) * safeDt;

  // Clamp top speed softly
  if (vFwd > activeMaxSpeed) {
    vFwd += (activeMaxSpeed - vFwd) * safeDt * 2.5;
  }
  if (Math.abs(input.throttle) < 0.02 && Math.abs(input.brake) < 0.02 && Math.abs(vFwd) < 0.18) {
    vFwd = 0;
  }

  // Steering angular velocity (arcade-sim hybrid: snappy turn-in, controllable slides)
  const dirSign = vFwd >= -0.4 ? 1 : -1;
  const steerSpeedFactor = Math.min(1, speedMs / 8.5) * (1.0 - speedRatio * 0.34);
  const handbrakeTurnBoost = input.handbrake ? 1.55 : 1.0;
  const yawRate =
    -input.steer *
    dirSign *
    (1.85 + stats.handling * 0.72) *
    steerSpeedFactor *
    handbrakeTurnBoost *
    Math.min(1.05, surfaceGrip + 0.18);

  state.angularVel += (yawRate - state.angularVel) * Math.min(1, safeDt * 9.5);
  state.yaw += state.angularVel * safeDt;

  // Lateral grip damping — lower when handbraking or hard cornering for satisfying drift!
  const absSteer = Math.abs(input.steer);
  const initiatingDrift = (input.handbrake || (absSteer > 0.65 && speedMs > 18)) && speedMs > 7;
  const baseLatGrip = 8.4 * stats.handling * surfaceGrip;
  const driftLatGrip = baseLatGrip / (input.handbrake ? 3.9 : 2.15 * spec.driftFactor);
  const effectiveLatGrip = initiatingDrift ? driftLatGrip : baseLatGrip;
  vLat *= Math.exp(-effectiveLatGrip * safeDt);

  // Reconstruct world velocity using updated heading
  const nfx = Math.sin(state.yaw);
  const nfz = Math.cos(state.yaw);
  const nrx = nfz;
  const nrz = -nfx;
  state.vx = nfx * vFwd + nrx * vLat;
  state.vz = nfz * vFwd + nrz * vLat;

  // Integrate position
  state.x += state.vx * safeDt;
  state.z += state.vz * safeDt;

  // Resolve static world collisions via Rapier wrapper
  const col = rapierWorld.resolveCollision(state.x, state.y, state.z, spec.width * 0.7);
  if (col.hit) {
    state.x = col.x;
    state.z = col.z;
    const vn = state.vx * col.nx + state.vz * col.nz;
    if (vn < 0) {
      const restitution = 0.28;
      state.vx -= (1 + restitution) * vn * col.nx;
      state.vz -= (1 + restitution) * vn * col.nz;
      // Scrape friction along wall
      state.vx *= 0.88;
      state.vz *= 0.88;
      const hitMag = Math.min(1, Math.abs(vn) / 22);
      if (hitMag > 0.1) state.impactIntensity = Math.max(state.impactIntensity, hitMag);
    }
  }

  // Soft vehicle-to-vehicle collision against traffic & AI racers
  for (let i = 0; i < dynamicVehicles.length; i++) {
    const ov = dynamicVehicles[i];
    const dx = state.x - ov.x;
    const dz = state.z - ov.z;
    const minDist = 3.0;
    const d2 = dx * dx + dz * dz;
    if (d2 < minDist * minDist && d2 > 0.0001) {
      const d = Math.sqrt(d2);
      const nx = dx / d;
      const nz = dz / d;
      const pen = minDist - d;
      state.x += nx * pen * 0.65;
      state.z += nz * pen * 0.65;
      const vn = state.vx * nx + state.vz * nz;
      if (vn < 0) {
        state.vx -= 1.2 * vn * nx;
        state.vz -= 1.2 * vn * nz;
        state.vx *= 0.9;
        state.vz *= 0.9;
        state.impactIntensity = Math.max(state.impactIntensity, Math.min(1, Math.abs(vn) / 18));
      }
    }
  }

  // Rescue if vehicle somehow drove deep into ocean bay
  const groundInfo = getDriveSurface(state.x, state.z);
  const targetY = Math.max(WATER_LEVEL + 0.35, groundInfo.height);
  if (groundInfo.height < WATER_LEVEL + 0.1 && state.z > 148) {
    // Bounce back gently toward shore
    state.z -= 12 * safeDt;
    state.vz = -Math.abs(state.vz) * 0.4;
    state.vx *= 0.8;
  }

  // Vertical suspension tracking
  const yDiff = targetY - state.y;
  state.vy += yDiff * 68 * safeDt;
  state.vy *= Math.exp(-10 * safeDt);
  state.y += state.vy * safeDt;
  if (state.y < targetY - 0.15) {
    state.y = targetY - 0.15;
    state.vy = Math.max(0, state.vy);
  }
  state.grounded = Math.abs(state.y - targetY) < 0.6;
  state.suspensionBump = Math.max(-0.18, Math.min(0.18, yDiff * 0.25));

  // Compute slip angle & drifting state
  const slipRad = speedMs > 4 ? Math.atan2(Math.abs(vLat), Math.max(1.5, Math.abs(vFwd))) : 0;
  state.driftAngleDeg = (slipRad * 180) / Math.PI;
  state.drifting = speedMs > 8 && (state.driftAngleDeg > 13 || (input.handbrake && state.driftAngleDeg > 7));

  // RPM synthesis matching current gear & speed
  const gearRef = state.gear > 0 ? GEAR_MAX_FRACTIONS[state.gear] : 0.22;
  const gearMin = state.gear > 1 ? GEAR_MAX_FRACTIONS[state.gear - 1] * 0.72 : 0;
  const rpmNorm = Math.max(0, Math.min(1, (Math.abs(vFwd) / topSpeedMs - gearMin) / Math.max(0.12, gearRef - gearMin)));
  const targetRpm = 950 + rpmNorm * 6900 + (state.nitroActive ? 550 : 0) + (input.throttle > 0.2 ? 320 : 0);
  state.rpm += (Math.min(8400, targetRpm) - state.rpm) * Math.min(1, safeDt * 12);

  // Wheel rotation
  state.wheelSpin += (vFwd / Math.max(0.25, spec.wheelRadius)) * safeDt;

  // Visual body weight transfer (pitch & roll)
  const targetPitch = Math.max(-0.065, Math.min(0.065, -accelForce * 0.0022));
  const targetRoll = Math.max(-0.09, Math.min(0.09, vLat * 0.0065 - input.steer * speedRatio * 0.045));
  state.pitch += (targetPitch - state.pitch) * Math.min(1, safeDt * 8.5);
  state.roll += (targetRoll - state.roll) * Math.min(1, safeDt * 9);
}
