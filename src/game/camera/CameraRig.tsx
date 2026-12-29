import React, { useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { useGameStore } from '../../store/useGameStore';
import { useSaveStore } from '../../store/useSaveStore';
import { telemetry } from '../../store/telemetry';
import { getTerrainHeight } from '../world/worldData';

export const CameraRig: React.FC = () => {
  const { camera } = useThree();
  const screen = useGameStore((s) => s.screen);
  const cameraMode = useGameStore((s) => s.cameraMode);
  const photoFov = useGameStore((s) => s.photoFov);
  const fov = useSaveStore((s) => s.settings.fov);
  const cameraShake = useSaveStore((s) => s.settings.cameraShake);

  const smoothPos = useRef(new THREE.Vector3(-20, 4.0, 118));
  const smoothLook = useRef(new THREE.Vector3(-6, 1.2, 118));
  const cineAngle = useRef(0);
  const lastScreen = useRef(screen);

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
      return;
    }

    if (screen === 'garage') {
      if (persp.isPerspectiveCamera) {
        persp.fov += (40 - persp.fov) * dt * 5;
        persp.updateProjectionMatrix();
      }
      return;
    }

    if (cameraMode === 'photo') {
      if (persp.isPerspectiveCamera && Math.abs(persp.fov - photoFov) > 0.2) {
        persp.fov += (photoFov - persp.fov) * Math.min(1, dt * 8);
        persp.updateProjectionMatrix();
      }
      return;
    }

    const fx = Math.sin(telemetry.yaw);
    const fz = Math.cos(telemetry.yaw);
    const rx = fz;
    const rz = -fx;
    const speedRatio = Math.min(1, telemetry.speedKmh / 290);

    let sx = 0;
    let sy = 0;
    if (cameraShake) {
      const shakeMag =
        telemetry.impactIntensity * 0.52 +
        (telemetry.nitroActive ? 0.055 : 0) +
        (telemetry.surface === 'dirt' ? speedRatio * 0.04 : 0);
      sx = (Math.random() - 0.5) * shakeMag;
      sy = (Math.random() - 0.5) * shakeMag;
    }

    const desiredPos = new THREE.Vector3();
    const desiredLook = new THREE.Vector3();

    if (cameraMode === 'chase') {
      // Dynamic acceleration pull-back, braking tuck-in & gentle corner lead
      const accelPush = telemetry.throttle * 0.45 - telemetry.brake * 0.55;
      const back = 6.6 + speedRatio * 1.45 + accelPush + (telemetry.nitroActive ? 0.65 : 0);
      const up = 2.35 + speedRatio * 0.22;
      const cornerLead = telemetry.steer * 0.72;
      desiredPos.set(
        telemetry.x - fx * back + rx * cornerLead * 0.4 + sx,
        telemetry.y + up + sy,
        telemetry.z - fz * back + rz * cornerLead * 0.4
      );
      // Terrain ground-clearance anti-clip clamp
      const groundAtCam = getTerrainHeight(desiredPos.x, desiredPos.z);
      if (desiredPos.y < groundAtCam + 1.15) {
        desiredPos.y = groundAtCam + 1.15;
      }
      desiredLook.set(
        telemetry.x + fx * 6.8 + rx * cornerLead * 0.6,
        telemetry.y + 1.25,
        telemetry.z + fz * 6.8 + rz * cornerLead * 0.6
      );
    } else if (cameraMode === 'cockpit') {
      desiredPos.set(telemetry.x + fx * 0.15 + sx * 0.25, telemetry.y + 1.32 + sy * 0.25, telemetry.z + fz * 0.15);
      desiredLook.set(telemetry.x + fx * 22, telemetry.y + 1.18, telemetry.z + fz * 22);
    } else if (cameraMode === 'hood') {
      desiredPos.set(telemetry.x + fx * 1.25 + sx * 0.25, telemetry.y + 1.2 + sy * 0.25, telemetry.z + fz * 1.25);
      desiredLook.set(telemetry.x + fx * 26, telemetry.y + 0.9, telemetry.z + fz * 26);
    } else if (cameraMode === 'bumper') {
      desiredPos.set(telemetry.x + fx * 2.25 + sx * 0.25, telemetry.y + 0.58 + sy * 0.25, telemetry.z + fz * 2.25);
      desiredLook.set(telemetry.x + fx * 28, telemetry.y + 0.65, telemetry.z + fz * 28);
    } else if (cameraMode === 'cinematic') {
      cineAngle.current += dt * 0.42;
      desiredPos.set(
        telemetry.x + Math.sin(cineAngle.current) * 11,
        telemetry.y + 3.4,
        telemetry.z + Math.cos(cineAngle.current) * 11
      );
      desiredLook.set(telemetry.x, telemetry.y + 1.1, telemetry.z);
    }

    const enteredPlay = lastScreen.current !== 'playing' && screen === 'playing';
    lastScreen.current = screen;
    const damping = enteredPlay || (cameraMode !== 'chase' && cameraMode !== 'cinematic') ? 1 : Math.min(1, dt * 8.5);
    smoothPos.current.lerp(desiredPos, damping);
    smoothLook.current.lerp(desiredLook, enteredPlay ? 1 : Math.min(1, dt * 12));
    camera.position.copy(smoothPos.current);
    camera.lookAt(smoothLook.current);

    if (persp.isPerspectiveCamera) {
      const targetFov = fov + speedRatio * 8 + (telemetry.nitroActive ? 5 : 0);
      persp.fov += (targetFov - persp.fov) * Math.min(1, dt * 5);
      persp.updateProjectionMatrix();
    }
  });

  if (screen === 'garage') {
    return (
      <OrbitControls
        enablePan={false}
        minDistance={4.8}
        maxDistance={11.5}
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
        target={[telemetry.x, telemetry.y + 0.9, telemetry.z]}
        minDistance={3.6}
        maxDistance={34}
        maxPolarAngle={Math.PI * 0.49}
        enableDamping
      />
    );
  }

  return null;
};
