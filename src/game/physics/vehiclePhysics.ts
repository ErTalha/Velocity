import { EffectiveStats, VehicleSpec } from '../config/vehicles';
import { ControlInput } from '../input';
import { getDriveSurface, WATER_LEVEL } from '../world/worldData';
import { rapierWorld } from './RapierWorld';
import { dynamicVehicles } from '../../store/telemetry';

export interface VehiclePhysicsState {
  // Interpolated render snapshots (prev -> current)
  prevX: number;
  prevY: number;
  prevZ: number;
  prevYaw: number;
  prevPitch: number;
  prevRoll: number;

  // Authoritative simulation pose
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number;
  angularVel: number;
  pitch: number;
  roll: number;
  pitchVel: number;
  rollVel: number;

  // 4-wheel raycast suspension state: [FL, FR, RL, RR]
  wheelCompression: [number, number, number, number]; // meters (+ = compressed upward)
  wheelGrounded: [boolean, boolean, boolean, boolean];
  wheelGroundY: [number, number, number, number];
  wheelSlip: [number, number, number, number];

  // Powertrain & dynamics
  steerAngle: number;
  smoothedSteerInput: number;
  gear: number; // -1 = R, 1..6 = forward
  shiftCooldown: number;
  rpm: number;
  wheelSpin: number;
  throttleFiltered: number;
  brakeFiltered: number;
  frontLoadN: number;
  rearLoadN: number;
  downforceN: number;
  slipAngleRad: number;
  slipRatio: number;
  longAccelMs2: number;
  latAccelMs2: number;
  landingImpact: number;

  // Gameplay telemetry
  nitro: number; // 0..100%
  nitroActive: boolean;
  drifting: boolean;
  driftAngleDeg: number;
  suspensionBump: number;
  surface: 'asphalt' | 'dirt' | 'sand' | 'grass' | 'bridge';
  grounded: boolean;
  impactIntensity: number;
  revLimiterHit: boolean;
}

const GRAVITY = 9.81;
const AIR_DENSITY = 1.225;
const WHEEL_REST_LENGTH = 0.42;
const WHEEL_MAX_COMP = 0.24;

// Authentic 6-speed close-ratio sports gearbox
const GEAR_RATIOS = [0, 3.42, 2.34, 1.72, 1.32, 1.04, 0.84];
const GEAR_MAX_FRACTIONS = [0, 0.21, 0.37, 0.54, 0.70, 0.85, 1.04];

// Normalized engine torque curve (RPM fraction 0..1 -> torque multiplier)
function sampleTorqueCurve(rpmFrac: number): number {
  const f = Math.max(0, Math.min(1, rpmFrac));
  if (f < 0.2) return 0.62 + f * 1.1;
  if (f < 0.72) return 0.84 + Math.sin(((f - 0.2) / 0.52) * Math.PI * 0.5) * 0.16;
  return 1.0 - (f - 0.72) * 0.62;
}

export function createInitialPhysicsState(x = -12, y = 0.22, z = 118, yaw = Math.PI / 2): VehiclePhysicsState {
  return {
    prevX: x,
    prevY: y,
    prevZ: z,
    prevYaw: yaw,
    prevPitch: 0,
    prevRoll: 0,
    x,
    y,
    z,
    vx: 0,
    vy: 0,
    vz: 0,
    yaw,
    angularVel: 0,
    pitch: 0,
    roll: 0,
    pitchVel: 0,
    rollVel: 0,
    wheelCompression: [0.06, 0.06, 0.06, 0.06],
    wheelGrounded: [true, true, true, true],
    wheelGroundY: [y, y, y, y],
    wheelSlip: [0, 0, 0, 0],
    steerAngle: 0,
    smoothedSteerInput: 0,
    gear: 1,
    shiftCooldown: 0,
    rpm: 950,
    wheelSpin: 0,
    throttleFiltered: 0,
    brakeFiltered: 0,
    frontLoadN: 6800,
    rearLoadN: 6800,
    downforceN: 0,
    slipAngleRad: 0,
    slipRatio: 0,
    longAccelMs2: 0,
    latAccelMs2: 0,
    landingImpact: 0,
    nitro: 100,
    nitroActive: false,
    drifting: false,
    driftAngleDeg: 0,
    suspensionBump: 0,
    surface: 'asphalt',
    grounded: true,
    impactIntensity: 0,
    revLimiterHit: false
  };
}

