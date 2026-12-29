import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { useGameStore } from '../../store/useGameStore';
import { telemetry } from '../../store/telemetry';
import { GraphicsConfig } from '../config/graphics';
import { loadDaylightHDRI } from '../world/realAssets';

interface LightState {
  fogColor: THREE.Color;
  fogDensity: number;
  sunColor: THREE.Color;
  sunIntensity: number;
  hemiSky: THREE.Color;
  hemiGround: THREE.Color;
  hemiIntensity: number;
  envIntensity: number;
  exposure: number;
  isNight: boolean;
  bgIntensity: number;
}

function getCalibratedLighting(hour: number, weather: string): LightState {
  const h = ((hour % 24) + 24) % 24;
  const isNight = h < 5.5 || h > 20.0;
  const isSunrise = h >= 5.5 && h < 8.0;
  const isSunset = h >= 17.5 && h <= 20.0;

  // Calibrated natural neutral daylight baseline (Forza Horizon / Assetto Corsa look!)
  const fogColor = new THREE.Color('#c8d8e6');
  const sunColor = new THREE.Color('#fff9ee');
  const hemiSky = new THREE.Color('#dceafa');
  const hemiGround = new THREE.Color('#6b7265');
  let fogDensity = 0.00095;
  let sunIntensity = 2.85;
  let hemiIntensity = 0.68;
  let envIntensity = 1.0;
  let exposure = 0.96;
  let bgIntensity = 1.0;

  if (isNight) {
    fogColor.set('#0e1726');
    sunColor.set('#b4c8e6');
    hemiSky.set('#223352');
    hemiGround.set('#11151d');
    fogDensity = 0.0019;
    sunIntensity = 0.55;
    hemiIntensity = 0.35;
    envIntensity = 0.25;
    exposure = 0.72;
    bgIntensity = 0.14;
  } else if (isSunrise) {
    const t = (h - 5.5) / 2.5;
    fogColor.set('#d9c8be').lerp(new THREE.Color('#c8d8e6'), t);
    sunColor.set('#ffe2c2').lerp(new THREE.Color('#fff9ee'), t);
    hemiSky.set('#e8ded8').lerp(new THREE.Color('#dceafa'), t);
    sunIntensity = 2.1 + t * 0.75;
    exposure = 0.9 + t * 0.06;
    bgIntensity = 0.75 + t * 0.25;
  } else if (isSunset) {
    const t = (h - 17.5) / 2.5;
    // Natural restrained warm golden-hour — never garish neon orange/purple!
    fogColor.set('#c8d8e6').lerp(new THREE.Color('#d4b9a5'), t * 0.7).lerp(new THREE.Color('#394158'), Math.max(0, (t - 0.65) * 2.2));
    sunColor.set('#fff4e0').lerp(new THREE.Color('#ffd3a8'), Math.min(1, t * 1.1));
    hemiSky.set('#dceafa').lerp(new THREE.Color('#d2c0b8'), t * 0.6);
    sunIntensity = 2.6 * (1 - t * 0.58);
    envIntensity = 0.92 - t * 0.42;
    exposure = 0.95 - t * 0.14;
    bgIntensity = 0.95 - t * 0.55;
  }

  if (weather === 'cloudy') {
    fogColor.lerp(new THREE.Color('#b6c2cd'), 0.6);
    sunIntensity *= 0.55;
    fogDensity = 0.0018;
    envIntensity *= 0.85;
    bgIntensity *= 0.78;
  } else if (weather === 'rain') {
    fogColor.lerp(new THREE.Color('#7f8d9c'), 0.78);
    sunIntensity *= 0.38;
    fogDensity = 0.0034;
    envIntensity *= 0.65;
    bgIntensity *= 0.58;
    exposure *= 0.94;
  } else if (weather === 'storm') {
    fogColor.lerp(new THREE.Color('#475569'), 0.88);
    sunIntensity *= 0.28;
    fogDensity = 0.0044;
    envIntensity *= 0.48;
    bgIntensity *= 0.4;
    exposure *= 0.9;
  } else if (weather === 'fog') {
    fogColor.lerp(new THREE.Color('#cfd6dc'), 0.85);
    sunIntensity *= 0.45;
    fogDensity = 0.0078;
    envIntensity *= 0.7;
    bgIntensity *= 0.72;
  }

  return { fogColor, fogDensity, sunColor, sunIntensity, hemiSky, hemiGround, hemiIntensity, envIntensity, exposure, isNight, bgIntensity };
}

const RainField: React.FC<{ count: number; windSlant: number }> = ({ count, windSlant }) => {
  const geoRef = useRef<THREE.BufferGeometry>(null);
  const positions = useMemo(() => {
    const arr = new Float32Array(count * 6);
    for (let i = 0; i < count; i++) {
      const rx = (Math.random() - 0.5) * 90;
      const ry = Math.random() * 34;
      const rz = (Math.random() - 0.5) * 90;
      arr[i * 6] = rx;
      arr[i * 6 + 1] = ry;
      arr[i * 6 + 2] = rz;
      arr[i * 6 + 3] = rx - windSlant * 0.4;
      arr[i * 6 + 4] = ry - 1.45;
      arr[i * 6 + 5] = rz - 0.35;
    }
    return arr;
  }, [count, windSlant]);

  useFrame((_, dt) => {
    const geo = geoRef.current;
    if (!geo) return;
    const attr = geo.attributes.position as THREE.BufferAttribute;
    const arr = attr.array as Float32Array;
    const drop = Math.min(dt, 0.05) * (windSlant > 1 ? 54 : 42);
    for (let i = 0; i < count; i++) {
      const idx = i * 6;
      arr[idx + 1] -= drop;
      arr[idx + 4] -= drop;
      if (arr[idx + 1] < -2) {
        const ny = 28 + Math.random() * 12;
        arr[idx + 1] = ny;
        arr[idx + 4] = ny - 1.45;
      }
    }
    attr.needsUpdate = true;
  });

  return (
    <lineSegments frustumCulled={false}>
      <bufferGeometry ref={geoRef}>
        <bufferAttribute attach="attributes-position" count={positions.length / 3} array={positions} itemSize={3} />
      </bufferGeometry>
      <lineBasicMaterial color="#d8e2ec" transparent opacity={windSlant > 1 ? 0.52 : 0.38} />
    </lineSegments>
  );
};

