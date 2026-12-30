import React, { useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { useGameStore } from '../../store/useGameStore';
import { useSaveStore } from '../../store/useSaveStore';
import { telemetry } from '../../store/telemetry';
import { getDriveSurface } from '../world/worldData';
import { rapierWorld } from '../physics/RapierWorld';

// Unconditionally stable critically-damped spring (Game Programming Gems 4), zero allocations
function smoothDampVec3(
  cur: THREE.Vector3,
  target: THREE.Vector3,
  vel: THREE.Vector3,
  smoothTime: number,
  dt: number
) {
  const omega = 2 / Math.max(0.001, smoothTime);
  const x = omega * dt;
  const exp = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);

  const cx = cur.x - target.x;
  const cy = cur.y - target.y;
  const cz = cur.z - target.z;

  const tx = (vel.x + omega * cx) * dt;
  const ty = (vel.y + omega * cy) * dt;
  const tz = (vel.z + omega * cz) * dt;

  vel.x = (vel.x - omega * tx) * exp;
  vel.y = (vel.y - omega * ty) * exp;
  vel.z = (vel.z - omega * tz) * exp;

  cur.x = target.x + (cx + tx) * exp;
  cur.y = target.y + (cy + ty) * exp;
  cur.z = target.z + (cz + tz) * exp;
}

