import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { MAIN_LOOP_SAMPLES } from '../world/worldData';
import { dynamicVehicles, telemetry } from '../../store/telemetry';
import { useGameStore } from '../../store/useGameStore';
import { useSaveStore } from '../../store/useSaveStore';
import { VehicleMesh } from './VehicleMesh';
import { VEHICLES } from '../config/vehicles';
import { DIFFICULTY_MULTIPLIERS } from '../config/events';

const TRAFFIC_COLORS = ['#94a3b8', '#e2e8f0', '#3b82f6', '#10b981', '#f59e0b', '#64748b', '#ef4444'];
const RACER_COLORS = ['#06b6d4', '#a855f7', '#22c55e'];

interface AgentCar {
  id: string;
  progress: number; // 0..1 on main loop
  laneOffset: number;
  baseSpeed: number; // m/s
  curSpeed: number;
  color: string;
  kind: 'traffic' | 'racer';
  specIdx: number;
}

export const TrafficAndAI: React.FC<{ trafficCount: number }> = ({ trafficCount }) => {
  const paused = useGameStore((s) => s.paused);
  const screen = useGameStore((s) => s.screen);
  const activeEvent = useGameStore((s) => s.activeEvent);
  const raceCountdown = useGameStore((s) => s.raceCountdown);
  const timeOfDay = useGameStore((s) => s.timeOfDay);
  const weather = useGameStore((s) => s.weather);
  const difficulty = useSaveStore((s) => s.settings.difficulty);

  const isNight = timeOfDay < 6.4 || timeOfDay > 19.0 || weather === 'rain' || weather === 'fog';
  const groupRefs = useRef<(THREE.Group | null)[]>([]);

  const agents = useMemo<AgentCar[]>(() => {
    const list: AgentCar[] = [];
    // Autonomous road traffic cars
    const count = Math.min(14, trafficCount);
    for (let i = 0; i < count; i++) {
      const dirLane = i % 2 === 0 ? 3.8 : -3.8;
      list.push({
        id: `traffic_${i}`,
        progress: (i / count + 0.08) % 1,
        laneOffset: dirLane,
        baseSpeed: 13 + (i % 4) * 3.2,
        curSpeed: 13,
        color: TRAFFIC_COLORS[i % TRAFFIC_COLORS.length],
        kind: 'traffic',
        specIdx: i % 3 === 2 ? 2 : 0
      });
    }

    // AI Racing Opponents during race modes
    const aiCount = activeEvent?.aiCount ?? 0;
    const diffMult = DIFFICULTY_MULTIPLIERS[difficulty].aiSpeed;
    for (let i = 0; i < aiCount; i++) {
      list.push({
        id: `racer_${i}`,
        progress: 0.004 + i * 0.006,
        laneOffset: (i % 2 === 0 ? -2.8 : 2.8),
        baseSpeed: (36 + i * 2.8) * diffMult,
        curSpeed: 0,
        color: RACER_COLORS[i % RACER_COLORS.length],
        kind: 'racer',
        specIdx: i === 2 ? 1 : 0
      });
    }
    return list;
  }, [trafficCount, activeEvent?.id, activeEvent?.aiCount, difficulty]);

  useFrame((_, rawDt) => {
    if (screen !== 'playing' || paused) return;
    const dt = Math.min(rawDt, 0.05);
    const totalSamples = MAIN_LOOP_SAMPLES.length;
    // Approximate loop length (~1080m)
    const loopLen = 1080;

    dynamicVehicles.length = 0;

    for (let i = 0; i < agents.length; i++) {
      const a = agents[i];
      const sampleIdx = Math.floor(((a.progress % 1) + 1) % 1 * totalSamples);
      const s = MAIN_LOOP_SAMPLES[sampleIdx];
      const x = s.x + s.nx * a.laneOffset;
      const z = s.z + s.nz * a.laneOffset;
      const dir = a.kind === 'traffic' && a.laneOffset < 0 ? -1 : 1;
      const yaw = Math.atan2(s.tx * dir, s.tz * dir);

      // Traffic yields smoothly if player is right ahead
      let targetSpeed = a.baseSpeed;
      if (a.kind === 'traffic') {
        const dx = telemetry.x - x;
        const dz = telemetry.z - z;
        const dist = Math.hypot(dx, dz);
        if (dist < 14) {
          const fwdDot = dx * Math.sin(yaw) + dz * Math.cos(yaw);
          if (fwdDot > 2.5) targetSpeed = Math.max(0, a.baseSpeed * 0.15);
        }
      } else if (raceCountdown > 0) {
        targetSpeed = 0;
      }

      a.curSpeed += (targetSpeed - a.curSpeed) * Math.min(1, dt * 3.2);
      a.progress = (a.progress + (a.curSpeed * dir * dt) / loopLen + 1) % 1;

      const meshGroup = groupRefs.current[i];
      if (meshGroup) {
        meshGroup.position.set(x, s.y + 0.04, z);
        meshGroup.rotation.set(0, yaw, 0);
      }

      dynamicVehicles.push({
        id: a.id,
        x,
        y: s.y,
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
          <VehicleMesh
            spec={VEHICLES[a.specIdx]}
            custom={{
              paintColor: a.color,
              secondaryColor: '#0f172a',
              spoiler: a.kind === 'racer' ? 'gt_wing' : 'none',
              decal: a.kind === 'racer' ? 'stripe' : 'none',
              windowTint: 0.72
            }}
            headlightsOn={isNight}
            castShadow={false}
            simplified={a.kind === 'traffic'}
          />
        </group>
      ))}
    </group>
  );
};