// Pacejka-inspired lateral force saturation curve (smooth grip -> progressive breakaway!)
function pacejkaLat(slipAngle: number, peakLoadN: number, mu: number): number {
  const B = 7.4;
  const C = 1.45;
  const E = 0.12;
  const Bx = B * slipAngle;
  const curve = Math.sin(C * Math.atan(Bx - E * (Bx - Math.atan(Bx))));
  return curve * peakLoadN * mu;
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

  // Snapshot previous pose for smooth render interpolation
  state.prevX = state.x;
  state.prevY = state.y;
  state.prevZ = state.z;
  state.prevYaw = state.yaw;
  state.prevPitch = state.pitch;
  state.prevRoll = state.roll;

  state.impactIntensity = Math.max(0, state.impactIntensity - safeDt * 3.8);
  state.landingImpact = Math.max(0, state.landingImpact - safeDt * 4.5);
  state.shiftCooldown = Math.max(0, state.shiftCooldown - safeDt);

  // Progressive throttle & brake pedal response (eliminates harsh digital snapping)
  state.throttleFiltered += (input.throttle - state.throttleFiltered) * Math.min(1, safeDt * 12);
  state.brakeFiltered += (input.brake - state.brakeFiltered) * Math.min(1, safeDt * 14);

  if (options.frozen) {
    state.vx *= 0.86;
    state.vz *= 0.86;
    const revTarget = input.throttle > 0.1 ? 5200 : 950;
    state.rpm += (revTarget - state.rpm) * safeDt * 9;
    return;
  }

  const mass = spec.weightKg;
  const wheelbase = spec.wheelbase;
  const halfWb = wheelbase * 0.5;
  const halfTrack = spec.width * 0.48;
  const cgHeight = spec.bodyStyle === 'suv' ? 0.78 : spec.bodyStyle === 'supercar' ? 0.44 : 0.54;
  const topSpeedMs = stats.topSpeedKmh / 3.6;

  // Vehicle local basis (forward = +Z in local frame rotated by yaw around Y)
  const fx = Math.sin(state.yaw);
  const fz = Math.cos(state.yaw);
  const rx = fz;
  const rz = -fx;

  let vFwd = state.vx * fx + state.vz * fz;
  let vLat = state.vx * rx + state.vz * rz;
  const speedMs = Math.hypot(state.vx, state.vz);
  const speedRatio = Math.min(1, speedMs / Math.max(18, topSpeedMs));

  // Speed-dependent progressive steering smoothing (snappy at low speed, poised at 250 km/h, fast counter-steer!)
  const steerReturnBoost = Math.abs(input.steer) < Math.abs(state.smoothedSteerInput) ? 1.85 : 1.0;
  const steerRate = (8.8 - speedRatio * 3.1) * steerReturnBoost;
  state.smoothedSteerInput += (input.steer - state.smoothedSteerInput) * Math.min(1, safeDt * steerRate);

  const maxSteerAngle = 0.52 - speedRatio * 0.24; // ~30 deg parking -> ~16 deg highway
  state.steerAngle = -state.smoothedSteerInput * maxSteerAngle;

  // -------------------------------------------------------
  // 1. FOUR-WHEEL RAYCAST SUSPENSION & GROUND PLANE ALIGNMENT
  // -------------------------------------------------------
  // In this frame (fwd=+Z, up=+Y, right-handed), +rx = (+1, 0, 0) is LEFT, -rx is RIGHT.
  const wheelLocal: [number, number][] = [
    [halfTrack, halfWb],   // FL (idx 0)
    [-halfTrack, halfWb],  // FR (idx 1)
    [halfTrack, -halfWb],  // RL (idx 2)
    [-halfTrack, -halfWb]  // RR (idx 3)
  ];

  let groundedCount = 0;
  let avgGroundY = 0;
  let surfaceGripSum = 0;
  let surfaceDragSum = 0;
  let mainSurface: VehiclePhysicsState['surface'] = 'asphalt';

  const prevGrounded = state.grounded;

  for (let i = 0; i < 4; i++) {
    const [lx, lz] = wheelLocal[i];
    const wx = state.x + rx * lx + fx * lz;
    const wz = state.z + rz * lx + fz * lz;
    const surf = getDriveSurface(wx, wz);
    state.wheelGroundY[i] = surf.height;

    const comp = Math.max(0, Math.min(WHEEL_MAX_COMP, surf.height - state.y + 0.06));
    const isHit = state.y - surf.height <= WHEEL_REST_LENGTH;

    state.wheelGrounded[i] = isHit;
    if (isHit) {
      groundedCount++;
      avgGroundY += surf.height;
      state.wheelCompression[i] += (comp - state.wheelCompression[i]) * Math.min(1, safeDt * 24);
      let mu = 1.04;
      let rr = 0.015;
      if (surf.surface === 'dirt') {
        mu = 0.6 + stats.offroadGrip * 0.34;
        rr = 0.048 + (1 - stats.offroadGrip) * 0.04;
      } else if (surf.surface === 'sand') {
        mu = 0.5 + stats.offroadGrip * 0.36;
        rr = 0.07 + (1 - stats.offroadGrip) * 0.05;
      } else if (surf.surface === 'grass') {
        mu = 0.64 + stats.offroadGrip * 0.25;
        rr = 0.045;
      }
      surfaceGripSum += mu;
      surfaceDragSum += rr;
      if (i === 0 || i === 2) mainSurface = surf.surface;
    } else {
      state.wheelCompression[i] *= Math.exp(-10 * safeDt);
    }
  }

  state.grounded = groundedCount > 0;
  state.surface = mainSurface;
  const wetGripMult = 1 - options.wetness * 0.2;
  const avgMu = groundedCount > 0 ? (surfaceGripSum / groundedCount) * wetGripMult : 0.0;
  const avgRollingRes = groundedCount > 0 ? surfaceDragSum / groundedCount : 0.0;

  // Vertical spring-damper physics (allows true cresting, jumps, and suspension landings!)
  const springK = spec.bodyStyle === 'suv' ? 38.0 : 54.0;
  const damperC = spec.bodyStyle === 'suv' ? 6.8 : 8.6;

  if (state.grounded) {
    const targetY = avgGroundY / groundedCount;
    const distToGround = targetY - state.y;
    const springAcc = distToGround * springK - state.vy * damperC;
    state.vy += springAcc * safeDt;
    state.y += state.vy * safeDt;
    // Prevent tunneling below road surface
    if (state.y < targetY - 0.14) {
      if (!prevGrounded && state.vy < -2.4) {
        state.landingImpact = Math.min(1, Math.abs(state.vy) / 9);
        state.impactIntensity = Math.max(state.impactIntensity, state.landingImpact * 0.7);
      }
      state.y = targetY - 0.14;
      state.vy = Math.max(0, state.vy * -0.1);
    }
    if (!prevGrounded && state.vy < -2.2) {
      state.landingImpact = Math.min(1, Math.abs(state.vy) / 9);
      state.impactIntensity = Math.max(state.impactIntensity, state.landingImpact * 0.65);
    }
    state.suspensionBump = Math.max(-0.16, Math.min(0.16, distToGround * 0.35));
  } else {
    // True ballistic airtime gravity!
    state.vy -= GRAVITY * safeDt;
    state.y += state.vy * safeDt;
    state.suspensionBump *= Math.exp(-6 * safeDt);
  }

  // Terrain slope pitch & roll targets computed directly from 4 wheel contact heights!
  const frontAvgY = (state.wheelGroundY[0] + state.wheelGroundY[1]) * 0.5;
  const rearAvgY = (state.wheelGroundY[2] + state.wheelGroundY[3]) * 0.5;
  const leftAvgY = (state.wheelGroundY[0] + state.wheelGroundY[2]) * 0.5;
  const rightAvgY = (state.wheelGroundY[1] + state.wheelGroundY[3]) * 0.5;
  const roadPitch = Math.atan2(rearAvgY - frontAvgY, wheelbase);
  const roadRoll = Math.atan2(leftAvgY - rightAvgY, halfTrack * 2);

  // -------------------------------------------------------
  // 2. POWERTRAIN: TORQUE CURVE, GEARBOX, NITRO & AERO
  // -------------------------------------------------------
  const wantsNitro = input.nitro && state.nitro > 1 && vFwd > -1;
  if (wantsNitro) {
    state.nitroActive = true;
    const drainRate = 27 / (stats.nitroCapacity / 100);
    state.nitro = Math.max(0, state.nitro - drainRate * safeDt);
  } else {
    state.nitroActive = false;
    state.nitro = Math.min(100, state.nitro + (state.drifting ? 15 : 4.2) * safeDt);
  }

  // Automatic or manual transmission with shift cooldown
  if (!options.manualMode) {
    if (vFwd < -1.2 && state.brakeFiltered > 0.1) {
      state.gear = -1;
    } else if (state.shiftCooldown <= 0) {
      const fRatio = Math.max(0, vFwd / topSpeedMs);
      let desiredG = 1;
      for (let i = 1; i <= 6; i++) {
        if (fRatio > GEAR_MAX_FRACTIONS[i] - 0.035 && i < 6) desiredG = i + 1;
      }
      if (desiredG !== state.gear) {
        state.gear = desiredG;
        state.shiftCooldown = 0.22;
      }
    }
  } else if (vFwd < -1.2 && state.brakeFiltered > 0.25 && state.gear > 0 && speedMs < 3) {
    state.gear = -1;
  } else if (state.gear < 0 && state.throttleFiltered > 0.25 && speedMs < 2) {
    state.gear = 1;
  }

  // Compute RPM cleanly from current gear & road speed
  const activeMaxMs = state.nitroActive ? topSpeedMs * (1 + (stats.nitroPower - 1) * 0.45) : topSpeedMs;
  const gIdx = Math.max(1, Math.min(6, state.gear > 0 ? state.gear : 1));
  const gearTop = GEAR_MAX_FRACTIONS[gIdx] * topSpeedMs;
  const gearFloor = gIdx > 1 ? GEAR_MAX_FRACTIONS[gIdx - 1] * topSpeedMs * 0.68 : 0;
  const rpmFracRaw = (Math.abs(vFwd) - gearFloor) / Math.max(4, gearTop - gearFloor);
  const rpmTarget =
    state.shiftCooldown > 0.12
      ? Math.max(2400, state.rpm * 0.84)
      : 950 + Math.max(0, Math.min(1.04, rpmFracRaw)) * 7100 + (state.nitroActive ? 450 : 0) + state.throttleFiltered * 280;
  state.rpm += (Math.min(8450, rpmTarget) - state.rpm) * Math.min(1, safeDt * 13);
  state.revLimiterHit = state.rpm > 8150 && state.throttleFiltered > 0.4;

  // Aerodynamic drag & downforce
  const frontalArea = spec.bodyStyle === 'suv' ? 2.8 : spec.bodyStyle === 'supercar' ? 1.92 : 2.15;
  const cd = spec.bodyStyle === 'suv' ? 0.38 : spec.bodyStyle === 'supercar' ? 0.29 : 0.32;
  const cl = spec.bodyStyle === 'supercar' ? 0.68 : spec.bodyStyle === 'coupe' ? 0.38 : 0.08;
  const aeroDragN = 0.5 * AIR_DENSITY * cd * frontalArea * vFwd * Math.abs(vFwd);
  state.downforceN = 0.5 * AIR_DENSITY * cl * frontalArea * speedMs * speedMs;

  // Dynamic axle weight distribution (static 48/52 + longitudinal transfer + downforce!)
  const staticFrontN = mass * GRAVITY * 0.49 + state.downforceN * 0.44;
  const staticRearN = mass * GRAVITY * 0.51 + state.downforceN * 0.56;
  const longTransferN = (mass * state.longAccelMs2 * cgHeight) / wheelbase;
  state.frontLoadN = Math.max(1200, staticFrontN - longTransferN);
  state.rearLoadN = Math.max(1200, staticRearN + longTransferN);

  // Longitudinal drive force through torque curve & gear ratio
  let driveForceN = 0;
  if (state.grounded) {
    const torqueMult = sampleTorqueCurve((state.rpm - 950) / 7400);
    const gearMult = options.manualMode ? GEAR_RATIOS[gIdx] * 0.32 + 0.68 : 0.85 + GEAR_RATIOS[gIdx] * 0.14;
    const peakDriveN = mass * stats.acceleration * gearMult * torqueMult;

    if (state.throttleFiltered > 0.02) {
      if (vFwd < -1.2) {
        driveForceN += mass * stats.braking * 1.05 * state.throttleFiltered;
      } else {
        const speedTaper = Math.max(0.05, 1 - Math.pow(Math.max(0, vFwd / activeMaxMs), 1.65));
        const revLimitCut = state.revLimiterHit && options.manualMode ? 0.25 : 1.0;
        driveForceN += peakDriveN * state.throttleFiltered * speedTaper * revLimitCut;
        if (state.nitroActive) {
          driveForceN += mass * stats.acceleration * (stats.nitroPower - 1) * 1.35;
        }
      }
    }

    if (state.brakeFiltered > 0.02) {
      if (vFwd > 1.2) {
        driveForceN -= mass * stats.braking * state.brakeFiltered * Math.min(1.12, avgMu + 0.1);
      } else if (vFwd > -18.5) {
        driveForceN -= mass * stats.acceleration * 0.52 * state.brakeFiltered;
      }
    }

    if (input.handbrake) {
      const sign = vFwd >= 0 ? -1 : 1;
      driveForceN += sign * mass * stats.braking * 0.52 * Math.min(1, Math.abs(vFwd) * 0.8);
    }
  }

  const rollingResN = vFwd * mass * avgRollingRes * 3.4;
  const netLongForceN = driveForceN - aeroDragN - rollingResN;
  const longAccel = netLongForceN / mass;
  state.longAccelMs2 += (longAccel - state.longAccelMs2) * Math.min(1, safeDt * 10);
  vFwd += longAccel * safeDt;

  if (vFwd > activeMaxMs) vFwd += (activeMaxMs - vFwd) * safeDt * 2.2;
  if (Math.abs(input.throttle) < 0.02 && Math.abs(input.brake) < 0.02 && Math.abs(vFwd) < 0.16) vFwd = 0;

  // -------------------------------------------------------
  // 3. SLIP-ANGLE / PACEJKA-LITE LATERAL FORCES & YAW INERTIA
  // -------------------------------------------------------
  const steerDir = vFwd >= -0.4 ? 1 : -1;
  const yawSpeedNorm = Math.min(1, speedMs / 8.5);
  const absSteer = Math.abs(state.smoothedSteerInput);

  // Understeer/oversteer balance shaped by load transfer & handbrake!
  const trailBrakeTurnIn = state.brakeFiltered > 0.25 ? 1.18 : 1.0;
  const handbrakeOversteer = input.handbrake ? 1.62 : 1.0;
  const gripCornerFactor = Math.min(1.12, avgMu + 0.18);
  const desiredYawRate =
    -state.smoothedSteerInput *
    steerDir *
    (1.75 + stats.handling * 0.72) *
    yawSpeedNorm *
    (1 - speedRatio * 0.34) *
    trailBrakeTurnIn *
    handbrakeOversteer *
    gripCornerFactor;

  state.angularVel += (desiredYawRate - state.angularVel) * Math.min(1, safeDt * 9.5);
  state.yaw += state.angularVel * safeDt;

  // Slip-angle & lateral tire saturation (Pacejka-lite)
  const slipRad = speedMs > 3 ? Math.atan2(vLat, Math.max(1.5, Math.abs(vFwd))) : 0;
  state.slipAngleRad = slipRad;

  if (state.grounded && speedMs > 0.5) {
    const initiatingDrift = (input.handbrake || (absSteer > 0.6 && speedMs > 19)) && speedMs > 6.5;
    const rearMuMult = input.handbrake ? 0.26 : initiatingDrift ? 0.46 / spec.driftFactor : 1.0;
    const effectiveLatF = pacejkaLat(slipRad, state.frontLoadN, avgMu * stats.handling * 1.15);
    const effectiveLatR = pacejkaLat(slipRad, state.rearLoadN, avgMu * stats.handling * rearMuMult);
    const totalLatDecel = (effectiveLatF + effectiveLatR) / mass;
    vLat -= Math.max(-Math.abs(vLat) / safeDt, Math.min(Math.abs(vLat) / safeDt, totalLatDecel)) * safeDt;
    // Direct gentle lateral damping so straight-line driving stays razor planted
    const plantedDamp = initiatingDrift ? 1.6 : 6.4 * stats.handling * Math.max(0.4, avgMu);
    vLat *= Math.exp(-plantedDamp * safeDt);
  }

  state.latAccelMs2 = vLat * 2.2 - state.smoothedSteerInput * speedRatio * 8.5;

  // Reconstruct world velocity
  const nfx = Math.sin(state.yaw);
  const nfz = Math.cos(state.yaw);
  const nrx = nfz;
  const nrz = -nfx;
  state.vx = nfx * vFwd + nrx * vLat;
  state.vz = nfz * vFwd + nrz * vLat;

  // Integrate horizontal position
  state.x += state.vx * safeDt;
  state.z += state.vz * safeDt;

  // Static rotated OBB building, bridge rail & boulder collisions
  const col = rapierWorld.resolveCollision(state.x, state.y, state.z, spec.width * 0.68);
  if (col.hit) {
    state.x = col.x;
    state.z = col.z;
    const vn = state.vx * col.nx + state.vz * col.nz;
    if (vn < 0) {
      state.vx -= 1.28 * vn * col.nx;
      state.vz -= 1.28 * vn * col.nz;
      state.vx *= 0.88;
      state.vz *= 0.88;
      const hitMag = Math.min(1, Math.abs(vn) / 20);
      if (hitMag > 0.08) state.impactIntensity = Math.max(state.impactIntensity, hitMag);
    }
  }

  // Vehicle-to-vehicle collisions (traffic & AI racers)
  for (let i = 0; i < dynamicVehicles.length; i++) {
    const ov = dynamicVehicles[i];
    const dx = state.x - ov.x;
    const dz = state.z - ov.z;
    const minDist = 2.95;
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
        state.vx -= 1.22 * vn * nx;
        state.vz -= 1.22 * vn * nz;
        state.vx *= 0.9;
        state.vz *= 0.9;
        state.impactIntensity = Math.max(state.impactIntensity, Math.min(1, Math.abs(vn) / 16));
      }
    }
  }

  // Gentle shoreline rescue before deep ocean
  const curSurf = getDriveSurface(state.x, state.z);
  if (curSurf.height < WATER_LEVEL + 0.1 && state.z > 148) {
    state.z -= 12 * safeDt;
    state.vz = -Math.abs(state.vz) * 0.4;
    state.vx *= 0.8;
  }

  // Drift & slip ratio metrics
  state.driftAngleDeg = (Math.abs(slipRad) * 180) / Math.PI;
  state.drifting = state.grounded && speedMs > 7.5 && (state.driftAngleDeg > 12 || (input.handbrake && state.driftAngleDeg > 6));
  state.slipRatio = Math.min(1, Math.abs(longAccel) / 20 + (state.drifting ? 0.5 : 0));
  for (let i = 0; i < 4; i++) {
    state.wheelSlip[i] = i >= 2 && (input.handbrake || state.drifting) ? Math.min(1, state.driftAngleDeg / 35) : state.slipRatio * 0.4;
  }

  // Wheel rotation synchronized to actual travel distance!
  state.wheelSpin += (vFwd / Math.max(0.28, spec.wheelRadius)) * safeDt;

  // True combined terrain slope + dynamic weight-transfer pitch & roll (spring-damped!)
  const dynamicPitch = Math.max(-0.055, Math.min(0.055, -state.longAccelMs2 * 0.0024));
  const dynamicRoll = Math.max(-0.075, Math.min(0.075, state.latAccelMs2 * 0.0052));
  const targetPitch = Math.max(-0.28, Math.min(0.28, roadPitch + dynamicPitch));
  const targetRoll = Math.max(-0.25, Math.min(0.25, roadRoll + dynamicRoll));

  state.pitchVel += (targetPitch - state.pitch) * 65 * safeDt;
  state.pitchVel *= Math.exp(-10 * safeDt);
  state.pitch += state.pitchVel * safeDt;

  state.rollVel += (targetRoll - state.roll) * 68 * safeDt;
  state.rollVel *= Math.exp(-10 * safeDt);
  state.roll += state.rollVel * safeDt;
}