export const CameraRig: React.FC = () => {
  const { camera } = useThree();
  const screen = useGameStore((s) => s.screen);
  const cameraMode = useGameStore((s) => s.cameraMode);
  const photoFov = useGameStore((s) => s.photoFov);
  const fov = useSaveStore((s) => s.settings.fov);
  const cameraShake = useSaveStore((s) => s.settings.cameraShake);

  // Critically-damped spring state for chase camera
  const camPos = useRef(new THREE.Vector3(-20, 3.6, 118));
  const camVel = useRef(new THREE.Vector3());
  const lookPos = useRef(new THREE.Vector3(-5, 1.2, 118));
  const lookVel = useRef(new THREE.Vector3());
  const chaseYaw = useRef(Math.PI / 2);
  const cineAngle = useRef(0);
  const lastScreen = useRef(screen);

  // Pre-allocated scratch vectors (zero GC per frame!)
  const targetPos = useRef(new THREE.Vector3());
  const targetLook = useRef(new THREE.Vector3());
  const rayDir = useRef(new THREE.Vector3());

  useFrame((state, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    const persp = camera as THREE.PerspectiveCamera;

    if (screen === 'menu') {
      const t = state.clock.elapsedTime;
      const radius = 6.8;
      const ang = t * 0.22 + 0.65;
      camera.position.set(Math.sin(ang) * radius, 1.95 + Math.sin(t * 0.45) * 0.12, Math.cos(ang) * radius);
      camera.lookAt(0, 0.72, 0);
      if (persp.isPerspectiveCamera) {
        persp.fov += (40 - persp.fov) * dt * 4;
        persp.updateProjectionMatrix();
      }
      lastScreen.current = screen;
      return;
    }

    if (screen === 'garage') {
      if (persp.isPerspectiveCamera) {
        persp.fov += (40 - persp.fov) * dt * 5;
        persp.updateProjectionMatrix();
      }
      lastScreen.current = screen;
      return;
    }

    if (cameraMode === 'photo') {
      if (persp.isPerspectiveCamera && Math.abs(persp.fov - photoFov) > 0.2) {
        persp.fov += (photoFov - persp.fov) * Math.min(1, dt * 8);
        persp.updateProjectionMatrix();
      }
      return;
    }

    const speedMs = telemetry.speedMs;
    const speedRatio = Math.min(1, telemetry.speedKmh / 290);

    // Subtle velocity/drift-aware heading blend (lets driver see apex while drifting!)
    let desiredYaw = telemetry.yaw;
    if (speedMs > 6 && cameraMode === 'chase') {
      const velYaw = Math.atan2(telemetry.vx, telemetry.vz);
      let slipDiff = velYaw - telemetry.yaw;
      while (slipDiff > Math.PI) slipDiff -= Math.PI * 2;
      while (slipDiff < -Math.PI) slipDiff += Math.PI * 2;
      const driftBlend = telemetry.drifting ? 0.42 : 0.18;
      desiredYaw = telemetry.yaw + Math.max(-0.55, Math.min(0.55, slipDiff)) * driftBlend;
    }

    let yawErr = desiredYaw - chaseYaw.current;
    while (yawErr > Math.PI) yawErr -= Math.PI * 2;
    while (yawErr < -Math.PI) yawErr += Math.PI * 2;
    const enteredPlay = lastScreen.current !== 'playing' && screen === 'playing';
    lastScreen.current = screen;

    chaseYaw.current = enteredPlay ? telemetry.yaw : chaseYaw.current + yawErr * Math.min(1, dt * 6.8);

    const fx = Math.sin(chaseYaw.current);
    const fz = Math.cos(chaseYaw.current);
    const rx = fz;
    const rz = -fx;

    let sx = 0;
    let sy = 0;
    if (cameraShake) {
      const surfRough = telemetry.surface === 'dirt' ? 0.04 : telemetry.surface === 'sand' ? 0.05 : 0;
      const mag =
        telemetry.impactIntensity * 0.42 +
        telemetry.landingImpact * 0.28 +
        (telemetry.nitroActive ? 0.038 : 0) +
        surfRough * speedRatio;
      sx = (Math.random() - 0.5) * mag;
      sy = (Math.random() - 0.5) * mag;
    }

    const tPos = targetPos.current;
    const tLook = targetLook.current;

    if (cameraMode === 'chase') {
      const accelPush = telemetry.throttle * 0.55 - telemetry.brake * 0.65;
      const back = 6.2 + speedRatio * 1.65 + accelPush + (telemetry.nitroActive ? 0.75 : 0);
      const up = 2.25 + speedRatio * 0.24 - telemetry.pitch * 0.8;
      const cornerLead = -telemetry.steer * 0.68;

      tPos.set(
        telemetry.x - fx * back + rx * cornerLead * 0.35 + sx,
        telemetry.y + up + sy,
        telemetry.z - fz * back + rz * cornerLead * 0.35
      );
      tLook.set(
        telemetry.x + fx * 6.5 + rx * cornerLead * 0.7,
        telemetry.y + 1.15 - telemetry.pitch * 1.2,
        telemetry.z + fz * 6.5 + rz * cornerLead * 0.7
      );

      // Rapier raycast wall/building collision avoidance (never clips inside buildings!)
      const ox = telemetry.x;
      const oy = telemetry.y + 1.25;
      const oz = telemetry.z;
      rayDir.current.set(tPos.x - ox, tPos.y - oy, tPos.z - oz);
      const rayLen = rayDir.current.length();
      if (rayLen > 0.5) {
        rayDir.current.divideScalar(rayLen);
        const hitDist = rapierWorld.castWorldRay(ox, oy, oz, rayDir.current.x, rayDir.current.y, rayDir.current.z, rayLen);
        if (hitDist !== null && hitDist < rayLen - 0.35) {
          const safeDist = Math.max(2.2, hitDist - 0.55);
          tPos.set(ox + rayDir.current.x * safeDist, oy + rayDir.current.y * safeDist, oz + rayDir.current.z * safeDist);
        }
      }

      // Terrain clearance clamp
      const groundAtCam = getDriveSurface(tPos.x, tPos.z).height;
      if (tPos.y < groundAtCam + 1.05) tPos.y = groundAtCam + 1.05;
    } else if (cameraMode === 'cockpit') {
      const carFx = Math.sin(telemetry.yaw);
      const carFz = Math.cos(telemetry.yaw);
      // CarConcept.glb uses a center-seat cockpit (InteriorSteeringCylinder x = 0.0009m)!
      tPos.set(
        telemetry.x + carFx * 0.14 + sx * 0.18,
        telemetry.y + 1.0 + sy * 0.18 - telemetry.suspensionBump * 0.35,
        telemetry.z + carFz * 0.14
      );
      tLook.set(telemetry.x + carFx * 24, telemetry.y + 0.94 - telemetry.pitch * 8, telemetry.z + carFz * 24);
    } else if (cameraMode === 'hood') {
      const carFx = Math.sin(telemetry.yaw);
      const carFz = Math.cos(telemetry.yaw);
      tPos.set(telemetry.x + carFx * 1.15 + sx * 0.2, telemetry.y + 1.12 + sy * 0.2, telemetry.z + carFz * 1.15);
      tLook.set(telemetry.x + carFx * 26, telemetry.y + 0.88 - telemetry.pitch * 8, telemetry.z + carFz * 26);
    } else if (cameraMode === 'bumper') {
      const carFx = Math.sin(telemetry.yaw);
      const carFz = Math.cos(telemetry.yaw);
      tPos.set(telemetry.x + carFx * 2.15 + sx * 0.2, telemetry.y + 0.56 + sy * 0.2, telemetry.z + carFz * 2.15);
      tLook.set(telemetry.x + carFx * 28, telemetry.y + 0.62 - telemetry.pitch * 8, telemetry.z + carFz * 28);
    } else if (cameraMode === 'cinematic') {
      cineAngle.current += dt * 0.38;
      tPos.set(telemetry.x + Math.sin(cineAngle.current) * 9.5, telemetry.y + 3.0, telemetry.z + Math.cos(cineAngle.current) * 9.5);
      tLook.set(telemetry.x, telemetry.y + 0.95, telemetry.z);
    }

    if (
      enteredPlay ||
      camPos.current.distanceTo(tPos) > 35 ||
      (cameraMode !== 'chase' && cameraMode !== 'cinematic')
    ) {
      camPos.current.copy(tPos);
      lookPos.current.copy(tLook);
      camVel.current.set(0, 0, 0);
      lookVel.current.set(0, 0, 0);
    } else {
      // Genuine critically-damped spring integration (zero overshoot, smooth reversal)
      const posSmooth = cameraMode === 'chase' ? 0.16 : 0.32;
      const lookSmooth = cameraMode === 'chase' ? 0.08 : 0.22;
      smoothDampVec3(camPos.current, tPos, camVel.current, posSmooth, dt);
      smoothDampVec3(lookPos.current, tLook, lookVel.current, lookSmooth, dt);
    }

    camera.position.copy(camPos.current);
    camera.lookAt(lookPos.current);

    if (persp.isPerspectiveCamera) {
      const targetFov = fov + speedRatio * 9 + (telemetry.nitroActive ? 5.5 : 0);
      persp.fov += (targetFov - persp.fov) * (1 - Math.exp(-6.0 * dt));
      persp.updateProjectionMatrix();
    }
  });

  if (screen === 'garage') {
    return (
      <OrbitControls
        enablePan={false}
        minDistance={4.6}
        maxDistance={11.0}
        minPolarAngle={0.28}
        maxPolarAngle={Math.PI * 0.46}
        target={[0, 0.45, 0]}
        enableDamping
        dampingFactor={0.07}
      />
    );
  }

  if (screen === 'playing' && cameraMode === 'photo') {
    return (
      <OrbitControls
        target={[telemetry.x, telemetry.y + 0.85, telemetry.z]}
        minDistance={3.4}
        maxDistance={34}
        maxPolarAngle={Math.PI * 0.49}
        enableDamping
      />
    );
  }

  return null;
};
