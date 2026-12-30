import React, { Suspense, useMemo, useRef, useEffect } from 'react';
import * as THREE from 'three';
import { useGLTF } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import {
  AVENUE_SAMPLES,
  BLVD_SAMPLES,
  BUILDINGS,
  BuildingDef,
  COLLECTIBLES,
  DIRT_SAMPLES,
  MAIN_LOOP_SAMPLES,
  ROAD_Y_OFFSETS,
  RoadSample,
  WORLD_PROPS,
  getTerrainHeight
} from './worldData';
import { getBoulderModelUrl, getRealPBRSet } from './realAssets';
import { getProceduralTextures } from './proceduralTextures';
import { OceanWater } from './OceanWater';
import { useGameStore } from '../../store/useGameStore';
import { useSaveStore } from '../../store/useSaveStore';
import { telemetry } from '../../store/telemetry';
import { GraphicsConfig } from '../config/graphics';

const BOULDER_URL = getBoulderModelUrl();

function buildRoadRibbonGeometry(samples: RoadSample[], closed: boolean, yOffset = 0.04, uvScale = 0.08): THREE.BufferGeometry {
  const count = samples.length;
  const vertCount = closed ? (count + 1) * 2 : count * 2;
  const positions = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);
  const indices: number[] = [];

  let dist = 0;
  const steps = closed ? count + 1 : count;
  for (let i = 0; i < steps; i++) {
    const s = samples[i % count];
    if (i > 0) {
      const p = samples[(i - 1) % count];
      dist += Math.hypot(s.x - p.x, s.z - p.z);
    }
    const half = s.width * 0.5;
    const lx = s.x - s.nx * half;
    const lz = s.z - s.nz * half;
    const rx = s.x + s.nx * half;
    const rz = s.z + s.nz * half;
    const y = s.y + yOffset;

    const vi = i * 2;
    positions[vi * 3] = lx;
    positions[vi * 3 + 1] = y;
    positions[vi * 3 + 2] = lz;
    positions[(vi + 1) * 3] = rx;
    positions[(vi + 1) * 3 + 1] = y;
    positions[(vi + 1) * 3 + 2] = rz;

    uvs[vi * 2] = 0;
    uvs[vi * 2 + 1] = dist * uvScale;
    uvs[(vi + 1) * 2] = 1;
    uvs[(vi + 1) * 2 + 1] = dist * uvScale;

    if (i < steps - 1) {
      const a = vi;
      const b = vi + 1;
      const c = vi + 2;
      const d = vi + 3;
      indices.push(a, b, c, b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function makeHighwaySignTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 112;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#0f5c3a';
  ctx.fillRect(0, 0, 512, 112);
  ctx.strokeStyle = '#f1f5f9';
  ctx.lineWidth = 6;
  ctx.strokeRect(6, 6, 500, 100);
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('SOLIS BAY LOOP  →  HARBOR', 256, 42);
  ctx.font = 'bold 22px monospace';
  ctx.fillStyle = '#fde68a';
  ctx.fillText('START / FINISH  •  60 KM/H ZONE', 256, 80);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const TrafficSignalGantry: React.FC = () => {
  const redRef = useRef<THREE.MeshStandardMaterial>(null);
  const amberRef = useRef<THREE.MeshStandardMaterial>(null);
  const greenRef = useRef<THREE.MeshStandardMaterial>(null);

  useFrame((state) => {
    const cycle = state.clock.elapsedTime % 12;
    const isGreen = cycle < 6.5;
    const isAmber = cycle >= 6.5 && cycle < 8.2;
    const isRed = cycle >= 8.2;
    if (greenRef.current) greenRef.current.emissiveIntensity = isGreen ? 3.2 : 0.15;
    if (amberRef.current) amberRef.current.emissiveIntensity = isAmber ? 3.2 : 0.15;
    if (redRef.current) redRef.current.emissiveIntensity = isRed ? 3.2 : 0.15;
  });

  return (
    <group position={[9.2, 0.08, 20.5]}>
      <mesh position={[0, 3.6, 0]} castShadow>
        <cylinderGeometry args={[0.14, 0.18, 7.2, 8]} />
        <meshStandardMaterial color="#374151" metalness={0.75} roughness={0.42} />
      </mesh>
      <mesh position={[-3.2, 6.8, 0]}>
        <boxGeometry args={[6.4, 0.18, 0.18]} />
        <meshStandardMaterial color="#374151" metalness={0.75} roughness={0.4} />
      </mesh>
      <mesh position={[-4.8, 6.45, 0]}>
        <boxGeometry args={[0.62, 1.45, 0.45]} />
        <meshStandardMaterial color="#1f2937" roughness={0.55} />
      </mesh>
      <mesh position={[-4.8, 6.9, -0.24]}>
        <circleGeometry args={[0.16, 14]} />
        <meshStandardMaterial ref={redRef} color="#ef4444" emissive="#ef4444" emissiveIntensity={0.2} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[-4.8, 6.45, -0.24]}>
        <circleGeometry args={[0.16, 14]} />
        <meshStandardMaterial ref={amberRef} color="#f59e0b" emissive="#f59e0b" emissiveIntensity={0.2} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[-4.8, 6.0, -0.24]}>
        <circleGeometry args={[0.16, 14]} />
        <meshStandardMaterial ref={greenRef} color="#22c55e" emissive="#22c55e" emissiveIntensity={3.0} side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
};

// Transparent realistic faded lane-marking overlay rendered cleanly above real Poly Haven asphalt!
function makeLaneMarkingTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 512, 512);

  // Subtle solid faded white shoulder lines
  ctx.fillStyle = 'rgba(226,230,235,0.78)';
  ctx.fillRect(30, 0, 7, 512);
  ctx.fillRect(475, 0, 7, 512);

  // Realistic muted dashed yellow center line
  ctx.fillStyle = 'rgba(208,168,62,0.82)';
  for (let y = 0; y < 512; y += 128) {
    ctx.fillRect(251, y + 18, 9, 64);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildTerrainGeometry(): THREE.BufferGeometry {
  const segs = 80;
  const size = 760;
  const geo = new THREE.PlaneGeometry(size, size, segs, segs);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const c = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const h = getTerrainHeight(x, z);
    pos.setY(i, h);

    // Subtle natural biome multiplier over real aerial_grass_rock PBR albedo (never garish!)
    const moist = Math.sin(x * 0.017) * Math.cos(z * 0.015) * 0.5 + 0.5;
    if (z > 122 && h < 1.35) {
      c.set('#dfd1b2'); // natural coastal beach sand tint
    } else if (x > 165 && z > -145 && z < 130) {
      c.set(h > 10 ? '#b79779' : '#cfb694'); // arid sandstone / dry grass
    } else if (h > 22) {
      c.set('#969996'); // alpine rock slate
    } else if (h > 12) {
      c.set('#899482'); // foothill scrub rock
    } else if (Math.abs(x) < 92 && Math.abs(z - 16) < 86) {
      c.set('#949ba3'); // urban concrete/paved district tint
    } else {
      c.set(moist > 0.55 ? '#96a887' : '#adb492');
    }
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

// Realistic alpha-cutout leafy branch card texture (zero cartoon spheres!)
let cachedFoliageTex: THREE.CanvasTexture | null = null;
function getFoliageCardTexture(): THREE.CanvasTexture {
  if (cachedFoliageTex) return cachedFoliageTex;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 256);

  // Subtle central twig branch
  ctx.strokeStyle = '#3f3022';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(128, 248);
  ctx.lineTo(128, 60);
  ctx.stroke();

  // Layered organic leaf clusters with shaded depth
  for (let i = 0; i < 165; i++) {
    const ang = (i * 2.39996) % (Math.PI * 2);
    const rad = Math.sqrt(i / 165) * 98;
    const lx = 128 + Math.cos(ang) * rad * 1.05;
    const ly = 124 + Math.sin(ang) * rad * 0.92;
    const shade = 48 + Math.floor(Math.random() * 62);
    const g = Math.floor(shade * 1.28);
    const b = Math.floor(shade * 0.62);
    ctx.fillStyle = `rgb(${shade},${g},${b})`;
    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(ang + Math.random() * 0.8);
    ctx.beginPath();
    ctx.ellipse(0, 0, 14 + Math.random() * 10, 6 + Math.random() * 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedFoliageTex = tex;
  return tex;
}

// Natural multi-branch trees using real bark-textured trunks & alpha-cutout crossed foliage cards
const RealisticTrees: React.FC<{ density: number; windStrength: number }> = ({ density, windStrength }) => {
  const trunkRef = useRef<THREE.InstancedMesh>(null);
  const cardARef = useRef<THREE.InstancedMesh>(null);
  const cardBRef = useRef<THREE.InstancedMesh>(null);
  const cardCRef = useRef<THREE.InstancedMesh>(null);
  const swayRef = useRef<THREE.Group>(null);

  const rockPBR = useMemo(() => getRealPBRSet('rock', 1, 2), []);
  const foliageTex = useMemo(() => getFoliageCardTexture(), []);

  const trees = useMemo(() => {
    const strideLimit = Math.max(0.45, Math.min(1, density));
    return WORLD_PROPS.trees.slice(0, Math.floor(WORLD_PROPS.trees.length * strideLimit));
  }, [density]);

  useEffect(() => {
    const dummy = new THREE.Object3D();
    const col = new THREE.Color();
    const shades = ['#d8e2cc', '#c7d4b8', '#e4ebd8', '#bcc8ae', '#cfdac2'];

    trees.forEach((t, i) => {
      const s = t.scale;
      const trunkH = t.kind === 'palm' ? 6.4 : 4.2 + (i % 3) * 1.1;

      dummy.position.set(t.x, t.y + trunkH * 0.48 * s, t.z);
      dummy.rotation.set(((i % 5) - 2) * 0.02, i * 1.3, ((i % 3) - 1) * 0.02);
      dummy.scale.set(s, s * (trunkH / 4.2), s);
      dummy.updateMatrix();
      trunkRef.current?.setMatrixAt(i, dummy.matrix);

      const crownY = t.y + trunkH * 0.88 * s + 1.8 * s;
      const cw = (t.kind === 'palm' ? 5.6 : 5.2) * s;
      const ch = (t.kind === 'palm' ? 4.4 : 5.8) * s;

      // 3 crossed intersecting alpha-cutout foliage cards per tree!
      dummy.position.set(t.x, crownY, t.z);
      dummy.rotation.set(0, i * 0.9, 0);
      dummy.scale.set(cw, ch, 1);
      dummy.updateMatrix();
      cardARef.current?.setMatrixAt(i, dummy.matrix);
      col.set(shades[i % shades.length]);
      cardARef.current?.setColorAt(i, col);

      dummy.rotation.set(0, i * 0.9 + Math.PI / 3, 0.08);
      dummy.scale.set(cw * 0.96, ch * 0.98, 1);
      dummy.updateMatrix();
      cardBRef.current?.setMatrixAt(i, dummy.matrix);
      cardBRef.current?.setColorAt(i, col);

      dummy.rotation.set(0, i * 0.9 + (Math.PI * 2) / 3, -0.08);
      dummy.scale.set(cw * 0.94, ch * 0.94, 1);
      dummy.updateMatrix();
      cardCRef.current?.setMatrixAt(i, dummy.matrix);
      cardCRef.current?.setColorAt(i, col);
    });

    if (trunkRef.current) trunkRef.current.instanceMatrix.needsUpdate = true;
    for (const ref of [cardARef, cardBRef, cardCRef]) {
      if (ref.current) {
        ref.current.instanceMatrix.needsUpdate = true;
        if (ref.current.instanceColor) ref.current.instanceColor.needsUpdate = true;
      }
    }
  }, [trees]);

  useFrame((state) => {
    if (!swayRef.current) return;
    swayRef.current.rotation.z = Math.sin(state.clock.elapsedTime * 1.1) * 0.0016 * windStrength;
  });

  return (
    <group>
      <instancedMesh ref={trunkRef} args={[undefined, undefined, trees.length]} castShadow receiveShadow>
        <cylinderGeometry args={[0.14, 0.3, 4.2, 7]} />
        <meshStandardMaterial map={rockPBR.map} normalMap={rockPBR.normalMap} color="#584635" roughness={0.96} />
      </instancedMesh>
      <group ref={swayRef}>
        {[cardARef, cardBRef, cardCRef].map((ref, idx) => (
          <instancedMesh key={idx} ref={ref} args={[undefined, undefined, trees.length]} castShadow>
            <planeGeometry args={[1, 1]} />
            <meshStandardMaterial
              map={foliageTex}
              alphaTest={0.42}
              side={THREE.DoubleSide}
              roughness={0.9}
              metalness={0.0}
            />
          </instancedMesh>
        ))}
      </group>
    </group>
  );
};

// Real photoscanned Poly Haven CC0 boulder_01 glTF clusters!
const PhotoscannedBoulders: React.FC = () => {
  const { scene } = useGLTF(BOULDER_URL);
  const placements = useMemo(() => WORLD_PROPS.rocks.slice(0, 26), []);
  const clones = useMemo(() => placements.map(() => scene.clone(true)), [scene, placements]);

  return (
    <group>
      {placements.map((r, i) => (
        <primitive
          key={i}
          object={clones[i]}
          position={[r.x, r.y - 0.35, r.z]}
          rotation={[0, r.rotY, 0]}
          scale={[r.scaleX * 0.65, r.scaleY * 0.65, r.scaleZ * 0.65]}
        />
      ))}
    </group>
  );
};

// Continuous galvanized steel highway guardrails & reflective roadside delineators
const HighwayGuardrails: React.FC = () => {
  const postRef = useRef<THREE.InstancedMesh>(null);
  const railRef = useRef<THREE.InstancedMesh>(null);

  const segs = useMemo(() => {
    const out: { x: number; y: number; z: number; yaw: number; len: number }[] = [];
    const crosses = [...AVENUE_SAMPLES, ...BLVD_SAMPLES, ...DIRT_SAMPLES];
    for (let i = 0; i < MAIN_LOOP_SAMPLES.length; i += 2) {
      const a = MAIN_LOOP_SAMPLES[i];
      const b = MAIN_LOOP_SAMPLES[(i + 2) % MAIN_LOOP_SAMPLES.length];
      const mx = (a.x + b.x) * 0.5 + a.nx * (a.width * 0.5 + 0.95);
      const mz = (a.z + b.z) * 0.5 + a.nz * (a.width * 0.5 + 0.95);
      // Leave clean open junctions where Avenue, Boulevard, or Dirt Trail connect!
      let nearJunction = false;
      for (let j = 0; j < crosses.length; j += 2) {
        if (Math.hypot(mx - crosses[j].x, mz - crosses[j].z) < 12.5) {
          nearJunction = true;
          break;
        }
      }
      if (nearJunction) continue;
      const len = Math.hypot(b.x - a.x, b.z - a.z) + 0.6;
      out.push({ x: mx, y: a.y, z: mz, yaw: Math.atan2(b.x - a.x, b.z - a.z), len });
    }
    return out;
  }, []);

  useEffect(() => {
    const dummy = new THREE.Object3D();
    segs.forEach((s, i) => {
      dummy.position.set(s.x, s.y + 0.42, s.z);
      dummy.rotation.set(0, s.yaw, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      postRef.current?.setMatrixAt(i, dummy.matrix);

      dummy.position.set(s.x, s.y + 0.68, s.z);
      dummy.scale.set(1, 1, s.len);
      dummy.updateMatrix();
      railRef.current?.setMatrixAt(i, dummy.matrix);
    });
    if (postRef.current) postRef.current.instanceMatrix.needsUpdate = true;
    if (railRef.current) railRef.current.instanceMatrix.needsUpdate = true;
  }, [segs]);

  return (
    <group>
      <instancedMesh ref={postRef} args={[undefined, undefined, segs.length]} castShadow>
        <boxGeometry args={[0.14, 0.85, 0.14]} />
        <meshStandardMaterial color="#64748b" metalness={0.75} roughness={0.48} />
      </instancedMesh>
      <instancedMesh ref={railRef} args={[undefined, undefined, segs.length]} castShadow>
        <boxGeometry args={[0.12, 0.3, 1]} />
        <meshStandardMaterial color="#94a3b8" metalness={0.82} roughness={0.35} />
      </instancedMesh>
    </group>
  );
};

// Architecturally detailed modular building using real Poly Haven concrete PBR maps,
// recessed reflective window bays, cornice floor slabs, ground-floor canopies, and rooftop HVAC!
const DetailedBuilding: React.FC<{ b: BuildingDef; isNight: boolean; concrete: ReturnType<typeof getRealPBRSet> }> = ({
  b,
  isNight,
  concrete
}) => {
  const floors = Math.max(2, Math.floor(b.h / 4.2));
  const cols = Math.max(2, Math.floor(b.w / 4.2));
  const wallTint =
    b.kind === 'tower' ? '#c5ccd4' : b.id === 't2' || b.id === 't6' ? '#b8b0a4' : '#d2cec6';

  return (
    <group position={[b.x, 0, b.z]} rotation={[0, b.yaw ?? 0, 0]}>
      {/* Raised concrete sidewalk & curb apron */}
      <mesh position={[0, 0.14, 0]} receiveShadow>
        <boxGeometry args={[b.w + 3.6, 0.28, b.d + 3.6]} />
        <meshStandardMaterial
          map={concrete.map}
          normalMap={concrete.normalMap}
          roughnessMap={concrete.roughnessMap}
          color="#a8adb3"
          roughness={0.92}
        />
      </mesh>

      {/* Main structural concrete facade core */}
      <mesh position={[0, b.h * 0.5, 0]} castShadow receiveShadow>
        <boxGeometry args={[b.w, b.h, b.d]} />
        <meshStandardMaterial
          map={concrete.map}
          normalMap={concrete.normalMap}
          roughnessMap={concrete.roughnessMap}
          color={wallTint}
          roughness={0.86}
          metalness={0.05}
        />
      </mesh>

      {/* Ground-floor storefront podium & entrance canopy */}
      <mesh position={[0, 2.0, 0]} castShadow>
        <boxGeometry args={[b.w + 0.45, 4.0, b.d + 0.45]} />
        <meshStandardMaterial color="#444a52" roughness={0.62} metalness={0.22} />
      </mesh>
      <mesh position={[0, 4.15, b.d * 0.5 + 0.9]} castShadow>
        <boxGeometry args={[b.w * 0.65, 0.22, 1.9]} />
        <meshStandardMaterial color="#2f3640" metalness={0.6} roughness={0.35} />
      </mesh>

      {/* Recessed reflective architectural window bays (front & back faces) */}
      {Array.from({ length: Math.min(floors - 1, 10) }).map((_, fi) => {
        const wy = 6.2 + fi * 4.2;
        if (wy > b.h - 2.2) return null;
        return (
          <group key={fi}>
            {/* Horizontal concrete cornice ledge */}
            <mesh position={[0, wy - 1.9, 0]}>
              <boxGeometry args={[b.w + 0.35, 0.28, b.d + 0.35]} />
              <meshStandardMaterial color="#9ea4ab" roughness={0.88} />
            </mesh>
            {/* Window strip (front/back) */}
            <mesh position={[0, wy, b.d * 0.5 + 0.04]}>
              <planeGeometry args={[b.w * 0.84, 2.15]} />
              <meshStandardMaterial
                color={isNight ? '#3d4f63' : '#35485c'}
                emissive={isNight ? '#e8c589' : '#000000'}
                emissiveIntensity={isNight ? (fi % 2 === 0 ? 0.45 : 0.18) : 0}
                metalness={0.85}
                roughness={0.14}
                envMapIntensity={1.45}
              />
            </mesh>
            <mesh position={[0, wy, -b.d * 0.5 - 0.04]} rotation={[0, Math.PI, 0]}>
              <planeGeometry args={[b.w * 0.84, 2.15]} />
              <meshStandardMaterial
                color={isNight ? '#3d4f63' : '#35485c'}
                emissive={isNight ? '#d9e6f2' : '#000000'}
                emissiveIntensity={isNight ? (fi % 3 === 0 ? 0.4 : 0.14) : 0}
                metalness={0.85}
                roughness={0.14}
                envMapIntensity={1.45}
              />
            </mesh>
          </group>
        );
      })}

      {/* Vertical window mullions (structural depth) */}
      {Array.from({ length: cols + 1 }).map((_, ci) => {
        const wx = -b.w * 0.42 + (ci / cols) * b.w * 0.84;
        return (
          <mesh key={ci} position={[wx, b.h * 0.5 + 1.5, b.d * 0.5 + 0.11]}>
            <boxGeometry args={[0.26, Math.max(1, b.h - 4.6), 0.18]} />
            <meshStandardMaterial color="#8f959c" roughness={0.8} />
          </mesh>
        );
      })}

      {/* Rooftop parapet & realistic HVAC mechanical equipment */}
      <mesh position={[0, b.h + 0.45, 0]} castShadow>
        <boxGeometry args={[b.w + 0.4, 0.9, b.d + 0.4]} />
        <meshStandardMaterial color="#7e858c" roughness={0.88} />
      </mesh>
      <mesh position={[-b.w * 0.2, b.h + 1.5, -b.d * 0.15]} castShadow>
        <boxGeometry args={[Math.min(5, b.w * 0.28), 1.4, Math.min(4, b.d * 0.28)]} />
        <meshStandardMaterial color="#687078" metalness={0.5} roughness={0.55} />
      </mesh>
      <mesh position={[b.w * 0.24, b.h + 1.25, b.d * 0.18]} castShadow>
        <boxGeometry args={[2.2, 1.0, 2.2]} />
        <meshStandardMaterial color="#58616a" metalness={0.55} roughness={0.5} />
      </mesh>
    </group>
  );
};

const StreetLamps: React.FC<{ lightsOn: boolean }> = ({ lightsOn }) => {
  const poleRef = useRef<THREE.InstancedMesh>(null);
  const armRef = useRef<THREE.InstancedMesh>(null);
  const bulbRef = useRef<THREE.InstancedMesh>(null);
  const lamps = WORLD_PROPS.lamps;

  useEffect(() => {
    const dummy = new THREE.Object3D();
    lamps.forEach((l, i) => {
      dummy.position.set(l.x, l.y + 4.4, l.z);
      dummy.rotation.set(0, l.yaw, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      poleRef.current?.setMatrixAt(i, dummy.matrix);

      dummy.position.set(l.x + Math.sin(l.yaw) * 0.75, l.y + 8.75, l.z + Math.cos(l.yaw) * 0.75);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      armRef.current?.setMatrixAt(i, dummy.matrix);

      dummy.position.set(l.x + Math.sin(l.yaw) * 1.35, l.y + 8.65, l.z + Math.cos(l.yaw) * 1.35);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      bulbRef.current?.setMatrixAt(i, dummy.matrix);
    });
    if (poleRef.current) poleRef.current.instanceMatrix.needsUpdate = true;
    if (armRef.current) armRef.current.instanceMatrix.needsUpdate = true;
    if (bulbRef.current) bulbRef.current.instanceMatrix.needsUpdate = true;
  }, [lamps]);

  return (
    <group>
      <instancedMesh ref={poleRef} args={[undefined, undefined, lamps.length]} castShadow>
        <cylinderGeometry args={[0.09, 0.14, 8.8, 8]} />
        <meshStandardMaterial color="#4b5563" metalness={0.75} roughness={0.42} />
      </instancedMesh>
      <instancedMesh ref={armRef} args={[undefined, undefined, lamps.length]}>
        <boxGeometry args={[0.1, 0.1, 1.5]} />
        <meshStandardMaterial color="#4b5563" metalness={0.75} roughness={0.4} />
      </instancedMesh>
      <instancedMesh ref={bulbRef} args={[undefined, undefined, lamps.length]}>
        <boxGeometry args={[0.45, 0.14, 0.65]} />
        <meshStandardMaterial
          color={lightsOn ? '#fef3c7' : '#cbd5e1'}
          emissive={lightsOn ? '#fde68a' : '#000000'}
          emissiveIntensity={lightsOn ? 2.4 : 0}
        />
      </instancedMesh>
    </group>
  );
};

const CollectibleBeacons: React.FC = () => {
  const found = useSaveStore((s) => s.collectiblesFound);
  const markCollectible = useSaveStore((s) => s.markCollectible);
  const pushToast = useGameStore((s) => s.pushToast);
  const screen = useGameStore((s) => s.screen);
  const groupRef = useRef<THREE.Group>(null);

  const visibleCols = useMemo(
    () =>
      COLLECTIBLES.filter((c) => !found.includes(c.id)).map((c) => ({
        ...c,
        baseY: getTerrainHeight(c.x, c.z) + 1.8
      })),
    [found]
  );

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    if (groupRef.current) {
      groupRef.current.children.forEach((child, idx) => {
        const col = visibleCols[idx];
        if (!col) return;
        child.rotation.y = t * 1.4 + idx;
        child.position.y = col.baseY + Math.sin(t * 2.2 + idx) * 0.28;
      });
    }
    if (screen !== 'playing') return;
    for (const col of visibleCols) {
      const d = Math.hypot(telemetry.x - col.x, telemetry.z - col.z);
      if (d < 6.5) {
        if (markCollectible(col.id)) {
          pushToast('Beacon Collected!', `${col.label}  •  +$1,500`, 'gold');
        }
      }
    }
  });

  return (
    <group ref={groupRef}>
      {visibleCols.map((c) => (
        <group key={c.id} position={[c.x, c.baseY, c.z]}>
          <mesh>
            <torusGeometry args={[1.35, 0.12, 12, 24]} />
            <meshStandardMaterial color="#e6a825" emissive="#d97706" emissiveIntensity={0.8} metalness={0.6} roughness={0.25} />
          </mesh>
        </group>
      ))}
    </group>
  );
};

export const WorldScene: React.FC<{ graphics: GraphicsConfig }> = ({ graphics }) => {
  const weather = useGameStore((s) => s.weather);
  const timeOfDay = useGameStore((s) => s.timeOfDay);
  const isNight = timeOfDay < 5.8 || timeOfDay > 19.6;
  const wetRoad = weather === 'rain' || weather === 'storm';
  const windStrength = weather === 'storm' ? 4.2 : weather === 'rain' ? 2.0 : 1.0;

  // Real Poly Haven CC0 1K PBR Texture Sets!
  const asphaltPBR = useMemo(() => getRealPBRSet('asphalt', 1, 1), []);
  const grassPBR = useMemo(() => getRealPBRSet('grass', 38, 38), []);
  const gravelPBR = useMemo(() => getRealPBRSet('gravel', 1, 1), []);
  const concretePBR = useMemo(() => getRealPBRSet('concrete', 3, 4), []);
  const laneMarkTex = useMemo(() => makeLaneMarkingTexture(), []);
  const highwaySignTex = useMemo(() => makeHighwaySignTexture(), []);
  const procTex = useMemo(() => getProceduralTextures(), []);

  const terrainGeo = useMemo(() => buildTerrainGeometry(), []);
  const mainLoopGeo = useMemo(() => buildRoadRibbonGeometry(MAIN_LOOP_SAMPLES, true, ROAD_Y_OFFSETS.main_loop, 0.085), []);
  const mainLoopMarkGeo = useMemo(() => buildRoadRibbonGeometry(MAIN_LOOP_SAMPLES, true, ROAD_Y_OFFSETS.main_loop + 0.018, 0.065), []);
  const blvdGeo = useMemo(() => buildRoadRibbonGeometry(BLVD_SAMPLES, false, ROAD_Y_OFFSETS.blvd, 0.085), []);
  const aveGeo = useMemo(() => buildRoadRibbonGeometry(AVENUE_SAMPLES, false, ROAD_Y_OFFSETS.avenue, 0.085), []);
  const dirtGeo = useMemo(() => buildRoadRibbonGeometry(DIRT_SAMPLES, false, ROAD_Y_OFFSETS.dirt, 0.11), []);

  const roadRoughness = wetRoad ? 0.24 : 0.88;
  const roadMetalness = wetRoad ? 0.45 : 0.04;

  return (
    <group name="solis_world">
      {/* Real PBR Terrain (Poly Haven aerial_grass_rock + subtle biome shading) */}
      <mesh geometry={terrainGeo} receiveShadow>
        <meshStandardMaterial
          vertexColors
          map={grassPBR.map}
          normalMap={grassPBR.normalMap}
          roughnessMap={grassPBR.roughnessMap}
          roughness={wetRoad ? 0.62 : 0.94}
          metalness={0.0}
        />
      </mesh>

      {/* Dynamic GLSL Ocean Water */}
      <OceanWater quality={graphics.waterQuality} timeOfDay={timeOfDay} weather={weather} />

      {/* Real PBR Asphalt Roads (Poly Haven asphalt_04) + Subtle Faded Markings */}
      <mesh geometry={mainLoopGeo} receiveShadow>
        <meshStandardMaterial
          map={asphaltPBR.map}
          normalMap={asphaltPBR.normalMap}
          roughnessMap={asphaltPBR.roughnessMap}
          roughness={roadRoughness}
          metalness={roadMetalness}
          color="#b2b7be"
          side={THREE.DoubleSide}
        />
      </mesh>
      <mesh geometry={mainLoopMarkGeo}>
        <meshStandardMaterial map={laneMarkTex} transparent depthWrite={false} roughness={0.85} side={THREE.DoubleSide} />
      </mesh>
      <mesh geometry={blvdGeo} receiveShadow>
        <meshStandardMaterial
          map={asphaltPBR.map}
          normalMap={asphaltPBR.normalMap}
          roughnessMap={asphaltPBR.roughnessMap}
          roughness={roadRoughness}
          metalness={roadMetalness}
          color="#b2b7be"
          side={THREE.DoubleSide}
        />
      </mesh>
      <mesh geometry={aveGeo} receiveShadow>
        <meshStandardMaterial
          map={asphaltPBR.map}
          normalMap={asphaltPBR.normalMap}
          roughnessMap={asphaltPBR.roughnessMap}
          roughness={roadRoughness}
          metalness={roadMetalness}
          color="#b2b7be"
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Real PBR Off-road Gravel Trail (Poly Haven gravel_road) */}
      <mesh geometry={dirtGeo} receiveShadow>
        <meshStandardMaterial
          map={gravelPBR.map}
          normalMap={gravelPBR.normalMap}
          roughnessMap={gravelPBR.roughnessMap}
          roughness={0.96}
          metalness={0.0}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Drift Plaza & Proving Grounds */}
      <mesh position={[110, 0.08, 66]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[36, 48]} />
        <meshStandardMaterial map={asphaltPBR.map} normalMap={asphaltPBR.normalMap} roughnessMap={asphaltPBR.roughnessMap} roughness={roadRoughness} color="#9fa5ad" />
      </mesh>
      <mesh position={[-114, 0.08, 58]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[84, 68]} />
        <meshStandardMaterial map={asphaltPBR.map} normalMap={asphaltPBR.normalMap} roughnessMap={asphaltPBR.roughnessMap} roughness={roadRoughness} color="#9fa5ad" />
      </mesh>

      {/* Start / Finish Gantry (cleanly east of Avenue T-junction) */}
      <group position={[26, 0.22, 118]} rotation={[0, Math.PI / 2, 0]}>
        <mesh rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[15.5, 3.2]} />
          <meshStandardMaterial map={procTex.checker} roughness={0.78} side={THREE.DoubleSide} />
        </mesh>
        <mesh position={[-8.6, 4.2, 0]} castShadow>
          <boxGeometry args={[0.7, 8.4, 0.9]} />
          <meshStandardMaterial color="#3d444d" metalness={0.75} roughness={0.38} />
        </mesh>
        <mesh position={[8.6, 4.2, 0]} castShadow>
          <boxGeometry args={[0.7, 8.4, 0.9]} />
          <meshStandardMaterial color="#3d444d" metalness={0.75} roughness={0.38} />
        </mesh>
        <mesh position={[0, 7.6, 0]} castShadow>
          <boxGeometry args={[18.2, 1.3, 0.9]} />
          <meshStandardMaterial color="#1f2937" metalness={0.6} roughness={0.4} />
        </mesh>
        {/* Realistic Overhead Green Highway Directional Signboard */}
        <mesh position={[0, 7.6, -0.48]} rotation={[0, Math.PI, 0]}>
          <planeGeometry args={[10.4, 2.25]} />
          <meshStandardMaterial map={highwaySignTex} roughness={0.48} metalness={0.18} />
        </mesh>
        <mesh position={[0, 7.6, 0.48]}>
          <planeGeometry args={[10.4, 2.25]} />
          <meshStandardMaterial map={highwaySignTex} roughness={0.48} metalness={0.18} />
        </mesh>
      </group>

      {/* Working Downtown Traffic Signal Gantry */}
      <TrafficSignalGantry />

      {/* Concrete Arch Bridge over southern bay */}
      <group position={[0, 0, 168]}>
        {[-22, 0, 22].map((pz) => (
          <group key={pz}>
            <mesh position={[-6.2, -1.6, pz]}>
              <cylinderGeometry args={[0.85, 1.05, 7.6, 10]} />
              <meshStandardMaterial map={concretePBR.map} normalMap={concretePBR.normalMap} color="#b4bac0" roughness={0.9} />
            </mesh>
            <mesh position={[6.2, -1.6, pz]}>
              <cylinderGeometry args={[0.85, 1.05, 7.6, 10]} />
              <meshStandardMaterial map={concretePBR.map} normalMap={concretePBR.normalMap} color="#b4bac0" roughness={0.9} />
            </mesh>
          </group>
        ))}
        {[-7.8, 7.8].map((px) => (
          <mesh key={px} position={[px, 2.2, 0]} castShadow>
            <boxGeometry args={[0.42, 1.1, 76]} />
            <meshStandardMaterial map={concretePBR.map} color="#c5cbd1" roughness={0.86} />
          </mesh>
        ))}
        {[-7.8, 7.8].map((px) => (
          <mesh key={`arch_${px}`} position={[px, 2.4, 0]} rotation={[0, Math.PI / 2, 0]} castShadow>
            <torusGeometry args={[26, 0.5, 10, 38, Math.PI]} />
            <meshStandardMaterial color="#d0d6dc" metalness={0.35} roughness={0.6} />
          </mesh>
        ))}
      </group>

      {/* Architecturally Detailed Buildings & Fuel/Garage Structures */}
      {BUILDINGS.map((b) =>
        b.kind === 'petrol' ? (
          <group key={b.id} position={[b.x, 0, b.z]}>
            <mesh position={[0, 0.14, 0]} receiveShadow>
              <boxGeometry args={[b.w + 4, 0.28, b.d + 4]} />
              <meshStandardMaterial map={concretePBR.map} color="#b0b5ba" roughness={0.92} />
            </mesh>
            <mesh position={[0, b.h, 0]} castShadow>
              <boxGeometry args={[b.w, 0.9, b.d]} />
              <meshStandardMaterial color="#d6dadf" roughness={0.5} metalness={0.25} />
            </mesh>
            {[-b.w * 0.36, b.w * 0.36].map((px) => (
              <mesh key={px} position={[px, b.h * 0.5, 0]} castShadow>
                <boxGeometry args={[0.75, b.h, 0.75]} />
                <meshStandardMaterial color="#4b5563" metalness={0.65} roughness={0.38} />
              </mesh>
            ))}
          </group>
        ) : (
          <DetailedBuilding key={b.id} b={b} isNight={isNight} concrete={concretePBR} />
        )
      )}

      <RealisticTrees density={graphics.vegetationDensity} windStrength={windStrength} />
      <Suspense fallback={null}>
        <PhotoscannedBoulders />
      </Suspense>
      <HighwayGuardrails />
      <StreetLamps lightsOn={isNight || weather === 'fog' || wetRoad} />
      <CollectibleBeacons />
    </group>
  );
};

useGLTF.preload(BOULDER_URL);
