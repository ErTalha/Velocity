import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useGLTF } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { getCarModelUrl } from '../world/realAssets';
import { VehicleCustomizations, VehicleSpec } from '../config/vehicles';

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
}

const CAR_URL = getCarModelUrl();

let cachedShadowTex: THREE.CanvasTexture | null = null;
function getSoftContactShadowTexture(): THREE.CanvasTexture {
  if (cachedShadowTex) return cachedShadowTex;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(128, 256, 28, 128, 256, 195);
  g.addColorStop(0.0, 'rgba(6, 9, 14, 0.72)');
  g.addColorStop(0.52, 'rgba(6, 9, 14, 0.42)');
  g.addColorStop(0.82, 'rgba(6, 9, 14, 0.12)');
  g.addColorStop(1.0, 'rgba(6, 9, 14, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 512);
  cachedShadowTex = new THREE.CanvasTexture(c);
  return cachedShadowTex;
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
  castShadow = true
}) => {
  const { scene } = useGLTF(CAR_URL);
  const bodyRef = useRef<THREE.Group>(null);
  const paintColor = custom?.paintColor ?? spec.defaultColor;
  const wheelColor = custom?.wheelColor ?? null;
  const underglow = custom?.underglow ?? null;
  const suspOffset = custom?.suspensionOffset ?? 0;

  // Clone scene graph and cache refs to animated wheels + paint/light materials
  const cloned = useMemo(() => {
    const root = scene.clone(true);
    const wheels: { node: THREE.Object3D; isFront: boolean; baseQuat: THREE.Quaternion }[] = [];
    const paintMats: THREE.MeshStandardMaterial[] = [];
    const rimMats: THREE.MeshStandardMaterial[] = [];
    const brakeMats: THREE.MeshStandardMaterial[] = [];
    const headMats: THREE.MeshStandardMaterial[] = [];

    root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.castShadow = castShadow;
        mesh.receiveShadow = true;

        // Clone material once so repainting/lights never mutate shared cache across instances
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
              std.roughness = 0.22;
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

      if (/^Wheel(Front|Rear)(L|R)$/i.test(obj.name)) {
        wheels.push({
          node: obj,
          isFront: /Front/i.test(obj.name),
          baseQuat: obj.quaternion.clone()
        });
      }
    });

    // Compute ground offset so all 4 tires sit flush on y = 0.0
    const box = new THREE.Box3().setFromObject(root);
    const groundOffsetY = -box.min.y;
    const centerZ = -(box.min.z + box.max.z) * 0.5;
    const centerX = -(box.min.x + box.max.x) * 0.5;

    // Slight proportional scaling for distinct vehicle classes (coupe vs supercar vs SUV)
    const sx = spec.bodyStyle === 'suv' ? 1.06 : spec.bodyStyle === 'supercar' ? 1.03 : 1.0;
    const sy = spec.bodyStyle === 'suv' ? 1.24 : spec.bodyStyle === 'supercar' ? 0.94 : 1.0;
    const sz = spec.bodyStyle === 'suv' ? 1.05 : spec.bodyStyle === 'supercar' ? 1.02 : 1.0;

    return { root, wheels, paintMats, rimMats, brakeMats, headMats, groundOffsetY, centerX, centerZ, sx, sy, sz };
  }, [scene, spec.bodyStyle, castShadow]);

  // Apply live paint color from Garage
  useEffect(() => {
    const col = new THREE.Color(paintColor);
    for (const m of cloned.paintMats) {
      m.color.copy(col);
      m.needsUpdate = true;
    }
  }, [paintColor, cloned]);

  // Apply live rim finish from Garage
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

  // Apply live brake & headlight emissive states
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

  // Spin wheels around local axle & steer front wheels smoothly
  const qSteer = useMemo(() => new THREE.Quaternion(), []);
  const qSpin = useMemo(() => new THREE.Quaternion(), []);
  const axisX = useMemo(() => new THREE.Vector3(1, 0, 0), []);
  const axisZ = useMemo(() => new THREE.Vector3(0, 0, 1), []);
  const shadowTex = useMemo(() => getSoftContactShadowTexture(), []);

  useFrame(() => {
    for (const w of cloned.wheels) {
      // Because parent root is Z-up rotated to Y-up, local X is axle and local Z is steering yaw
      qSpin.setFromAxisAngle(axisX, -wheelSpin);
      if (w.isFront) {
        qSteer.setFromAxisAngle(axisZ, Math.max(-0.42, Math.min(0.42, steerAngle)));
        w.node.quaternion.copy(w.baseQuat).multiply(qSteer).multiply(qSpin);
      } else {
        w.node.quaternion.copy(w.baseQuat).multiply(qSpin);
      }
    }
  });

  return (
    <group>
      {/* Feathered soft ambient-occlusion contact shadow */}
      <mesh position={[0, 0.022, 0]} rotation={[-Math.PI / 2, 0, 0]}>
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

      {/* Active white reverse lights indicator */}
      {reversing &&
        [-0.58, 0.58].map((rx, idx) => (
          <mesh key={idx} position={[rx, 0.78, -2.26]}>
            <boxGeometry args={[0.24, 0.07, 0.05]} />
            <meshStandardMaterial color="#ffffff" emissive="#e0f2fe" emissiveIntensity={2.8} />
          </mesh>
        ))}

      {/* Subtle nitro flame cones */}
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

// Preload hero model cleanly
useGLTF.preload(CAR_URL);
