import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useGLTF } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { getCarModelUrl } from '../world/realAssets';
import { VehicleCustomizations, VehicleSpec } from '../config/vehicles';
import { telemetry } from '../../store/telemetry';

interface RealCarModelProps {
  spec: VehicleSpec;
  custom?: Partial<VehicleCustomizations>;
  headlightsOn?: boolean;
  braking?: boolean;
  reversing?: boolean;
  nitroActive?: boolean;
  steerAngle?: number;
  wheelSpin?: number;
  bodyPitch?: number;
  bodyRoll?: number;
  suspensionBump?: number;
  castShadow?: boolean;
  liveTelemetry?: boolean;
}

const CAR_URL = getCarModelUrl();

let cachedShadowTex: THREE.CanvasTexture | null = null;
function getSoftContactShadowTexture(): THREE.CanvasTexture {
  if (cachedShadowTex) return cachedShadowTex;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(128, 256, 30, 128, 256, 200);
  g.addColorStop(0.0, 'rgba(6, 9, 14, 0.72)');
  g.addColorStop(0.5, 'rgba(6, 9, 14, 0.44)');
  g.addColorStop(0.8, 'rgba(6, 9, 14, 0.14)');
  g.addColorStop(1.0, 'rgba(6, 9, 14, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 512);
  cachedShadowTex = new THREE.CanvasTexture(c);
  return cachedShadowTex;
}

interface WheelRef {
  node: THREE.Object3D;
  index: number; // 0=FL, 1=FR, 2=RL, 3=RR
  isFront: boolean;
  basePos: THREE.Vector3;
}

export const RealCarModel: React.FC<RealCarModelProps> = ({
  spec,
  custom,
  headlightsOn = false,
  braking = false,
  reversing = false,
  nitroActive = false,
  steerAngle = 0,
  wheelSpin = 0,
  bodyPitch = 0,
  bodyRoll = 0,
  suspensionBump = 0,
  castShadow = true,
  liveTelemetry = false
}) => {
  const { scene } = useGLTF(CAR_URL);
  const bodyRef = useRef<THREE.Group>(null);
  const paintColor = custom?.paintColor ?? spec.defaultColor;
  const wheelColor = custom?.wheelColor ?? null;
  const underglow = custom?.underglow ?? null;
  const suspOffset = custom?.suspensionOffset ?? 0;

  const cloned = useMemo(() => {
    const root = scene.clone(true);
    const wheels: WheelRef[] = [];
    let steeringWheel: { node: THREE.Object3D; baseQuat: THREE.Quaternion } | null = null;
    const paintMats: THREE.MeshStandardMaterial[] = [];
    const rimMats: THREE.MeshStandardMaterial[] = [];
    const brakeMats: THREE.MeshStandardMaterial[] = [];
    const headMats: THREE.MeshStandardMaterial[] = [];

    root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.castShadow = castShadow;
        mesh.receiveShadow = true;

        if (mesh.material) {
          const clonedMat = Array.isArray(mesh.material)
            ? mesh.material.map((m) => m.clone())
            : mesh.material.clone();
          mesh.material = clonedMat;

          const mats = Array.isArray(clonedMat) ? clonedMat : [clonedMat];
          for (const m of mats) {
            const std = m as THREE.MeshPhysicalMaterial;
            if (!std.isMeshStandardMaterial) continue;
            const nm = std.name || '';
            if (/^Paint 1/i.test(nm)) {
              std.roughness = 0.2;
              std.metalness = 0.62;
              std.envMapIntensity = 1.25;
              if ('clearcoat' in std) {
                std.clearcoat = 1.0;
                std.clearcoatRoughness = 0.06;
              }
              paintMats.push(std);
            } else if (/^Rim1$/i.test(nm)) {
              std.envMapIntensity = 1.35;
              rimMats.push(std);
            } else if (/Brakelight/i.test(nm)) {
              brakeMats.push(std);
            } else if (/Headlight/i.test(nm)) {
              headMats.push(std);
            } else if (/Glass/i.test(nm)) {
              std.envMapIntensity = 1.4;
            }
          }
        }
      }

      // Reset baked 30-degree steering twist inside CarConcept.glb so wheels track straight & steer cleanly!
      if (/^Wheel(Front|Rear)(L|R)$/i.test(obj.name)) {
        const isFront = /Front/i.test(obj.name);
        const isLeft = /L$/i.test(obj.name);
        const index = isFront ? (isLeft ? 0 : 1) : (isLeft ? 2 : 3);
        obj.quaternion.identity();
        wheels.push({
          node: obj,
          index,
          isFront,
          basePos: obj.position.clone()
        });
      }

      if (obj.name === 'InteriorSteeringCylinder') {
        steeringWheel = { node: obj, baseQuat: obj.quaternion.clone() };
      }
    });

    const swRef = steeringWheel as { node: THREE.Object3D; baseQuat: THREE.Quaternion } | null;

    // Recompute exact bounding box AFTER straightening wheels so all 4 tires sit dead-flush on y = 0.0!
    root.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(root);

    const sx = spec.bodyStyle === 'suv' ? 1.06 : spec.bodyStyle === 'supercar' ? 1.03 : 1.0;
    const sy = spec.bodyStyle === 'suv' ? 1.24 : spec.bodyStyle === 'supercar' ? 0.94 : 1.0;
    const sz = spec.bodyStyle === 'suv' ? 1.05 : spec.bodyStyle === 'supercar' ? 1.02 : 1.0;

    const groundOffsetY = -box.min.y * sy;
    const centerZ = -(box.min.z + box.max.z) * 0.5 * sz;
    const centerX = -(box.min.x + box.max.x) * 0.5 * sx;

    return { root, wheels, steeringWheel: swRef, paintMats, rimMats, brakeMats, headMats, groundOffsetY, centerX, centerZ, sx, sy, sz };
  }, [scene, spec.bodyStyle, castShadow]);

  useEffect(() => {
    const col = new THREE.Color(paintColor);
    for (const m of cloned.paintMats) {
      m.color.copy(col);
      m.needsUpdate = true;
    }
  }, [paintColor, cloned]);

  useEffect(() => {
    if (!wheelColor) return;
    const col = new THREE.Color(wheelColor);
    for (const m of cloned.rimMats) {
      m.color.copy(col);
      m.metalness = 0.85;
      m.roughness = 0.24;
      m.needsUpdate = true;
    }
  }, [wheelColor, cloned]);

  useEffect(() => {
    for (const m of cloned.brakeMats) {
      m.emissive.set(braking ? '#ff1a1a' : headlightsOn ? '#b91c1c' : '#330000');
      m.emissiveIntensity = braking ? 2.6 : headlightsOn ? 1.0 : 0.25;
      m.needsUpdate = true;
    }
    for (const m of cloned.headMats) {
      m.emissive.set(headlightsOn ? '#fff8dc' : '#000000');
      m.emissiveIntensity = headlightsOn ? 2.2 : 0.0;
      m.needsUpdate = true;
    }
  }, [braking, headlightsOn, cloned]);

  const qSteer = useMemo(() => new THREE.Quaternion(), []);
  const qSpin = useMemo(() => new THREE.Quaternion(), []);
  const qSteerWheel = useMemo(() => new THREE.Quaternion(), []);
  const axisX = useMemo(() => new THREE.Vector3(1, 0, 0), []);
  const axisY = useMemo(() => new THREE.Vector3(0, 1, 0), []);
  const axisZ = useMemo(() => new THREE.Vector3(0, 0, 1), []);
  const shadowTex = useMemo(() => getSoftContactShadowTexture(), []);

  useFrame(() => {
    const steer = liveTelemetry ? -telemetry.steer * 0.44 : steerAngle;
    const spin = liveTelemetry ? telemetry.wheelSpin : wheelSpin;
    const pitch = liveTelemetry ? telemetry.pitch : bodyPitch;
    const roll = liveTelemetry ? telemetry.roll : bodyRoll;
    const bump = liveTelemetry ? telemetry.suspensionBump : suspensionBump;

    if (bodyRef.current) {
      bodyRef.current.position.y = cloned.groundOffsetY + suspOffset + bump;
      bodyRef.current.rotation.set(pitch, 0, roll);
    }

    // Independent 4-wheel suspension travel + pure steer(Z) & spin(X) from identity basis!
    qSpin.setFromAxisAngle(axisX, -spin);
    qSteer.setFromAxisAngle(axisZ, Math.max(-0.5, Math.min(0.5, steer)));
    for (const w of cloned.wheels) {
      const comp = liveTelemetry ? telemetry.wheelCompression[w.index] : 0;
      w.node.position.z = w.basePos.z + (comp - 0.06) * 0.55;
      if (w.isFront) {
        w.node.quaternion.copy(qSteer).multiply(qSpin);
      } else {
        w.node.quaternion.copy(qSpin);
      }
    }

    // Animate interior steering wheel synchronously
    if (cloned.steeringWheel) {
      qSteerWheel.setFromAxisAngle(axisY, steer * 3.0);
      cloned.steeringWheel.node.quaternion.copy(cloned.steeringWheel.baseQuat).multiply(qSteerWheel);
    }
  });

  return (
    <group>
      {/* Feathered soft AO contact shadow hugging road surface */}
      <mesh position={[0, 0.025, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[2.95, 5.85]} />
        <meshBasicMaterial map={shadowTex} transparent depthWrite={false} />
      </mesh>

      {underglow && (
        <mesh position={[0, 0.035, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[2.4, 4.7]} />
          <meshBasicMaterial color={underglow} transparent opacity={0.28} side={THREE.DoubleSide} depthWrite={false} />
        </mesh>
      )}

      <group
        ref={bodyRef}
        position={[cloned.centerX, cloned.groundOffsetY + suspOffset + suspensionBump, cloned.centerZ]}
        rotation={[bodyPitch, 0, bodyRoll]}
        scale={[cloned.sx, cloned.sy, cloned.sz]}
      >
        <primitive object={cloned.root} />
      </group>

      {reversing &&
        [-0.56, 0.56].map((rx, idx) => (
          <mesh key={idx} position={[rx, 0.42, -2.35]}>
            <boxGeometry args={[0.24, 0.055, 0.05]} />
            <meshStandardMaterial color="#f8fafc" emissive="#e0f2fe" emissiveIntensity={3.2} />
          </mesh>
        ))}

      {nitroActive &&
        [-0.52, 0.52].map((ex, i) => (
          <mesh key={i} position={[ex, 0.28, -2.55]} rotation={[-Math.PI / 2, 0, 0]}>
            <coneGeometry args={[0.14, 1.05, 10]} />
            <meshBasicMaterial color="#38bdf8" transparent opacity={0.82} />
          </mesh>
        ))}
    </group>
  );
};

useGLTF.preload(CAR_URL);
