import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { telemetry } from '../../store/telemetry';
import { useGameStore } from '../../store/useGameStore';

interface SmokeParticle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  life: number;
  scale: number;
}

const MAX_PARTICLES = 100;
const MAX_SKIDS = 190;

export const ParticlesAndSkids: React.FC = () => {
  const paused = useGameStore((s) => s.paused);
  const screen = useGameStore((s) => s.screen);
  const weather = useGameStore((s) => s.weather);
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const skidRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const skidCursor = useRef(0);
  const spawnAccum = useRef(0);
  const skidAccum = useRef(0);

  const pool = useMemo<SmokeParticle[]>(
    () =>
      Array.from({ length: MAX_PARTICLES }, () => ({
        active: false,
        x: 0,
        y: -100,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        age: 0,
        life: 0.7,
        scale: 0.5
      })),
    []
  );

  const isWet = weather === 'rain' || weather === 'storm';

  useFrame((_, dt) => {
    if (screen !== 'playing' || paused) return;
    const safeDt = Math.min(dt, 0.05);
    const fx = Math.sin(telemetry.yaw);
    const fz = Math.cos(telemetry.yaw);
    const rx = fz;
    const rz = -fx;

    const wetSpray = isWet && telemetry.speedKmh > 42 && (telemetry.surface === 'asphalt' || telemetry.surface === 'bridge');
    const shouldEmit =
      telemetry.drifting ||
      wetSpray ||
      ((telemetry.surface === 'dirt' || telemetry.surface === 'sand') && telemetry.speedKmh > 24);

    spawnAccum.current += safeDt;
    const interval = telemetry.drifting ? 0.026 : 0.04;
    if (shouldEmit && spawnAccum.current > interval) {
      spawnAccum.current = 0;
      for (const side of [-0.85, 0.85]) {
        const p = pool.find((item) => !item.active);
        if (!p) break;
        p.active = true;
        p.x = telemetry.x - fx * 1.45 + rx * side;
        p.y = telemetry.y + 0.25;
        p.z = telemetry.z - fz * 1.45 + rz * side;
        p.vx = (Math.random() - 0.5) * 1.4 - fx * (wetSpray ? 2.5 : 0.6);
        p.vy = wetSpray ? 1.6 + Math.random() * 1.8 : 1.1 + Math.random() * 1.3;
        p.vz = (Math.random() - 0.5) * 1.4 - fz * (wetSpray ? 2.5 : 0.6);
        p.age = 0;
        p.life = wetSpray ? 0.42 + Math.random() * 0.25 : 0.55 + Math.random() * 0.35;
        p.scale = telemetry.drifting ? 0.58 : wetSpray ? 0.4 : 0.48;
      }
    }

    skidAccum.current += safeDt;
    if (
      skidRef.current &&
      (telemetry.drifting || (telemetry.braking && telemetry.speedKmh > 55)) &&
      (telemetry.surface === 'asphalt' || telemetry.surface === 'bridge') &&
      skidAccum.current > 0.024
    ) {
      skidAccum.current = 0;
      for (const side of [-0.82, 0.82]) {
        const idx = skidCursor.current % MAX_SKIDS;
        skidCursor.current++;
        dummy.position.set(
          telemetry.x - fx * 1.35 + rx * side,
          telemetry.y + 0.16,
          telemetry.z - fz * 1.35 + rz * side
        );
        dummy.rotation.set(-Math.PI / 2, 0, -telemetry.yaw);
        dummy.scale.set(0.32, Math.max(0.7, telemetry.speedMs * 0.085), 1);
        dummy.updateMatrix();
        skidRef.current.setMatrixAt(idx, dummy.matrix);
      }
      skidRef.current.instanceMatrix.needsUpdate = true;
    }

    if (meshRef.current) {
      for (let i = 0; i < MAX_PARTICLES; i++) {
        const p = pool[i];
        if (!p.active) {
          dummy.position.set(0, -100, 0);
          dummy.scale.set(0.001, 0.001, 0.001);
          dummy.updateMatrix();
          meshRef.current.setMatrixAt(i, dummy.matrix);
          continue;
        }
        p.age += safeDt;
        if (p.age >= p.life) {
          p.active = false;
          continue;
        }
        p.x += p.vx * safeDt;
        p.y += p.vy * safeDt;
        p.z += p.vz * safeDt;
        const lifeT = p.age / p.life;
        const s = p.scale * (0.65 + lifeT * 1.85) * (1 - lifeT * 0.45);
        dummy.position.set(p.x, p.y, p.z);
        dummy.rotation.set(lifeT, lifeT * 1.5, 0);
        dummy.scale.set(s, s * 0.78, s);
        dummy.updateMatrix();
        meshRef.current.setMatrixAt(i, dummy.matrix);
      }
      meshRef.current.instanceMatrix.needsUpdate = true;
    }
  });

  const particleColor =
    telemetry.surface === 'dirt' || telemetry.surface === 'sand'
      ? '#c8a67c'
      : isWet
      ? '#dbeafe'
      : '#e2e8f0';

  return (
    <group>
      <instancedMesh ref={meshRef} args={[undefined, undefined, MAX_PARTICLES]} frustumCulled={false}>
        <dodecahedronGeometry args={[0.52, 0]} />
        <meshBasicMaterial color={particleColor} transparent opacity={isWet ? 0.28 : 0.34} depthWrite={false} />
      </instancedMesh>
      <instancedMesh ref={skidRef} args={[undefined, undefined, MAX_SKIDS]} frustumCulled={false}>
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial color="#0b0f17" transparent opacity={0.44} depthWrite={false} />
      </instancedMesh>
    </group>
  );
};
