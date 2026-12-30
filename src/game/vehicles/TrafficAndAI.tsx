import React, { Suspense, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { MAIN_LOOP_SAMPLES, ROAD_Y_OFFSETS } from '../world/worldData';
import { dynamicVehicles, telemetry } from '../../store/telemetry';
import { useGameStore } from '../../store/useGameStore';
import { useSaveStore } from '../../store/useSaveStore';
import { VehicleMesh } from './VehicleMesh';
import { RealCarModel } from './RealCarModel';
import { VEHICLES } from '../config/vehicles';
import { DIFFICULTY_MULTIPLIERS } from '../config/events';

const TRAFFIC_COLORS = ['#94a3b8', '#e2e8f0', '#334155', '#3b82f6', '#475569', '#a3a3a3', '#8c2d2d'];
const RACER_COLORS = ['#06b6d4', '#eab308', '#22c55e'];

interface AgentCar {
  id: string;
  progress: number;       // 0..1 along loop
  laneOffset: number;     // current lateral offset
  targetLaneOffset: number;
  baseSpeed: number;      // m/s
  curSpeed: number;
  dir: 1 | -1;
  color: string;
  kind: 'traffic' | 'racer';
  specIdx: number;
  blockedTimer: number;
  wheelSpin: number;
}

export const TrafficAndAI: React.FC<{ trafficCount: number }> = ({ trafficCount }) => {
  const paused = useGameStore((s) => s.paused);
  const screen = useGameStore((s) => s.screen);
  const activeEvent = useGameStore((s) => s.activeEvent);
  const raceCountdown = useGameStore((s) => s.raceCountdown);
  const timeOfDay = useGameStore((s) => s.timeOfDay);
  const weather = useGameStore((s) => s.weather);
  const difficulty = useSaveStore((s) => s.settings.difficulty);

  const isNight = timeOfDay < 6.0 || timeOfDay > 19.3 || weather === 'rain' || weather === 'storm' || weather === 'fog';
  const groupRefs = useRef<(THREE.Group | null)[]>([]);

  const agents = useMemo<AgentCar[]>(() => {
    const list: AgentCar[] = [];
    const count = Math.min(14, trafficCount);
    for (let i = 0; i < count; i++) {
      const dir: 1 | -1 = i % 2 === 0 ? 1 : -1;
      const lane = dir * 3.8;
      list.push({
        id: `traffic_${i}`,
        progress: (i / count + 0.08) % 1,
        laneOffset: lane,
        targetLaneOffset: lane,
        baseSpeed: 14 + (i % 4) * 3.0,
        curSpeed: 14,
        dir,
        color: TRAFFIC_COLORS[i % TRAFFIC_COLORS.length],
        kind: 'traffic',
        specIdx: i % 3 === 2 ? 2 : 0,
        blockedTimer: 0,
        wheelSpin: 0
      });
    }

    const aiCount = activeEvent?.aiCount ?? 0;
    const diffMult = DIFFICULTY_MULTIPLIERS[difficulty].aiSpeed;
    for (let i = 0; i < aiCount; i++) {
      const lane = i % 2 === 0 ? -2.6 : 2.6;
      list.push({
        id: `racer_${i}`,
        progress: 0.008 + i * 0.008,
        laneOffset: lane,
        targetLaneOffset: lane,
        baseSpeed: (39 + i * 3.2) * diffMult,
        curSpeed: 0,
        dir: 1,
        color: RACER_COLORS[i % RACER_COLORS.length],
        kind: 'racer',
        specIdx: i === 2 ? 1 : 0,
        blockedTimer: 0,
        wheelSpin: 0
      });
    }
    return list;
  }, [trafficCount, activeEvent?.id, activeEvent?.aiCount, difficulty]);

  useFrame((_, rawDt) => {
    if (screen !== 'playing' || paused) return;
    const dt = Math.min(rawDt, 0.05);
    const totalSamples = MAIN_LOOP_SAMPLES.length;
    const loopLen = 1080;

    dynamicVehicles.length = 0;

    for (let i = 0; i < agents.length; i++) {
      const a = agents[i];
      const normP = ((a.progress % 1) + 1) % 1;
      const sampleIdx = Math.floor(normP * totalSamples);
      const aheadIdx = (sampleIdx + a.dir * 5 + totalSamples) % totalSamples;
      const s = MAIN_LOOP_SAMPLES[sampleIdx];
      const sAhead = MAIN_LOOP_SAMPLES[aheadIdx];

      // Corner-speed lookahead: slow smoothly for sharp turns!
      const turnDot = s.tx * sAhead.tx + s.tz * sAhead.tz;
      const cornerFactor = turnDot < 0.85 ? 0.58 : turnDot < 0.94 ? 0.78 : 1.0;

      const x = s.x + s.nx * a.laneOffset;
      const z = s.z + s.nz * a.laneOffset;
      const yaw = Math.atan2(s.tx * a.dir, s.tz * a.dir);
      const fx = Math.sin(yaw);
      const fz = Math.cos(yaw);

      let targetSpeed = a.baseSpeed * cornerFactor;

      if (a.kind === 'racer' && raceCountdown > 0) {
        targetSpeed = 0;
      } else {
        // 1. Inter-vehicle headway spacing against all OTHER agents in the same lane
        let blocked = false;
        for (let j = 0; j < agents.length; j++) {
          if (i === j) continue;
          const o = agents[j];
          const os = MAIN_LOOP_SAMPLES[Math.floor((((o.progress % 1) + 1) % 1) * totalSamples)];
          const ox = os.x + os.nx * o.laneOffset;
          const oz = os.z + os.nz * o.laneOffset;
          const dx = ox - x;
          const dz = oz - z;
          const dist = Math.hypot(dx, dz);
          if (dist < 18) {
            const fwd = dx * fx + dz * fz;
            const lat = Math.abs(dx * fz - dz * fx);
            if (fwd > 1.5 && lat < 2.6) {
              if (a.kind === 'racer') {
                // Racing AI attempts clean overtake lane shift!
                a.targetLaneOffset = o.laneOffset >= 0 ? -3.2 : 3.2;
                if (dist < 8.5) targetSpeed = Math.min(targetSpeed, Math.max(8, o.curSpeed * 0.92));
              } else {
                // Traffic maintains safe braking distance
                targetSpeed = dist < 9 ? 0 : Math.min(targetSpeed, o.curSpeed * 0.72);
                blocked = true;
              }
            }
          }
        }

        // 2. React to player vehicle ahead
        const pdx = telemetry.x - x;
        const pdz = telemetry.z - z;
        const pDist = Math.hypot(pdx, pdz);
        if (pDist < 17) {
          const pFwd = pdx * fx + pdz * fz;
          const pLat = Math.abs(pdx * fz - pdz * fx);
          if (pFwd > 2.0 && pLat < 2.8) {
            if (a.kind === 'racer') {
              a.targetLaneOffset = a.laneOffset >= 0 ? -3.8 : 3.8;
            } else {
              targetSpeed = pDist < 8 ? 0 : Math.min(targetSpeed, telemetry.speedMs * 0.5);
              blocked = true;
            }
          }
        }

        // 3. Recovery if blocked too long
        if (blocked && a.curSpeed < 1.2) {
          a.blockedTimer += dt;
          if (a.blockedTimer > 3.0) {
            a.targetLaneOffset = a.dir * (Math.abs(a.laneOffset) > 3 ? 1.8 : 4.2);
            a.blockedTimer = 0;
          }
        } else {
          a.blockedTimer = Math.max(0, a.blockedTimer - dt);
        }

        // 4. Gentle racing line apex shift for racers
        if (a.kind === 'racer' && turnDot < 0.96) {
          const cross = s.tx * sAhead.tz - s.tz * sAhead.tx;
          a.targetLaneOffset = cross > 0 ? -2.8 : 2.8;
        }
      }

      a.laneOffset += (a.targetLaneOffset - a.laneOffset) * Math.min(1, dt * 2.8);
      const accelRate = targetSpeed < a.curSpeed ? 5.2 : 2.8;
      a.curSpeed += (targetSpeed - a.curSpeed) * Math.min(1, dt * accelRate);
      a.progress = (a.progress + (a.curSpeed * a.dir * dt) / loopLen + 1) % 1;
      a.wheelSpin += (a.curSpeed / 0.38) * dt;

      const meshGroup = groupRefs.current[i];
      if (meshGroup) {
        meshGroup.position.set(x, s.y + ROAD_Y_OFFSETS.main_loop, z);
        meshGroup.rotation.set(0, yaw, 0);
      }

      dynamicVehicles.push({
        id: a.id,
        x,
        y: s.y + ROAD_Y_OFFSETS.main_loop,
        z,
        yaw,
        speedMs: a.curSpeed,
        kind: a.kind,
        color: a.color
      });
    }
  });

  if (screen !== 'playing') return null;

  return (
    <group>
      {agents.map((a, i) => (
        <group
          key={a.id}
          ref={(el) => {
            groupRefs.current[i] = el;
          }}
        >
          {a.kind === 'racer' ? (
            <Suspense
              fallback={
                <VehicleMesh
                  spec={VEHICLES[a.specIdx]}
                  custom={{ paintColor: a.color, secondaryColor: '#0f172a', spoiler: 'gt_wing', decal: 'stripe', windowTint: 0.72 }}
                  headlightsOn={isNight}
                  castShadow={false}
                />
              }
            >
              <RealCarModel
                spec={VEHICLES[a.specIdx]}
                custom={{ paintColor: a.color, secondaryColor: '#0f172a' }}
                headlightsOn={isNight}
                castShadow={false}
              />
            </Suspense>
          ) : (
            <VehicleMesh
              spec={VEHICLES[a.specIdx]}
              custom={{
                paintColor: a.color,
                secondaryColor: '#0f172a',
                spoiler: 'none',
                decal: 'none',
                windowTint: 0.72
              }}
              headlightsOn={isNight}
              castShadow={false}
              simplified={true}
            />
          )}
        </group>
      ))}
    </group>
  );
};
