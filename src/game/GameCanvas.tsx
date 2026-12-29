import React, { Component, ErrorInfo, ReactNode, Suspense, useEffect, useMemo, useRef } from 'react';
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
import { RealCarModel } from './vehicles/RealCarModel';
import { getVehicleSpec } from './config/vehicles';
import { getRealPBRSet, loadDaylightHDRI } from './world/realAssets';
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

// Realistic HDRI-lit Outdoor Concrete Showcase Pad (no fake black neon box!)
const ShowroomStage: React.FC<{ isGarage: boolean; reflections: boolean }> = ({ isGarage, reflections }) => {
  const { gl, scene } = useThree();
  const selectedId = useSaveStore((s) => s.selectedVehicle);
  const custom = useSaveStore((s) => s.customizations[s.selectedVehicle]);
  const spec = useMemo(() => getVehicleSpec(selectedId), [selectedId]);
  const concretePBR = useMemo(() => getRealPBRSet('concrete', 14, 14), []);
  const turntableRef = useRef<THREE.Group>(null);

  useEffect(() => {
    let active = true;
    gl.toneMapping = THREE.ACESFilmicToneMapping;
    gl.toneMappingExposure = 0.96;

    loadDaylightHDRI(gl)
      .then(({ skyTex, envMap }) => {
        if (!active) return;
        scene.environment = reflections ? envMap : null;
        if ('environmentIntensity' in scene) {
          (scene as unknown as { environmentIntensity: number }).environmentIntensity = 1.05;
        }
        scene.background = skyTex;
        if ('backgroundBlurriness' in scene) {
          (scene as unknown as { backgroundBlurriness: number }).backgroundBlurriness = isGarage ? 0.14 : 0.08;
        }
      })
      .catch(() => {
        scene.background = new THREE.Color('#c5d4e2');
      });

    return () => {
      active = false;
    };
  }, [gl, scene, isGarage, reflections]);

  useFrame((_, dt) => {
    if (!isGarage && turntableRef.current) {
      turntableRef.current.rotation.y += dt * 0.18;
    }
  });

  return (
    <group>
      <fog attach="fog" args={['#c8d6e3', 28, 120]} />
      <hemisphereLight args={['#dceafa', '#6a7069', 0.65]} />
      <directionalLight position={[14, 18, 10]} intensity={2.6} color="#fff9ef" castShadow shadow-mapSize={[1024, 1024]} />

      {/* Realistic architectural concrete plaza floor with real Poly Haven PBR maps */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.005, 0]} receiveShadow>
        <circleGeometry args={[68, 64]} />
        <meshStandardMaterial
          map={concretePBR.map}
          normalMap={concretePBR.normalMap}
          roughnessMap={concretePBR.roughnessMap}
          roughness={0.9}
          metalness={0.04}
          color="#cbd5e1"
        />
      </mesh>

      <group ref={turntableRef}>
        <Suspense
          fallback={<VehicleMesh spec={spec} custom={custom} headlightsOn={false} steerAngle={0.22} />}
        >
          <RealCarModel
            spec={spec}
            custom={custom}
            headlightsOn={false}
            braking={false}
            nitroActive={false}
            steerAngle={0.0}
          />
        </Suspense>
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
        // ignore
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
          camera={{ position: [0, 2.2, 7.6], fov: 44, near: 0.2, far: graphics.drawDistance + 420 }}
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
            <ShowroomStage isGarage={screen === 'garage'} reflections={graphics.reflections} />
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
      </div>
    </CanvasErrorBoundary>
  );
};
