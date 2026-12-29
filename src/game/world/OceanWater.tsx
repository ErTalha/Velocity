import React, { useMemo } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { WATER_LEVEL } from './worldData';
import { WaterQualityId } from '../config/graphics';

interface OceanWaterProps {
  quality: WaterQualityId;
  timeOfDay: number;
  weather: string;
}

export const OceanWater: React.FC<OceanWaterProps> = ({ quality, timeOfDay, weather }) => {
  const isNight = timeOfDay < 5.5 || timeOfDay > 20.1;
  const isSunset = timeOfDay >= 16.0 && timeOfDay <= 20.1;
  const isSunrise = timeOfDay >= 5.5 && timeOfDay < 8.4;
  const isStorm = weather === 'storm';
  const isRain = weather === 'rain' || isStorm;

  const sunAngle = ((timeOfDay - 6) / 12) * Math.PI;
  const sunDir = useMemo(
    () => new THREE.Vector3(Math.cos(sunAngle) * 260, Math.max(18, Math.sin(sunAngle) * 230), -190).normalize(),
    [sunAngle]
  );

  const deepColor = useMemo(() => {
    if (isNight) return new THREE.Color('#051428');
    if (isStorm) return new THREE.Color('#0c2233');
    if (isSunset) return new THREE.Color('#0f3858');
    return new THREE.Color('#03558c');
  }, [isNight, isStorm, isSunset]);

  const shallowColor = useMemo(() => {
    if (isNight) return new THREE.Color('#0e3052');
    if (isStorm) return new THREE.Color('#1d4b5c');
    return new THREE.Color('#14b8a6');
  }, [isNight, isStorm]);

  const skyTint = useMemo(() => {
    if (isNight) return new THREE.Color('#1e3a8a');
    if (isSunset) return new THREE.Color('#fb923c');
    if (isSunrise) return new THREE.Color('#fde68a');
    if (isStorm) return new THREE.Color('#475569');
    return new THREE.Color('#7dd3fc');
  }, [isNight, isSunset, isSunrise, isStorm]);

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uDeep: { value: deepColor.clone() },
      uShallow: { value: shallowColor.clone() },
      uSky: { value: skyTint.clone() },
      uSunDir: { value: sunDir.clone() },
      uRainAmt: { value: isRain ? 1.0 : 0.0 },
      uWaveAmp: { value: isStorm ? 1.8 : 1.0 }
    }),
    []
  );

  useFrame((state, dt) => {
    const s = Math.min(1, dt * 3.0);
    uniforms.uTime.value = state.clock.elapsedTime;
    uniforms.uDeep.value.lerp(deepColor, s);
    uniforms.uShallow.value.lerp(shallowColor, s);
    uniforms.uSky.value.lerp(skyTint, s);
    uniforms.uSunDir.value.copy(sunDir);
    uniforms.uRainAmt.value += ((isRain ? (isStorm ? 1.2 : 0.8) : 0.0) - uniforms.uRainAmt.value) * s;
    uniforms.uWaveAmp.value += ((isStorm ? 1.85 : isRain ? 1.25 : 0.85) - uniforms.uWaveAmp.value) * s;
  });

  if (quality === 'simple') {
    return (
      <mesh position={[0, WATER_LEVEL, 260]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[1280, 440, 1, 1]} />
        <meshStandardMaterial color={deepColor} roughness={0.22} metalness={0.55} />
      </mesh>
    );
  }

  return (
    <mesh position={[0, WATER_LEVEL, 260]} rotation={[-Math.PI / 2, 0, 0]}>
      <planeGeometry args={[1280, 440, quality === 'high' ? 48 : 24, quality === 'high' ? 32 : 16]} />
      <shaderMaterial
        uniforms={uniforms}
        transparent
        vertexShader={`
          uniform float uTime;
          uniform float uWaveAmp;
          varying vec3 vWorldPos;
          void main() {
            vec4 wp = modelMatrix * vec4(position, 1.0);
            float w = sin(wp.x * 0.055 + uTime * 1.4) * 0.16 +
                      cos(wp.z * 0.07 - uTime * 1.1) * 0.12;
            wp.y += w * uWaveAmp;
            vWorldPos = wp.xyz;
            gl_Position = projectionMatrix * viewMatrix * wp;
          }
        `}
        fragmentShader={`
          uniform float uTime;
          uniform vec3 uDeep;
          uniform vec3 uShallow;
          uniform vec3 uSky;
          uniform vec3 uSunDir;
          uniform float uRainAmt;
          varying vec3 vWorldPos;

          void main() {
            vec2 p = vWorldPos.xz;
            // Layered procedural ripple normal approximation
            float r1 = sin(p.x * 0.22 + uTime * 1.9 + sin(p.y * 0.15) * 2.0);
            float r2 = cos(p.y * 0.28 - uTime * 1.45 + cos(p.x * 0.18) * 1.8);
            float r3 = sin((p.x + p.y) * 0.42 + uTime * 2.4) * (0.4 + uRainAmt * 0.8);
            vec3 n = normalize(vec3((r1 + r3 * 0.5) * 0.14, 1.0, (r2 - r3 * 0.5) * 0.14));

            vec3 viewDir = normalize(cameraPosition - vWorldPos);
            float fresnel = pow(1.0 - max(dot(viewDir, n), 0.0), 3.2);

            // Shallow turquoise shoreline transition near z = 140..195 and around peninsula
            float penD = length((p - vec2(52.0, 222.0)) / vec2(96.0, 46.0));
            float shoreCoast = smoothstep(195.0, 142.0, p.y);
            float shorePen = smoothstep(1.38, 0.92, penD);
            float shallow = clamp(max(shoreCoast, shorePen), 0.0, 1.0);

            vec3 baseCol = mix(uDeep, uShallow, shallow * 0.78);
            vec3 col = mix(baseCol, uSky, clamp(fresnel * 0.82, 0.08, 0.75));

            // Animated shoreline foam ribbons
            float foamWave = sin(p.y * 0.55 - uTime * 2.2 + r1 * 1.4);
            float foamMask = smoothstep(0.65, 0.95, shallow) * smoothstep(0.25, 0.85, foamWave);
            col = mix(col, vec3(0.92, 0.97, 1.0), foamMask * 0.65);

            // Shimmering solar reflection path across waves
            vec3 refl = reflect(-normalize(uSunDir), n);
            float spec = pow(max(dot(viewDir, refl), 0.0), 42.0);
            float sheen = pow(max(dot(viewDir, refl), 0.0), 8.0) * 0.14;
            col += uSky * (spec * 1.65 + sheen);

            gl_FragColor = vec4(col, 0.93);
          }
        `}
      />
    </mesh>
  );
};
