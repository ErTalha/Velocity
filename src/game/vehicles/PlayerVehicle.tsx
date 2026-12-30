import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { VehicleMesh } from './VehicleMesh';
import { RealCarModel } from './RealCarModel';
import { computeEffectiveStats, getVehicleSpec } from '../config/vehicles';
import { useSaveStore } from '../../store/useSaveStore';
import { useGameStore } from '../../store/useGameStore';
import { dynamicVehicles, resetRequest, telemetry } from '../../store/telemetry';
import { createInitialPhysicsState, stepVehiclePhysics } from '../physics/vehiclePhysics';
import { attachInputListeners, attachTiltListener, sampleControlInput, updateKeyBindingsCache } from '../input';
import { audioEngine } from '../audio/AudioEngine';
import { CheckpointDef, buildRouteCheckpoints, getNearestRoadPoint, isOnRoad } from '../world/worldData';
import { DIFFICULTY_MULTIPLIERS } from '../config/events';

export const PlayerVehicle: React.FC = () => {
  const selectedId = useSaveStore((s) => s.selectedVehicle);
  const customizations = useSaveStore((s) => s.customizations[s.selectedVehicle]);
  const upgrades = useSaveStore((s) => s.upgrades[s.selectedVehicle]);
  const settings = useSaveStore((s) => s.settings);
  const lastPosition = useSaveStore((s) => s.lastPosition);
  const syncDriveTelemetry = useSaveStore((s) => s.syncDriveTelemetry);
  const saveLastPosition = useSaveStore((s) => s.saveLastPosition);
  const addRewards = useSaveStore((s) => s.addRewards);
  const recordEventResult = useSaveStore((s) => s.recordEventResult);
  const unlockAchievement = useSaveStore((s) => s.unlockAchievement);
  const records = useSaveStore((s) => s.records);

  const screen = useGameStore((s) => s.screen);
  const mode = useGameStore((s) => s.mode);
  const activeEvent = useGameStore((s) => s.activeEvent);
  const paused = useGameStore((s) => s.paused);
  const weather = useGameStore((s) => s.weather);
  const timeOfDay = useGameStore((s) => s.timeOfDay);
  const raceCountdown = useGameStore((s) => s.raceCountdown);
  const setRaceCountdown = useGameStore((s) => s.setRaceCountdown);
  const finishRace = useGameStore((s) => s.finishRace);
  const cycleCamera = useGameStore((s) => s.cycleCamera);
  const togglePause = useGameStore((s) => s.togglePause);
  const setModal = useGameStore((s) => s.setModal);
  const activeModal = useGameStore((s) => s.activeModal);
  const pushToast = useGameStore((s) => s.pushToast);

  const spec = useMemo(() => getVehicleSpec(selectedId), [selectedId]);
  const stats = useMemo(() => computeEffectiveStats(spec, upgrades), [spec, upgrades]);

  const groupRef = useRef<THREE.Group>(null);
  const physRef = useRef(createInitialPhysicsState(lastPosition.x, lastPosition.y, lastPosition.z, lastPosition.yaw));
  const accumRef = useRef(0);
  const telemetrySyncTimer = useRef(0);
  const sessionDistM = useRef(0);
  const sessionTopSpeed = useRef(0);
  const sessionDriftBank = useRef(0);
  const driftComboRef = useRef(0);
  const driftMultRef = useRef(1);
  const driftHoldTimer = useRef(0);
  const driftTotalRef = useRef(0);
  const countdownTimer = useRef(0);
  const checkpointIdxRef = useRef(0);
  const lapRef = useRef(1);
  const raceElapsedRef = useRef(0);
  const raceFinishedRef = useRef(false);

  // Local visual state for crisp animations (updated gently only when values change noticeably)
  const [vis, setVis] = useState({
    steer: 0,
    spin: 0,
    pitch: 0,
    roll: 0,
    bump: 0,
    braking: false,
    reversing: false,
    nitro: false
  });
  const visTimer = useRef(0);

  const checkpoints = useMemo<CheckpointDef[]>(() => {
    if (!activeEvent || mode === 'freeroam') return [];
    return buildRouteCheckpoints(activeEvent.routeId);
  }, [activeEvent, mode]);

  // Keep keybind cache synced
  useEffect(() => {
    updateKeyBindingsCache(settings.keybinds);
  }, [settings.keybinds]);

  // Attach global keyboard & action listeners
  useEffect(() => {
    const detach = attachInputListeners(
      () => useSaveStore.getState().settings.keybinds,
      (action) => {
        const gs = useGameStore.getState();
        if (gs.screen !== 'playing') return;
        audioEngine.unlock();
        if (action === 'camera') gs.cycleCamera();
        else if (action === 'pause') gs.togglePause();
        else if (action === 'map') {
          if (gs.activeModal === 'map') gs.setModal(null);
          else gs.setModal('map');
        } else if (action === 'recover') {
          const road = getNearestRoadPoint(physRef.current.x, physRef.current.z);
          physRef.current.x = road.x;
          physRef.current.y = road.y + 0.3;
          physRef.current.z = road.z;
          physRef.current.vx = 0;
          physRef.current.vz = 0;
          physRef.current.yaw = Math.atan2(road.tx, road.tz);
          gs.pushToast('Vehicle Recovered', 'Placed cleanly on nearest road', 'info');
        } else if (action === 'shiftUp') {
          if (useSaveStore.getState().settings.transmission === 'manual') {
            physRef.current.gear = Math.min(6, physRef.current.gear + 1);
          }
        } else if (action === 'shiftDown') {
          if (useSaveStore.getState().settings.transmission === 'manual') {
            physRef.current.gear = Math.max(-1, physRef.current.gear - 1);
          }
        }
      }
    );
    return detach;
  }, [cycleCamera, togglePause, setModal, pushToast]);

  // Attach optional tilt steering
  useEffect(() => {
    return attachTiltListener(settings.tiltSteering && screen === 'playing');
  }, [settings.tiltSteering, screen]);

  // Reset vehicle position when starting a race event
  useEffect(() => {
    if (screen !== 'playing') return;
    if (activeEvent && checkpoints.length > 0) {
      const start = checkpoints[0];
      physRef.current = createInitialPhysicsState(start.x, 0.28, start.z, start.yaw);
      checkpointIdxRef.current = mode === 'drift' ? 0 : 1 % checkpoints.length;
      lapRef.current = 1;
      raceElapsedRef.current = 0;
      raceFinishedRef.current = false;
      driftComboRef.current = 0;
      driftMultRef.current = 1;
      driftTotalRef.current = 0;
      countdownTimer.current = 0;
      telemetry.raceFinished = false;
      telemetry.raceElapsedSec = 0;
      telemetry.raceLap = 1;
      telemetry.raceTotalLaps = activeEvent.laps;
      telemetry.raceCheckpointIdx = checkpointIdxRef.current;
      telemetry.raceTotalCheckpoints = checkpoints.length;
      telemetry.driftTotalScore = 0;
    } else if (mode === 'freeroam') {
      checkpointIdxRef.current = 0;
      raceFinishedRef.current = false;
      telemetry.raceTotalCheckpoints = 0;
      telemetry.nextCheckpointX = null;
      telemetry.nextCheckpointZ = null;
      // Ensure player always starts cleanly centered ON a road surface (never off-road on grass!)
      if (!isOnRoad(physRef.current.x, physRef.current.z, 1.5)) {
        physRef.current = createInitialPhysicsState(-12, 0.22, 118, Math.PI / 2);
        telemetry.x = -12;
        telemetry.y = 0.22;
        telemetry.z = 118;
        telemetry.yaw = Math.PI / 2;
      }
    }
  }, [screen, activeEvent?.id, mode]);

  const isNight = timeOfDay < 6.4 || timeOfDay > 19.0;
  const headlightsOn = isNight || weather === 'rain' || weather === 'storm' || weather === 'fog';
  const wetness = weather === 'storm' ? 1.0 : weather === 'rain' ? 0.85 : weather === 'fog' ? 0.3 : 0;

  const completeActiveEvent = () => {
    if (!activeEvent || raceFinishedRef.current) return;
    raceFinishedRef.current = true;
    telemetry.raceFinished = true;

    const elapsed = raceElapsedRef.current;
    const totalDrift = Math.round(driftTotalRef.current);
    const diff = DIFFICULTY_MULTIPLIERS[settings.difficulty];

    let medal: 'bronze' | 'silver' | 'gold' = 'bronze';
    if (activeEvent.mode === 'drift') {
      if (totalDrift >= activeEvent.goldTarget) medal = 'gold';
      else if (totalDrift >= activeEvent.silverTarget) medal = 'silver';
      else medal = 'bronze';
    } else {
      if (elapsed <= activeEvent.goldTarget) medal = 'gold';
      else if (elapsed <= activeEvent.silverTarget) medal = 'silver';
      else medal = 'bronze';
    }

    const pos = telemetry.racePosition;
    const posMult = pos === 1 ? 1.0 : pos === 2 ? 0.78 : pos === 3 ? 0.62 : 0.48;
    const medalBonus = medal === 'gold' ? 1.25 : medal === 'silver' ? 1.0 : 0.8;
    const creditsEarned = Math.round(activeEvent.rewardCredits * posMult * medalBonus * diff.rewardMult);
    const xpEarned = Math.round(activeEvent.rewardXp * posMult * medalBonus);

    const prevRec = records[activeEvent.id];
    const isNewBest =
      activeEvent.mode === 'drift'
        ? !prevRec?.bestDriftScore || totalDrift > prevRec.bestDriftScore
        : !prevRec?.bestTimeSec || elapsed < prevRec.bestTimeSec;

    recordEventResult(activeEvent.id, {
      timeSec: activeEvent.mode === 'drift' ? undefined : elapsed,
      driftScore: activeEvent.mode === 'drift' ? totalDrift : undefined,
      position: pos,
      medal
    });
    const { leveledUp, newLevel } = addRewards(creditsEarned, xpEarned);

    if (pos === 1 && (activeEvent.mode === 'circuit' || activeEvent.mode === 'sprint')) {
      unlockAchievement('first_win');
    }
    if (activeEvent.mode === 'drift' && totalDrift >= 5000) {
      unlockAchievement('drift_master');
    }

    finishRace({
      eventId: activeEvent.id,
      eventTitle: activeEvent.title,
      mode: activeEvent.mode,
      position: pos,
      totalRacers: telemetry.raceTotalRacers,
      timeSec: elapsed,
      driftScore: totalDrift,
      medal,
      creditsEarned,
      xpEarned,
      leveledUp,
      newLevel,
      isNewBest
    });
  };

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    if (screen !== 'playing') {
      audioEngine.update({
        active: false,
        rpm: 900,
        gear: 1,
        throttle: 0,
        speedKmh: 0,
        drifting: false,
        driftAngleDeg: 0,
        nitroActive: false,
        rainIntensity: weather === 'rain' ? 0.5 : 0,
        volumes: {
          master: settings.masterVolume,
          engine: settings.engineVolume,
          sfx: settings.sfxVolume,
          ambience: settings.ambienceVolume,
          music: settings.musicVolume,
          muted: settings.muted
        }
      });
      return;
    }

    // Handle Fast Travel / Teleport requests
    if (resetRequest.pending) {
      physRef.current = createInitialPhysicsState(resetRequest.x, resetRequest.y, resetRequest.z, resetRequest.yaw);
      resetRequest.pending = false;
    }

    const p = physRef.current;

    // Race countdown handling
    if (raceCountdown > 0 && !paused) {
      countdownTimer.current += dt;
      if (countdownTimer.current >= 0.95) {
        countdownTimer.current = 0;
        const next = raceCountdown - 1;
        setRaceCountdown(next);
        audioEngine.playBeep(next === 0, settings.sfxVolume);
      }
    }

    // Sample combined input
    const input = sampleControlInput(
      settings.keybinds,
      settings.steerSensitivity,
      settings.tiltSteering,
      settings.autoAccelerate
    );

    if (!paused && activeModal === null) {
      const prevX = p.x;
      const prevZ = p.z;

      // Fixed 60Hz sub-stepped physics
      accumRef.current += dt;
      const fixedStep = 1 / 60;
      let steps = 0;
      while (accumRef.current >= fixedStep && steps < 4) {
        stepVehiclePhysics(p, input, spec, stats, fixedStep, {
          wetness,
          manualMode: settings.transmission === 'manual',
          frozen: raceCountdown > 0
        });
        accumRef.current -= fixedStep;
        steps++;
      }

      if (p.impactIntensity > 0.22) {
        audioEngine.playImpact(p.impactIntensity, settings.sfxVolume);
      }
      if (p.landingImpact > 0.18) {
        audioEngine.playSuspensionThump(p.landingImpact, settings.sfxVolume);
      }

      // Accumulate distance & top speed
      const stepDist = Math.hypot(p.x - prevX, p.z - prevZ);
      sessionDistM.current += stepDist;
      const speedKmh = Math.hypot(p.vx, p.vz) * 3.6;
      if (speedKmh > sessionTopSpeed.current) sessionTopSpeed.current = speedKmh;

      // Drift scoring & multiplier logic
      if (p.drifting && speedKmh > 28) {
        const gain = (p.driftAngleDeg * 2.2 + speedKmh * 0.45) * dt * 5.2;
        driftComboRef.current += gain;
        driftHoldTimer.current = 1.65;
        driftMultRef.current = Math.min(5, 1 + Math.floor(driftComboRef.current / 650));
      } else if (driftComboRef.current > 0) {
        driftHoldTimer.current -= dt;
        if (driftHoldTimer.current <= 0) {
          const banked = Math.round(driftComboRef.current * driftMultRef.current);
          driftTotalRef.current += banked;
          sessionDriftBank.current += banked;
          if (banked >= 250 && mode !== 'freeroam') {
            pushToast(`+${banked.toLocaleString()} Drift`, undefined, 'gold');
          }
          driftComboRef.current = 0;
          driftMultRef.current = 1;
        }
      }

      // Race progression & checkpoint detection
      if (activeEvent && !raceFinishedRef.current && raceCountdown === 0) {
        raceElapsedRef.current += dt;

        if (activeEvent.mode === 'drift') {
          const duration = 75;
          if (raceElapsedRef.current >= duration) {
            driftTotalRef.current += Math.round(driftComboRef.current * driftMultRef.current);
            completeActiveEvent();
          }
          telemetry.nextCheckpointX = 110;
          telemetry.nextCheckpointZ = 66;
        } else if (checkpoints.length > 0) {
          const cp = checkpoints[checkpointIdxRef.current];
          telemetry.nextCheckpointX = cp.x;
          telemetry.nextCheckpointZ = cp.z;
          telemetry.nextCheckpointYaw = cp.yaw;

          const distToCp = Math.hypot(p.x - cp.x, p.z - cp.z);
          const parkingOk = !cp.isParkingBox || speedKmh < 14;
          if (distToCp < cp.radius && parkingOk) {
            audioEngine.playBeep(Boolean(cp.isFinish), settings.sfxVolume);
            if (activeEvent.mode === 'sprint' || activeEvent.mode === 'school') {
              if (checkpointIdxRef.current >= checkpoints.length - 1) {
                completeActiveEvent();
              } else {
                checkpointIdxRef.current++;
              }
            } else {
              // Circuit or Time Trial loop
              if (checkpointIdxRef.current === 0) {
                if (lapRef.current >= activeEvent.laps) {
                  completeActiveEvent();
                } else {
                  lapRef.current++;
                  pushToast(`Lap ${lapRef.current} / ${activeEvent.laps}`, undefined, 'accent');
                  checkpointIdxRef.current = 1;
                }
              } else {
                checkpointIdxRef.current = (checkpointIdxRef.current + 1) % checkpoints.length;
              }
            }
          }
        }

        // Compute live race position vs AI racers
        if (activeEvent.aiCount > 0) {
          const racers = dynamicVehicles.filter((v) => v.kind === 'racer');
          const cp = checkpoints[checkpointIdxRef.current];
          const myProgress = lapRef.current * 10000 + checkpointIdxRef.current * 100 - (cp ? Math.hypot(p.x - cp.x, p.z - cp.z) : 0);
          let ahead = 0;
          for (let i = 0; i < racers.length; i++) {
            const rv = racers[i];
            // Read estimated progress encoded via checkpoint proximity / yaw order
            const rDist = cp ? Math.hypot(rv.x - cp.x, rv.z - cp.z) : 999;
            if (rDist + 14 < (cp ? Math.hypot(p.x - cp.x, p.z - cp.z) : 999)) ahead++;
          }
          telemetry.racePosition = Math.min(racers.length + 1, 1 + ahead);
          telemetry.raceTotalRacers = racers.length + 1;
          void myProgress;
        } else {
          telemetry.racePosition = 1;
          telemetry.raceTotalRacers = 1;
        }
      }

      // Sync persistent stats every 3 seconds
      telemetrySyncTimer.current += dt;
      if (telemetrySyncTimer.current > 3.0) {
        telemetrySyncTimer.current = 0;
        const deltaKm = sessionDistM.current / 1000;
        if (deltaKm > 0.005 || sessionDriftBank.current > 0) {
          syncDriveTelemetry(deltaKm, sessionTopSpeed.current, sessionDriftBank.current);
          saveLastPosition(p.x, p.y, p.z, p.yaw);
          sessionDistM.current = 0;
          sessionDriftBank.current = 0;
        }
      }
    }

    // Smooth fixed-timestep interpolation between previous & current physics tick!
    const alpha = Math.max(0, Math.min(1, accumRef.current / (1 / 60)));
    const ix = p.prevX + (p.x - p.prevX) * alpha;
    const iy = p.prevY + (p.y - p.prevY) * alpha;
    const iz = p.prevZ + (p.z - p.prevZ) * alpha;
    let dYaw = p.yaw - p.prevYaw;
    while (dYaw > Math.PI) dYaw -= Math.PI * 2;
    while (dYaw < -Math.PI) dYaw += Math.PI * 2;
    const iYaw = p.prevYaw + dYaw * alpha;
    const iPitch = p.prevPitch + (p.pitch - p.prevPitch) * alpha;
    const iRoll = p.prevRoll + (p.roll - p.prevRoll) * alpha;

    // Push high-frequency telemetry snapshot
    const spdMs = Math.hypot(p.vx, p.vz);
    telemetry.x = ix;
    telemetry.y = iy;
    telemetry.z = iz;
    telemetry.yaw = iYaw;
    telemetry.vx = p.vx;
    telemetry.vz = p.vz;
    telemetry.speedMs = spdMs;
    telemetry.speedKmh = spdMs * 3.6;
    telemetry.rpm = p.rpm;
    telemetry.gear = p.gear;
    telemetry.throttle = input.throttle;
    telemetry.brake = input.brake;
    telemetry.steer = p.smoothedSteerInput;
    telemetry.wheelSpin = p.wheelSpin;
    telemetry.nitro = p.nitro;
    telemetry.nitroActive = p.nitroActive;
    telemetry.drifting = p.drifting;
    telemetry.driftAngleDeg = p.driftAngleDeg;
    telemetry.driftComboScore = Math.round(driftComboRef.current);
    telemetry.driftMultiplier = driftMultRef.current;
    telemetry.driftTotalScore = Math.round(driftTotalRef.current + driftComboRef.current * driftMultRef.current);
    telemetry.pitch = iPitch;
    telemetry.roll = iRoll;
    telemetry.suspensionBump = p.suspensionBump;
    telemetry.wheelCompression[0] = p.wheelCompression[0];
    telemetry.wheelCompression[1] = p.wheelCompression[1];
    telemetry.wheelCompression[2] = p.wheelCompression[2];
    telemetry.wheelCompression[3] = p.wheelCompression[3];
    telemetry.landingImpact = p.landingImpact;
    telemetry.revLimiterHit = p.revLimiterHit;
    telemetry.surface = p.surface;
    telemetry.wetness = wetness;
    telemetry.grounded = p.grounded;
    telemetry.impactIntensity = p.impactIntensity;
    telemetry.headlightsOn = headlightsOn;
    telemetry.braking = input.brake > 0.1 || input.handbrake;
    telemetry.reversing = p.gear === -1;
    telemetry.raceElapsedSec = raceElapsedRef.current;
    telemetry.raceLap = lapRef.current;
    telemetry.raceTotalLaps = activeEvent?.laps ?? 1;
    telemetry.raceCheckpointIdx = checkpointIdxRef.current;
    telemetry.raceTotalCheckpoints = checkpoints.length;
    telemetry.fps = Math.round(1 / Math.max(0.008, rawDt));

    // Update Three.js transform directly with interpolated pose (zero React re-render!)
    if (groupRef.current) {
      groupRef.current.position.set(ix, iy, iz);
      groupRef.current.rotation.set(0, iYaw, 0);
    }

    // Throttle small visual prop updates for wheel spin/steer/body roll
    visTimer.current += dt;
    if (visTimer.current > 0.033) {
      visTimer.current = 0;
      setVis({
        steer: p.steerAngle,
        spin: p.wheelSpin,
        pitch: p.pitch,
        roll: p.roll,
        bump: p.suspensionBump,
        braking: telemetry.braking,
        reversing: telemetry.reversing,
        nitro: p.nitroActive
      });
    }

    // Feed procedural audio synthesizer
    audioEngine.update({
      active: !paused && activeModal === null,
      rpm: p.rpm,
      gear: p.gear,
      throttle: input.throttle,
      speedKmh: telemetry.speedKmh,
      drifting: p.drifting,
      driftAngleDeg: p.driftAngleDeg,
      nitroActive: p.nitroActive,
      revLimiter: p.revLimiterHit,
      surface: p.surface,
      wetness,
      rainIntensity: weather === 'storm' ? 1.2 : weather === 'rain' ? 1 : weather === 'fog' ? 0.15 : 0,
      volumes: {
        master: settings.masterVolume,
        engine: settings.engineVolume,
        sfx: settings.sfxVolume,
        ambience: settings.ambienceVolume,
        music: settings.musicVolume,
        muted: settings.muted
      }
    });
  });

  // Render active race checkpoint beacon rings right in world space
  const activeCp = activeEvent && mode !== 'drift' && checkpoints[telemetry.raceCheckpointIdx]
    ? checkpoints[telemetry.raceCheckpointIdx]
    : null;

  return (
    <>
      <group ref={groupRef}>
        <Suspense
          fallback={
            <VehicleMesh
              spec={spec}
              custom={customizations}
              headlightsOn={headlightsOn}
              braking={vis.braking}
              reversing={vis.reversing}
              nitroActive={vis.nitro}
              steerAngle={vis.steer}
              wheelSpin={vis.spin}
              bodyPitch={vis.pitch}
              bodyRoll={vis.roll}
              suspensionBump={vis.bump}
            />
          }
        >
          <RealCarModel
            spec={spec}
            custom={customizations}
            headlightsOn={headlightsOn}
            braking={vis.braking}
            reversing={vis.reversing}
            nitroActive={vis.nitro}
            liveTelemetry={true}
          />
        </Suspense>
        {headlightsOn && (
          <>
            <mesh position={[-0.62, 0.56, 7.6]} rotation={[-Math.PI / 2 - 0.04, 0, 0]}>
              <coneGeometry args={[2.1, 12, 12, 1, true]} />
              <meshBasicMaterial color="#fef9c3" transparent opacity={0.11} depthWrite={false} side={2} />
            </mesh>
            <mesh position={[0.62, 0.56, 7.6]} rotation={[-Math.PI / 2 - 0.04, 0, 0]}>
              <coneGeometry args={[2.1, 12, 12, 1, true]} />
              <meshBasicMaterial color="#fef9c3" transparent opacity={0.11} depthWrite={false} side={2} />
            </mesh>
          </>
        )}
      </group>

      {/* Active Checkpoint Gate */}
      {activeCp && screen === 'playing' && (
        <group position={[activeCp.x, 0.2, activeCp.z]} rotation={[0, activeCp.yaw, 0]}>
          {activeCp.isParkingBox ? (
            <mesh position={[0, 0.08, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <ringGeometry args={[3.4, 4.1, 4]} />
              <meshBasicMaterial color="#22c55e" transparent opacity={0.9} side={THREE.DoubleSide} />
            </mesh>
          ) : (
            <>
              <mesh position={[0, 0.12, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                <ringGeometry args={[activeCp.radius - 1.2, activeCp.radius, 32]} />
                <meshBasicMaterial
                  color={activeCp.isFinish ? '#22c55e' : '#ff5a1f'}
                  transparent
                  opacity={0.78}
                  side={THREE.DoubleSide}
                />
              </mesh>
              <mesh position={[-7.5, 4.8, 0]}>
                <cylinderGeometry args={[0.25, 0.35, 9.6, 8]} />
                <meshStandardMaterial
                  color={activeCp.isFinish ? '#22c55e' : '#ff5a1f'}
                  emissive={activeCp.isFinish ? '#22c55e' : '#ff5a1f'}
                  emissiveIntensity={1.6}
                />
              </mesh>
              <mesh position={[7.5, 4.8, 0]}>
                <cylinderGeometry args={[0.25, 0.35, 9.6, 8]} />
                <meshStandardMaterial
                  color={activeCp.isFinish ? '#22c55e' : '#ff5a1f'}
                  emissive={activeCp.isFinish ? '#22c55e' : '#ff5a1f'}
                  emissiveIntensity={1.6}
                />
              </mesh>
            </>
          )}
        </group>
      )}
    </>
  );
};