export const Atmosphere: React.FC<{ graphics: GraphicsConfig }> = ({ graphics }) => {
  const { gl, scene } = useThree();
  const weather = useGameStore((s) => s.weather);
  const timeOfDay = useGameStore((s) => s.timeOfDay);
  const autoTimeCycle = useGameStore((s) => s.autoTimeCycle);
  const setTimeOfDay = useGameStore((s) => s.setTimeOfDay);
  const paused = useGameStore((s) => s.paused);
  const cameraMode = useGameStore((s) => s.cameraMode);
  const photoExposure = useGameStore((s) => s.photoExposure);

  const rainFollowRef = useRef<THREE.Group>(null);
  const accumRef = useRef(0);
  const lightningFlashRef = useRef(0);
  const lightningTimerRef = useRef(5.5);
  const lightningLightRef = useRef<THREE.AmbientLight>(null);

  const lightState = useMemo(() => getCalibratedLighting(timeOfDay, weather), [timeOfDay, weather]);

  // Load real Poly Haven CC0 Daylight HDRI for both environment reflections AND realistic sky dome!
  useEffect(() => {
    let active = true;
    loadDaylightHDRI(gl)
      .then(({ skyTex, envMap }) => {
        if (!active) return;
        scene.environment = graphics.reflections ? envMap : null;
        if ('environmentIntensity' in scene) {
          (scene as unknown as { environmentIntensity: number }).environmentIntensity = lightState.envIntensity;
        }
        scene.background = skyTex;
        if ('backgroundIntensity' in scene) {
          (scene as unknown as { backgroundIntensity: number }).backgroundIntensity = lightState.bgIntensity;
        }
        if ('backgroundBlurriness' in scene) {
          (scene as unknown as { backgroundBlurriness: number }).backgroundBlurriness = weather === 'fog' ? 0.45 : 0.04;
        }
      })
      .catch(() => {
        scene.background = lightState.fogColor;
      });
    return () => {
      active = false;
    };
  }, [gl, scene, graphics.reflections, lightState.envIntensity, lightState.bgIntensity, lightState.fogColor, weather]);

  useEffect(() => {
    gl.toneMapping = THREE.ACESFilmicToneMapping;
    gl.toneMappingExposure = cameraMode === 'photo' ? photoExposure : lightState.exposure;
  }, [gl, lightState.exposure, cameraMode, photoExposure]);

  // Natural solar elevation synchronized with daylight sky
  const sunAngle = ((timeOfDay - 6) / 12) * Math.PI;
  const sunDir = useMemo(() => {
    return new THREE.Vector3(
      Math.cos(sunAngle) * 180,
      Math.max(24, Math.sin(sunAngle) * 175),
      -130
    );
  }, [sunAngle]);

  useFrame((_, dt) => {
    const safeDt = Math.min(dt, 0.05);
    if (rainFollowRef.current) {
      rainFollowRef.current.position.set(telemetry.x, telemetry.y, telemetry.z);
    }

    if (weather === 'storm' && !paused) {
      lightningTimerRef.current -= safeDt;
      if (lightningTimerRef.current <= 0) {
        lightningFlashRef.current = 1.6;
        lightningTimerRef.current = 4.5 + Math.random() * 6.5;
      }
    }
    if (lightningFlashRef.current > 0) {
      lightningFlashRef.current = Math.max(0, lightningFlashRef.current - safeDt * 4.5);
    }
    if (lightningLightRef.current) {
      lightningLightRef.current.intensity = lightningFlashRef.current;
    }

    if (autoTimeCycle && !paused) {
      accumRef.current += safeDt;
      if (accumRef.current > 0.25) {
        setTimeOfDay(timeOfDay + accumRef.current * 0.065);
        accumRef.current = 0;
      }
    }
  });

  const isRaining = weather === 'rain' || weather === 'storm';

  return (
    <group>
      <fogExp2 attach="fog" args={[lightState.fogColor.getStyle(), lightState.fogDensity]} />

      {/* Calibrated PBR lighting (relying primarily on HDRI + natural sun, NOT excessive ambient wash!) */}
      <hemisphereLight args={[lightState.hemiSky, lightState.hemiGround, lightState.hemiIntensity]} />
      <ambientLight ref={lightningLightRef} intensity={0} color="#e0f2fe" />
      <directionalLight
        position={[sunDir.x, sunDir.y, sunDir.z]}
        intensity={lightState.sunIntensity}
        color={lightState.sunColor}
        castShadow={graphics.shadows}
        shadow-mapSize={[graphics.shadowMapSize, graphics.shadowMapSize]}
        shadow-camera-left={-110}
        shadow-camera-right={110}
        shadow-camera-top={110}
        shadow-camera-bottom={-110}
        shadow-camera-near={20}
        shadow-camera-far={440}
        shadow-bias={-0.0004}
        shadow-normalBias={0.04}
      />

      {isRaining && (
        <group ref={rainFollowRef}>
          <RainField count={graphics.rainCount} windSlant={weather === 'storm' ? 2.1 : 0.45} />
        </group>
      )}
    </group>
  );
};
