// High-frequency mutable simulation telemetry shared imperatively
// between physics, camera, audio, traffic AI, and canvas HUD.
// Keeps React out of the 60 Hz hot path.

export interface VehicleTelemetry {
  x: number;
  y: number;
  z: number;
  yaw: number;
  vx: number;
  vz: number;
  speedMs: number;
  speedKmh: number;
  rpm: number;       // 900 .. 8500
  gear: number;      // -1 = R, 0 = N, 1..6 = forward
  throttle: number;  // 0..1
  brake: number;     // 0..1
  steer: number;     // -1..1
  wheelSpin: number;
  nitro: number;     // 0..100 normalized %
  nitroActive: boolean;
  drifting: boolean;
  driftAngleDeg: number;
  driftComboScore: number;
  driftMultiplier: number;
  driftTotalScore: number;
  pitch: number;     // visual + terrain weight transfer
  roll: number;      // visual + terrain body roll
  suspensionBump: number;
  wheelCompression: [number, number, number, number];
  landingImpact: number;
  revLimiterHit: boolean;
  surface: 'asphalt' | 'dirt' | 'sand' | 'grass' | 'bridge';
  wetness: number;
  grounded: boolean;
  impactIntensity: number; // decays quickly, drives shake + audio
  headlightsOn: boolean;
  braking: boolean;
  reversing: boolean;
  fps: number;
  // Race live status
  raceElapsedSec: number;
  raceLap: number;
  raceTotalLaps: number;
  raceCheckpointIdx: number;
  raceTotalCheckpoints: number;
  racePosition: number;
  raceTotalRacers: number;
  raceFinished: boolean;
  gpsTargetX: number | null;
  gpsTargetZ: number | null;
  nextCheckpointX: number | null;
  nextCheckpointZ: number | null;
  nextCheckpointYaw: number;
  distanceDrivenSessionM: number;
  wrongWay: boolean;
}

export const telemetry: VehicleTelemetry = {
  x: -16,
  y: 0.28,
  z: 118,
  yaw: Math.PI / 2,
  vx: 0,
  vz: 0,
  speedMs: 0,
  speedKmh: 0,
  rpm: 950,
  gear: 1,
  throttle: 0,
  brake: 0,
  steer: 0,
  wheelSpin: 0,
  nitro: 100,
  nitroActive: false,
  drifting: false,
  driftAngleDeg: 0,
  driftComboScore: 0,
  driftMultiplier: 1,
  driftTotalScore: 0,
  pitch: 0,
  roll: 0,
  suspensionBump: 0,
  wheelCompression: [0.06, 0.06, 0.06, 0.06],
  landingImpact: 0,
  revLimiterHit: false,
  surface: 'asphalt',
  wetness: 0,
  grounded: true,
  impactIntensity: 0,
  headlightsOn: false,
  braking: false,
  reversing: false,
  fps: 60,
  raceElapsedSec: 0,
  raceLap: 1,
  raceTotalLaps: 1,
  raceCheckpointIdx: 0,
  raceTotalCheckpoints: 0,
  racePosition: 1,
  raceTotalRacers: 1,
  raceFinished: false,
  gpsTargetX: null,
  gpsTargetZ: null,
  nextCheckpointX: null,
  nextCheckpointZ: null,
  nextCheckpointYaw: 0,
  distanceDrivenSessionM: 0,
  wrongWay: false
};

export interface OtherVehiclePose {
  id: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  speedMs: number;
  kind: 'traffic' | 'racer';
  color: string;
}

export const dynamicVehicles: OtherVehiclePose[] = [];

export interface ResetRequest {
  x: number;
  y: number;
  z: number;
  yaw: number;
  pending: boolean;
}

export const resetRequest: ResetRequest = {
  x: 0,
  y: 0.5,
  z: 118,
  yaw: Math.PI / 2,
  pending: false
};

export function requestPlayerTeleport(x: number, y: number, z: number, yaw: number) {
  resetRequest.x = x;
  resetRequest.y = y;
  resetRequest.z = z;
  resetRequest.yaw = yaw;
  resetRequest.pending = true;
}
