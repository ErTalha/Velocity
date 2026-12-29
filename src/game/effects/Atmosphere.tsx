import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { useGameStore } from '../../store/useGameStore';
import { telemetry } from '../../store/telemetry';
import { GraphicsConfig } from '../config/graphics';
import { getEnvironmentMap, pickEnvMood } from '../world/proceduralEnv';

interface SkyPalette {
  top: THREE.Color;
  horizon: THREE.Color;
  sunColor: THREE.Color;
  cloudTint: THREE.Color;
  sunIntensity: number;
  hemiSky: THREE.Color;
  hemiGround: THREE.Color;
  fogDensity: number;
  isNight: boolean;
  starAlpha: number;
  cloudCover: number;
  exposure: number;
}

function getSkyPalette(hour: number, weather: string): SkyPalette {
  const h = ((hour % 24) + 24) % 24;
  const isNight = h < 5.5 || h > 20.1;
  const isSunrise = h >= 5.5 && h < 8.4;
  const isSunset = h >= 16.0 && h <= 20.1;

  const top = new THREE.Color('#1d4ed8');
  const horizon = new THREE.Color('#bae6fd');
  const sunColor = new THREE.Color('#fffbeb');
  const cloudTint = new THREE.Color('#f8fafc');
  const hemiSky = new THREE.Color('#bae6fd');
  const hemiGround = new THREE.Color('#3f6212');
  let sunIntensity = 2.65;
  let fogDensity = 0.0012;
  let starAlpha = 0.0;
  let cloudCover = 0.42;
  let exposure = 1.06;

  if (isNight) {
    top.set('#030712');
    horizon.set('#14234a');
    sunColor.set('#93c5fd');
    cloudTint.set('#334155');
    sunIntensity = 0.72;
    hemiSky.set('#1e3a8a');
    hemiGround.set('#0f172a');
    fogDensity = 0.0018;
    starAlpha = 1.0;
    cloudCover = 0.3;
    exposure = 1.0;
  } else if (isSunrise) {
    const t = (h - 5.5) / 2.9;
    top.set('#1e3a8a').lerp(new THREE.Color('#2563eb'), t);
    horizon.set('#fb7185').lerp(new THREE.Color('#fde68a'), t);
    sunColor.set('#fdba74').lerp(new THREE.Color('#fef3c7'), t);
    cloudTint.set('#fecdd3').lerp(new THREE.Color('#fef3c7'), t);
    sunIntensity = 1.85 + t * 0.55;
    hemiSky.set('#fde68a');
    hemiGround.set('#365314');
    fogDensity = 0.0016;
    starAlpha = Math.max(0, 1 - t * 2.2);
    exposure = 1.05;
  } else if (isSunset) {
    const t = (h - 16.0) / 4.1;
    top.set('#2563eb').lerp(new THREE.Color('#312e81'), Math.min(1, t * 1.1));
    horizon.set('#f59e0b').lerp(new THREE.Color('#e11d48'), Math.min(1, t * 1.2)).lerp(new THREE.Color('#4c1d95'), Math.max(0, (t - 0.55) * 1.9));
    sunColor.set('#fb923c').lerp(new THREE.Color('#fb7185'), t * 0.5);
    cloudTint.set('#fed7aa').lerp(new THREE.Color('#f472b6'), t * 0.65);
    sunIntensity = 2.25 * (1 - t * 0.45);
    hemiSky.set('#fed7aa').lerp(new THREE.Color('#6366f1'), Math.max(0, t - 0.45));
    hemiGround.set('#451a03');
    fogDensity = 0.00155;
    starAlpha = Math.max(0, (t - 0.65) * 2.8);
    exposure = 1.08;
  }

  if (weather === 'cloudy') {
    top.lerp(new THREE.Color('#475569'), 0.55);
    horizon.lerp(new THREE.Color('#94a3b8'), 0.62);
    cloudTint.lerp(new THREE.Color('#cbd5e1'), 0.5);
    sunIntensity *= 0.68;
    fogDensity = 0.0022;
    cloudCover = 0.72;
    starAlpha *= 0.15;
  } else if (weather === 'rain') {
    top.lerp(new THREE.Color('#1e293b'), 0.74);
    horizon.lerp(new THREE.Color('#475569'), 0.78);
    cloudTint.set('#64748b');
    sunIntensity *= 0.48;
    fogDensity = 0.0036;
    cloudCover = 0.85;
    starAlpha = 0.0;
    exposure = 0.96;
  } else if (weather === 'storm') {
    top.lerp(new THREE.Color('#0f172a'), 0.85);
    horizon.lerp(new THREE.Color('#334155'), 0.84);
    cloudTint.set('#334155');
    sunIntensity *= 0.36;
    fogDensity = 0.0044;
    cloudCover = 0.94;
    starAlpha = 0.0;
    exposure = 0.92;
  } else if (weather === 'fog') {
    top.lerp(new THREE.Color('#94a3b8'), 0.68);
    horizon.lerp(new THREE.Color('#cbd5e1'), 0.86);
    cloudTint.set('#cbd5e1');
    sunIntensity *= 0.54;
    fogDensity = 0.0085;
    cloudCover = 0.65;
    starAlpha = 0.0;
  }

  return {
    top,
    horizon,
    sunColor,
    cloudTint,
    sunIntensity,
    hemiSky,
    hemiGround,
    fogDensity,
    isNight,
    starAlpha,
    cloudCover,
    exposure
  };
}

