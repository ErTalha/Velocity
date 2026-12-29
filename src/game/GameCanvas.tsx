import React, { Component, ErrorInfo, ReactNode, useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { resolveGraphicsConfig } from './config/graphics';
import { useSaveStore } from '../store/useSaveStore';
import { useGameStore } from '../store/useGameStore';
import { Atmosphere } from './effects/Atmosphere';
import { ParticlesAndSkids } from './effects/Particles';
import { WorldScene } from './world/WorldScene';
import { PlayerVehicle } from './vehicles/PlayerVehicle';
import { TrafficAndAI } from './vehicles/TrafficAndAI';
import { CameraRig } from './camera/CameraRig';
import { VehicleMesh } from './vehicles/VehicleMesh';
import { getVehicleSpec } from './config/vehicles';
import { getProceduralTextures } from './world/proceduralTextures';
import { getEnvironmentMap } from './world/proceduralEnv';
import { rapierWorld } from './physics/RapierWorld';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

class CanvasErrorBoundary extends Component<{ children: ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, message: error.message || 'WebGL rendering failed' };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('3D Canvas error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="w-full h-full flex flex-col items-center justify-center bg-[#070b14] text-center p-6">
          <h2 className="text-xl font-bold text-vel-accent mb-2">3D Graphics Unavailable</h2>
          <p className="text-slate-300 text-sm max-w-md mb-4">
            {this.state.message}. Try lowering the Graphics Preset to Low or enabling hardware acceleration in your browser.
          </p>
          <button
            className="accent-btn px-5 py-2.5 rounded-xl text-sm font-semibold"
            onClick={() => window.location.reload()}
          >
            Reload Game
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

// Genuine FPS-measuring auto quality controller
const AutoQualityMonitor: React.FC = () => {
  const preset = useSaveStore((s) => s.settings.graphicsPreset);
  const autoTier = useGameStore((s) => s.autoQualityTier);
  const setAutoTier = useGameStore((s) => s.setAutoQualityTier);
  const frameTimes = useRef<number[]>([]);
  const timerRef = useRef(0);

  useFrame((_, rawDt) => {
    if (preset !== 'auto') return;
    frameTimes.current.push(rawDt);
    timerRef.current += rawDt;
    if (timerRef.current >= 3.5 && frameTimes.current.length > 20) {
      const avg = frameTimes.current.reduce((a, b) => a + b, 0) / frameTimes.current.length;
      const fps = 1 / Math.max(0.001, avg);
      if (fps < 26 && autoTier !== 'low') setAutoTier('low');
      else if (fps < 42 && autoTier === 'high') setAutoTier('medium');
      else if (fps > 55 && autoTier === 'low') setAutoTier('medium');
      frameTimes.current = [];
      timerRef.current = 0;
    }
  });
  return null;
};

const ShowroomStage: React.FC<{ isGarage: boolean; clearcoat: boolean; reflections: boolean }> = ({
  isGarage,
  clearcoat,
  reflections
}) => {
  const { gl, scene } = useThree();
  const selectedId = useSaveStore((s) => s.selectedVehicle);
  const custom = useSaveStore((s) => s.customizations[s.selectedVehicle]);
  const spec = useMemo(() => getVehicleSpec(selectedId), [selectedId]);
  const textures = useMemo(() => getProceduralTextures(), []);
  const turntableRef = useRef<THREE.Group>(null);

  useEffect(() => {
    gl.toneMapping = THREE.ACESFilmicToneMapping;
    gl.toneMappingExposure = 1.12;
    scene.environment = reflections ? getEnvironmentMap(gl, 'studio') : null;
  }, [gl, scene, reflections]);

  useFrame((_, dt) => {
    if (!isGarage && turntableRef.current) {
      turntableRef.current.rotation.y += dt * 0.22;
    }
  });

  return (
    <group>
      <color attach="background" args={[isGarage ? '#0d1526' : '#0f1b30']} />
      <fog attach="fog" args={[isGarage ? '#0d1526' : '#0f1b30', 18, 52]} />

      {/* Seamless 360° Studio Cyclorama Dome */}
      <mesh>
        <sphereGeometry args={[42, 32, 20]} />
        <shaderMaterial
          side={THREE.BackSide}
          depthWrite={false}
          vertexShader={`
            varying vec3 vPos;
            void main() {
              vPos = position;
              gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }
          `}
          fragmentShader={`
            varying vec3 vPos;
            void main() {
              float h = clamp((normalize(vPos).y + 0.15) * 0.9, 0.0, 1.0);
              vec3 low = vec3(0.08, 0.14, 0.26);
              vec3 mid = vec3(0.04, 0.07, 0.14);
              vec3 high = vec3(0.02, 0.04, 0.09);
              vec3 col = mix(low, mid, smoothstep(0.0, 0.35, h));
              col = mix(col, high, smoothstep(0.35, 1.0, h));
              gl_FragColor = vec4(col, 1.0);
            }
          `}
        />
      </mesh>

      {/* Studio lighting rig */}
      <ambientLight intensity={0.78} color="#dbeafe" />
      <hemisphereLight args={['#e0f2fe', '#1e293b', 1.25]} />
      <directionalLight position={[10, 14, 12]} intensity={2.4} color="#fff7ed" />
      <directionalLight position={[-12, 8, -10]} intensity={1.65} color="#38bdf8" />
      <pointLight position={[0, 5.2, 4]} intensity={26} distance={24} color="#ffedd5" />
      <pointLight position={[0, 3.5, -5]} intensity={18} distance={22} color="#38bdf8" />

      {/* Overhead light ring */}
      <mesh position={[0, 6.2, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[4.6, 0.11, 12, 48]} />
        <meshBasicMaterial color="#e0f2fe" />
      </mesh>

      {/* Studio floor */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]}>
        <circleGeometry args={[38, 48]} />
        <meshStandardMaterial color="#111a2e" roughness={0.3} metalness={0.52} envMapIntensity={1.2} />
      </mesh>

      <group ref={turntableRef}>
        <mesh position={[0, 0.04, 0]}>
          <cylinderGeometry args={[3.9, 4.2, 0.1, 48]} />
          <meshStandardMaterial map={textures.garageFloor} roughness={0.28} metalness={0.5} />
        </mesh>
        <mesh position={[0, 0.095, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[3.85, 3.96, 64]} />
          <meshBasicMaterial color="#ff5a1f" />
        </mesh>

        {/* Grounded contact shadow ellipse directly beneath hero vehicle */}
        <mesh position={[0, 0.098, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={[1.15, 2.35, 1]}>
          <circleGeometry args={[1.18, 28]} />
          <meshBasicMaterial color="#020617" transparent opacity={0.62} depthWrite={false} />
        </mesh>

        <group position={[0, 0.09, 0]}>
          <VehicleMesh
            spec={spec}
            custom={custom}
            headlightsOn={true}
            braking={false}
            nitroActive={false}
            steerAngle={isGarage ? 0.22 : -0.24}
            clearcoat={clearcoat}
          />
        </group>
      </group>
    </group>
  );
};

export const GameCanvas: React.FC = () => {
  const screen = useGameStore((s) => s.screen);
  const autoTier = useGameStore((s) => s.autoQualityTier);
  const preset = useSaveStore((s) => s.settings.graphicsPreset);
  const overrides = useSaveStore((s) => s.settings.graphicsOverrides);
  const setWebglError = useGameStore((s) => s.setWebglError);

  const graphics = useMemo(() => {
    const base = resolveGraphicsConfig(preset, overrides, autoTier);
    if (preset === 'auto' && typeof document !== 'undefined') {
      try {
        const c = document.createElement('canvas');
        const gl = c.getContext('webgl2') || c.getContext('webgl');
        const dbg = gl?.getExtension('WEBGL_debug_renderer_info');
        const renderer = dbg ? String(gl?.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '') : '';
        if (/swiftshader|llvmpipe|software/i.test(renderer)) {
          return { ...base, dpr: 1.0, shadows: false, antialias: false, trafficCount: 6, waterQuality: 'simple' as const };
        }
      } catch {
        // ignore detection errors
      }
    }
    return base;
  }, [preset, overrides, autoTier]);

  useEffect(() => {
    void rapierWorld.init();
  }, []);

  const isShowroom = screen === 'menu' || screen === 'garage';

  return (
    <CanvasErrorBoundary>
      <div className="fixed inset-0 w-full h-full touch-game">
        <Canvas
          shadows={graphics.shadows}
          dpr={graphics.dpr}
          camera={{ position: [0, 3, 9], fov: 50, near: 0.2, far: graphics.drawDistance + 420 }}
          gl={{
            antialias: graphics.antialias,
            powerPreference: 'high-performance',
            preserveDrawingBuffer: true
          }}
          onCreated={({ gl }) => {
            gl.domElement.addEventListener('webglcontextlost', (e) => {
              e.preventDefault();
              setWebglError('WebGL context was lost. Please tap Reload.');
            });
          }}
        >
          <AutoQualityMonitor />
          <CameraRig />
          {isShowroom ? (
            <ShowroomStage isGarage={screen === 'garage'} clearcoat={graphics.clearcoat} reflections={graphics.reflections} />
          ) : (
            <>
              <Atmosphere graphics={graphics} />
              <WorldScene graphics={graphics} />
              <PlayerVehicle />
              <TrafficAndAI trafficCount={graphics.trafficCount} />
              <ParticlesAndSkids />
            </>
          )}
        </Canvas>
        {/* Subtle cinematic radial vignette (never harsh or blinding) */}
        {graphics.vignette && (
          <div
            className="pointer-events-none fixed inset-0"
            style={{
              background: 'radial-gradient(ellipse at center, transparent 62%, rgba(2,6,23,0.38) 100%)'
            }}
          />
        )}
      </div>
    </CanvasErrorBoundary>
  );
};