const RainField: React.FC<{ count: number; windSlant: number }> = ({ count, windSlant }) => {
  const geoRef = useRef<THREE.BufferGeometry>(null);
  const positions = useMemo(() => {
    const arr = new Float32Array(count * 6);
    for (let i = 0; i < count; i++) {
      const rx = (Math.random() - 0.5) * 95;
      const ry = Math.random() * 36;
      const rz = (Math.random() - 0.5) * 95;
      arr[i * 6] = rx;
      arr[i * 6 + 1] = ry;
      arr[i * 6 + 2] = rz;
      arr[i * 6 + 3] = rx - windSlant * 0.45;
      arr[i * 6 + 4] = ry - 1.55;
      arr[i * 6 + 5] = rz - 0.4;
    }
    return arr;
  }, [count, windSlant]);

  useFrame((_, dt) => {
    const geo = geoRef.current;
    if (!geo) return;
    const attr = geo.attributes.position as THREE.BufferAttribute;
    const arr = attr.array as Float32Array;
    const drop = Math.min(dt, 0.05) * (windSlant > 1 ? 56 : 44);
    for (let i = 0; i < count; i++) {
      const idx = i * 6;
      arr[idx + 1] -= drop;
      arr[idx + 4] -= drop;
      if (arr[idx + 1] < -2) {
        const ny = 30 + Math.random() * 12;
        arr[idx + 1] = ny;
        arr[idx + 4] = ny - 1.55;
      }
    }
    attr.needsUpdate = true;
  });

  return (
    <lineSegments frustumCulled={false}>
      <bufferGeometry ref={geoRef}>
        <bufferAttribute attach="attributes-position" count={positions.length / 3} array={positions} itemSize={3} />
      </bufferGeometry>
      <lineBasicMaterial color="#cbd5e1" transparent opacity={windSlant > 1 ? 0.55 : 0.42} />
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

  const palette = useMemo(() => getSkyPalette(timeOfDay, weather), [timeOfDay, weather]);

  useEffect(() => {
    if (!graphics.reflections) {
      scene.environment = null;
      return;
    }
    const mood = pickEnvMood(timeOfDay, weather, false);
    scene.environment = getEnvironmentMap(gl, mood);
  }, [gl, scene, timeOfDay, weather, graphics.reflections]);

  useEffect(() => {
    gl.toneMapping = THREE.ACESFilmicToneMapping;
    gl.toneMappingExposure = cameraMode === 'photo' ? photoExposure : palette.exposure;
  }, [gl, palette.exposure, cameraMode, photoExposure]);

  const sunAngle = ((timeOfDay - 6) / 12) * Math.PI;
  const sunDir = useMemo(() => {
    return new THREE.Vector3(Math.cos(sunAngle) * 260, Math.max(18, Math.sin(sunAngle) * 230), -190);
  }, [sunAngle]);
  const sunNorm = useMemo(() => sunDir.clone().normalize(), [sunDir]);

  const skyUniforms = useMemo(
    () => ({
      uTopColor: { value: palette.top.clone() },
      uHorizonColor: { value: palette.horizon.clone() },
      uSunColor: { value: palette.sunColor.clone() },
      uCloudTint: { value: palette.cloudTint.clone() },
      uSunDir: { value: sunNorm.clone() },
      uTime: { value: 0 },
      uStarAlpha: { value: palette.starAlpha },
      uCloudCover: { value: palette.cloudCover },
      uShowClouds: { value: graphics.showClouds ? 1.0 : 0.0 }
    }),
    []
  );

  useFrame((state, dt) => {
    const safeDt = Math.min(dt, 0.05);
    const lerpSpeed = Math.min(1, safeDt * 3.5);
    skyUniforms.uTopColor.value.lerp(palette.top, lerpSpeed);
    skyUniforms.uHorizonColor.value.lerp(palette.horizon, lerpSpeed);
    skyUniforms.uSunColor.value.lerp(palette.sunColor, lerpSpeed);
    skyUniforms.uCloudTint.value.lerp(palette.cloudTint, lerpSpeed);
    skyUniforms.uSunDir.value.copy(sunNorm);
    skyUniforms.uTime.value = state.clock.elapsedTime;
    skyUniforms.uStarAlpha.value += (palette.starAlpha - skyUniforms.uStarAlpha.value) * lerpSpeed;
    skyUniforms.uCloudCover.value += (palette.cloudCover - skyUniforms.uCloudCover.value) * lerpSpeed;
    skyUniforms.uShowClouds.value = graphics.showClouds ? 1.0 : 0.0;

    if (rainFollowRef.current) {
      rainFollowRef.current.position.set(telemetry.x, telemetry.y, telemetry.z);
    }

    if (weather === 'storm' && !paused) {
      lightningTimerRef.current -= safeDt;
      if (lightningTimerRef.current <= 0) {
        lightningFlashRef.current = 1.8;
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
      <color attach="background" args={[palette.horizon.getStyle()]} />
      <fogExp2 attach="fog" args={[palette.horizon.getStyle(), palette.fogDensity]} />

      <mesh renderOrder={-10}>
        <sphereGeometry args={[780, 32, 20]} />
        <shaderMaterial
          side={THREE.BackSide}
          depthWrite={false}
          uniforms={skyUniforms}
          vertexShader={`
            varying vec3 vWorldDir;
            void main() {
              vec4 wp = modelMatrix * vec4(position, 1.0);
              vWorldDir = normalize(wp.xyz);
              gl_Position = projectionMatrix * viewMatrix * wp;
            }
          `}
          fragmentShader={`
            uniform vec3 uTopColor;
            uniform vec3 uHorizonColor;
            uniform vec3 uSunColor;
            uniform vec3 uCloudTint;
            uniform vec3 uSunDir;
            uniform float uTime;
            uniform float uStarAlpha;
            uniform float uCloudCover;
            uniform float uShowClouds;
            varying vec3 vWorldDir;

            float hash(vec2 p) {
              return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
            }

            float noise(vec2 p) {
              vec2 i = floor(p);
              vec2 f = fract(p);
              vec2 u = f * f * (3.0 - 2.0 * f);
              return mix(
                mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
                mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
                u.y
              );
            }

            float fbm(vec2 p) {
              float v = 0.0;
              float a = 0.5;
              for (int i = 0; i < 4; i++) {
                v += a * noise(p);
                p *= 2.05;
                a *= 0.5;
              }
              return v;
            }

            void main() {
              vec3 d = normalize(vWorldDir);
              float elev = clamp(d.y, 0.0, 1.0);

              vec3 col = mix(uHorizonColor, uTopColor, pow(elev, 0.52));
              float haze = exp(-abs(d.y) * 5.2);
              col = mix(col, uHorizonColor * 1.08, haze * 0.48);

              float sunDot = max(dot(d, normalize(uSunDir)), 0.0);
              float halo = pow(sunDot, 12.0) * 0.34;
              float corona = pow(sunDot, 120.0) * 0.65;
              float disc = smoothstep(0.9965, 0.9985, sunDot);
              col += uSunColor * (halo + corona + disc * 1.4);

              if (uStarAlpha > 0.02 && d.y > 0.06) {
                vec2 starUv = floor(d.xz / (d.y + 0.25) * 180.0);
                float s = hash(starUv);
                if (s > 0.994) {
                  float twinkle = 0.6 + 0.4 * sin(uTime * 2.5 + s * 200.0);
                  col += vec3(0.9, 0.95, 1.0) * uStarAlpha * twinkle * smoothstep(0.06, 0.35, d.y) * 0.9;
                }
              }

              if (uShowClouds > 0.5 && d.y > 0.02) {
                vec2 cloudUv = d.xz / (d.y + 0.18) * 1.35 + vec2(uTime * 0.012, uTime * 0.005);
                float n = fbm(cloudUv);
                float cloudMask = smoothstep(1.0 - uCloudCover - 0.18, 1.0 - uCloudCover + 0.28, n);
                cloudMask *= smoothstep(0.02, 0.22, d.y);
                vec3 litCloud = mix(uCloudTint * 0.85, uSunColor * 1.15, pow(sunDot, 3.0) * 0.55);
                col = mix(col, litCloud, cloudMask * 0.72);
              }

              gl_FragColor = vec4(col, 1.0);
            }
          `}
        />
      </mesh>

      <ambientLight intensity={palette.isNight ? 0.52 : 0.72} color={palette.hemiSky} />
      <ambientLight ref={lightningLightRef} intensity={0} color="#e0f2fe" />
      <hemisphereLight args={[palette.hemiSky, palette.hemiGround, palette.isNight ? 0.78 : 1.3]} />
      <directionalLight
        position={[sunDir.x, sunDir.y, sunDir.z]}
        intensity={palette.sunIntensity}
        color={palette.sunColor}
        castShadow={graphics.shadows}
        shadow-mapSize={[graphics.shadowMapSize, graphics.shadowMapSize]}
        shadow-camera-left={-130}
        shadow-camera-right={130}
        shadow-camera-top={130}
        shadow-camera-bottom={-130}
        shadow-camera-near={20}
        shadow-camera-far={540}
        shadow-bias={-0.0005}
      />

      {isRaining && (
        <group ref={rainFollowRef}>
          <RainField count={graphics.rainCount} windSlant={weather === 'storm' ? 2.1 : 0.5} />
        </group>
      )}
    </group>
  );
};
