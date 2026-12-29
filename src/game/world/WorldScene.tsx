import React, { useMemo, useRef, useEffect } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import {
  AVENUE_SAMPLES,
  BLVD_SAMPLES,
  BUILDINGS,
  COLLECTIBLES,
  DIRT_SAMPLES,
  MAIN_LOOP_SAMPLES,
  RoadSample,
  WORLD_PROPS,
  getTerrainHeight
} from './worldData';
import { getProceduralTextures } from './proceduralTextures';
import { OceanWater } from './OceanWater';
import { useGameStore } from '../../store/useGameStore';
import { useSaveStore } from '../../store/useSaveStore';
import { telemetry } from '../../store/telemetry';
import { GraphicsConfig } from '../config/graphics';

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

function buildTerrainGeometry(): THREE.BufferGeometry {
  const segs = 76;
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

    // Rich biome + elevation + moisture color blending
    const moisture = Math.sin(x * 0.017) * Math.cos(z * 0.015) * 0.5 + 0.5;
    if (z > 120 && h < 1.35) {
      c.set(h < 0.05 ? '#b39562' : '#dcc08d'); // Wet shoreline sand -> warm beach
    } else if (x > 160 && z > -145 && z < 130) {
      c.set(h > 10 ? '#9c6644' : '#c9975f'); // Desert sandstone mesa -> golden dune
    } else if (h > 25) {
      c.set('#808d9e'); // Alpine granite ridge
    } else if (h > 16) {
      c.set('#556b52'); // Sub-alpine conifer slope
    } else if (Math.abs(x) < 92 && Math.abs(z - 16) < 86) {
      c.set('#455162'); // Urban concrete ground pad
    } else {
      c.set(moisture > 0.56 ? '#3f7342' : moisture > 0.3 ? '#4c8048' : '#618248');
    }
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

const TreesInstanced: React.FC<{ density: number; windStrength: number }> = ({ density, windStrength }) => {
  const pineTrunkRef = useRef<THREE.InstancedMesh>(null);
  const pineLowRef = useRef<THREE.InstancedMesh>(null);
  const pineTopRef = useRef<THREE.InstancedMesh>(null);
  const palmTrunkRef = useRef<THREE.InstancedMesh>(null);
  const palmCrownRef = useRef<THREE.InstancedMesh>(null);
  const swayGroupRef = useRef<THREE.Group>(null);

  const { pines, palms } = useMemo(() => {
    const strideLimit = Math.max(0.4, Math.min(1, density));
    const pinesAll = WORLD_PROPS.trees.filter((t) => t.kind === 'pine');
    const palmsAll = WORLD_PROPS.trees.filter((t) => t.kind === 'palm');
    return {
      pines: pinesAll.slice(0, Math.floor(pinesAll.length * strideLimit)),
      palms: palmsAll.slice(0, Math.floor(palmsAll.length * strideLimit))
    };
  }, [density]);

  useEffect(() => {
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();
    const pineShades = ['#1a4d32', '#22613e', '#2d6e43', '#1f5438'];

    pines.forEach((t, i) => {
      dummy.position.set(t.x, t.y + 1.5 * t.scale, t.z);
      dummy.rotation.set(0, i * 1.1, 0);
      dummy.scale.set(t.scale, t.scale, t.scale);
      dummy.updateMatrix();
      pineTrunkRef.current?.setMatrixAt(i, dummy.matrix);

      // Two-tier conifer silhouette for rich natural depth
      dummy.position.set(t.x, t.y + 4.4 * t.scale, t.z);
      dummy.scale.set(t.scale * 1.08, t.scale * 0.9, t.scale * 1.08);
      dummy.updateMatrix();
      pineLowRef.current?.setMatrixAt(i, dummy.matrix);
      color.set(pineShades[i % pineShades.length]);
      pineLowRef.current?.setColorAt(i, color);

      dummy.position.set(t.x, t.y + 6.9 * t.scale, t.z);
      dummy.scale.set(t.scale * 0.72, t.scale * 0.78, t.scale * 0.72);
      dummy.updateMatrix();
      pineTopRef.current?.setMatrixAt(i, dummy.matrix);
      color.offsetHSL(0.01, 0.02, 0.04);
      pineTopRef.current?.setColorAt(i, color);
    });
    if (pineTrunkRef.current) pineTrunkRef.current.instanceMatrix.needsUpdate = true;
    if (pineLowRef.current) {
      pineLowRef.current.instanceMatrix.needsUpdate = true;
      if (pineLowRef.current.instanceColor) pineLowRef.current.instanceColor.needsUpdate = true;
    }
    if (pineTopRef.current) {
      pineTopRef.current.instanceMatrix.needsUpdate = true;
      if (pineTopRef.current.instanceColor) pineTopRef.current.instanceColor.needsUpdate = true;
    }

    palms.forEach((t, i) => {
      dummy.position.set(t.x, t.y + 3.2 * t.scale, t.z);
      dummy.rotation.set(0.12, i * 1.3, 0.06);
      dummy.scale.set(t.scale, t.scale, t.scale);
      dummy.updateMatrix();
      palmTrunkRef.current?.setMatrixAt(i, dummy.matrix);

      dummy.position.set(t.x + 0.16 * t.scale, t.y + 6.5 * t.scale, t.z + 0.34 * t.scale);
      dummy.rotation.set(0.05, i * 1.7, 0);
      dummy.scale.set(t.scale * 1.45, t.scale * 0.42, t.scale * 1.45);
      dummy.updateMatrix();
      palmCrownRef.current?.setMatrixAt(i, dummy.matrix);
    });
    if (palmTrunkRef.current) palmTrunkRef.current.instanceMatrix.needsUpdate = true;
    if (palmCrownRef.current) palmCrownRef.current.instanceMatrix.needsUpdate = true;
  }, [pines, palms]);

  // Subtle global wind sway across foliage (cheap zero-allocation sway!)
  useFrame((state) => {
    if (!swayGroupRef.current) return;
    const t = state.clock.elapsedTime;
    swayGroupRef.current.rotation.z = Math.sin(t * 1.4) * 0.0022 * windStrength;
  });

  return (
    <group>
      <instancedMesh ref={pineTrunkRef} args={[undefined, undefined, pines.length]}>
        <cylinderGeometry args={[0.28, 0.48, 3.2, 5]} />
        <meshStandardMaterial color="#593c28" roughness={0.94} />
      </instancedMesh>
      <instancedMesh ref={palmTrunkRef} args={[undefined, undefined, palms.length]}>
        <cylinderGeometry args={[0.2, 0.38, 6.8, 5]} />
        <meshStandardMaterial color="#876548" roughness={0.92} />
      </instancedMesh>
      <group ref={swayGroupRef}>
        <instancedMesh ref={pineLowRef} args={[undefined, undefined, pines.length]}>
          <coneGeometry args={[2.8, 5.4, 6]} />
          <meshStandardMaterial color="#ffffff" roughness={0.86} />
        </instancedMesh>
        <instancedMesh ref={pineTopRef} args={[undefined, undefined, pines.length]}>
          <coneGeometry args={[2.1, 4.6, 6]} />
          <meshStandardMaterial color="#ffffff" roughness={0.84} />
        </instancedMesh>
        <instancedMesh ref={palmCrownRef} args={[undefined, undefined, palms.length]}>
          <dodecahedronGeometry args={[2.3, 0]} />
          <meshStandardMaterial color="#2f7d4c" roughness={0.82} />
        </instancedMesh>
      </group>
    </group>
  );
};

const RoadsideChevrons: React.FC = () => {
  const postRef = useRef<THREE.InstancedMesh>(null);
  const signRef = useRef<THREE.InstancedMesh>(null);

  const markers = useMemo(() => {
    const out: { x: number; y: number; z: number; yaw: number }[] = [];
    for (let i = 0; i < MAIN_LOOP_SAMPLES.length; i += 4) {
      const s = MAIN_LOOP_SAMPLES[i];
      out.push({
        x: s.x + s.nx * (s.width * 0.5 + 1.05),
        y: s.y,
        z: s.z + s.nz * (s.width * 0.5 + 1.05),
        yaw: Math.atan2(s.tx, s.tz)
      });
    }
    return out;
  }, []);

  useEffect(() => {
    const dummy = new THREE.Object3D();
    markers.forEach((m, i) => {
      dummy.position.set(m.x, m.y + 0.55, m.z);
      dummy.rotation.set(0, m.yaw, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      postRef.current?.setMatrixAt(i, dummy.matrix);

      dummy.position.set(m.x, m.y + 0.96, m.z);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      signRef.current?.setMatrixAt(i, dummy.matrix);
    });
    if (postRef.current) postRef.current.instanceMatrix.needsUpdate = true;
    if (signRef.current) signRef.current.instanceMatrix.needsUpdate = true;
  }, [markers]);

  return (
    <group>
      <instancedMesh ref={postRef} args={[undefined, undefined, markers.length]}>
        <boxGeometry args={[0.14, 1.1, 0.14]} />
        <meshStandardMaterial color="#e2e8f0" roughness={0.6} />
      </instancedMesh>
      <instancedMesh ref={signRef} args={[undefined, undefined, markers.length]}>
        <boxGeometry args={[0.36, 0.24, 0.08]} />
        <meshStandardMaterial color="#ff5a1f" emissive="#ff5a1f" emissiveIntensity={0.65} />
      </instancedMesh>
    </group>
  );
};

const SoaringBirds: React.FC = () => {
  const ref = useRef<THREE.Group>(null);
  const birds = useMemo(
    () =>
      Array.from({ length: 7 }, (_, i) => ({
        radius: 36 + i * 11,
        height: 28 + (i % 3) * 9,
        speed: 0.22 + (i % 4) * 0.05,
        phase: i * 1.1,
        cx: i < 4 ? 10 : -80,
        cz: i < 4 ? 175 : -40
      })),
    []
  );

  useFrame((state) => {
    if (!ref.current) return;
    const t = state.clock.elapsedTime;
    ref.current.children.forEach((b, i) => {
      const cfg = birds[i];
      const ang = t * cfg.speed + cfg.phase;
      b.position.set(cfg.cx + Math.cos(ang) * cfg.radius, cfg.height + Math.sin(t * 1.2 + i) * 1.4, cfg.cz + Math.sin(ang) * cfg.radius);
      b.rotation.y = -ang;
    });
  });

  return (
    <group ref={ref}>
      {birds.map((_, i) => (
        <mesh key={i}>
          <boxGeometry args={[1.4, 0.08, 0.36]} />
          <meshBasicMaterial color="#e2e8f0" />
        </mesh>
      ))}
    </group>
  );
};

const RocksInstanced: React.FC = () => {
  const ref = useRef<THREE.InstancedMesh>(null);
  const rocks = WORLD_PROPS.rocks;

  useEffect(() => {
    const dummy = new THREE.Object3D();
    rocks.forEach((r, i) => {
      dummy.position.set(r.x, r.y + r.scaleY * 0.25, r.z);
      dummy.rotation.set(0.15, r.rotY, 0.08);
      dummy.scale.set(r.scaleX, r.scaleY, r.scaleZ);
      dummy.updateMatrix();
      ref.current?.setMatrixAt(i, dummy.matrix);
    });
    if (ref.current) ref.current.instanceMatrix.needsUpdate = true;
  }, [rocks]);

  return (
    <instancedMesh ref={ref} args={[undefined, undefined, rocks.length]}>
      <dodecahedronGeometry args={[0.9, 0]} />
      <meshStandardMaterial color="#857161" roughness={0.95} flatShading />
    </instancedMesh>
  );
};

const StreetLamps: React.FC<{ lightsOn: boolean }> = ({ lightsOn }) => {
  const poleRef = useRef<THREE.InstancedMesh>(null);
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

      dummy.position.set(l.x + Math.sin(l.yaw) * 0.9, l.y + 8.6, l.z + Math.cos(l.yaw) * 0.9);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      bulbRef.current?.setMatrixAt(i, dummy.matrix);
    });
    if (poleRef.current) poleRef.current.instanceMatrix.needsUpdate = true;
    if (bulbRef.current) bulbRef.current.instanceMatrix.needsUpdate = true;
  }, [lamps]);

  return (
    <group>
      <instancedMesh ref={poleRef} args={[undefined, undefined, lamps.length]}>
        <cylinderGeometry args={[0.12, 0.19, 8.8, 6]} />
        <meshStandardMaterial color="#334155" metalness={0.65} roughness={0.45} />
      </instancedMesh>
      <instancedMesh ref={bulbRef} args={[undefined, undefined, lamps.length]}>
        <boxGeometry args={[0.92, 0.24, 1.45]} />
        <meshStandardMaterial
          color={lightsOn ? '#fef3c7' : '#94a3b8'}
          emissive={lightsOn ? '#fbbf24' : '#000000'}
          emissiveIntensity={lightsOn ? 2.6 : 0}
        />
      </instancedMesh>
    </group>
  );
};

const StorytellingLandmarks: React.FC<{ isNight: boolean }> = ({ isNight }) => (
  <group>
    {/* Coastal Harbor Lighthouse on southern peninsula tip */}
    <group position={[104, 0.2, 232]}>
      <mesh position={[0, 8, 0]}>
        <cylinderGeometry args={[1.6, 2.5, 16, 12]} />
        <meshStandardMaterial color="#f8fafc" roughness={0.6} />
      </mesh>
      <mesh position={[0, 10, 0]}>
        <cylinderGeometry args={[1.9, 2.1, 3.6, 12]} />
        <meshStandardMaterial color="#dc2626" roughness={0.55} />
      </mesh>
      <mesh position={[0, 17, 0]}>
        <cylinderGeometry args={[1.8, 1.8, 2.2, 12]} />
        <meshStandardMaterial color="#fef08a" emissive="#fbbf24" emissiveIntensity={isNight ? 3.2 : 1.1} />
      </mesh>
      <mesh position={[0, 19.2, 0]}>
        <coneGeometry args={[2.2, 2.6, 12]} />
        <meshStandardMaterial color="#b91c1c" />
      </mesh>
    </group>

    {/* Countryside Farmstead (NW meadow beside highway) */}
    <group position={[-112, getTerrainHeight(-112, -104), -104]}>
      {/* Red barn */}
      <mesh position={[0, 3.2, 0]}>
        <boxGeometry args={[11, 6.4, 15]} />
        <meshStandardMaterial color="#991b1b" roughness={0.85} />
      </mesh>
      <mesh position={[0, 7.6, 0]} rotation={[0, Math.PI / 2, 0]}>
        <coneGeometry args={[9.4, 3.4, 4]} />
        <meshStandardMaterial color="#334155" roughness={0.75} />
      </mesh>
      {/* Grain silo */}
      <mesh position={[8.8, 5.2, -3]}>
        <cylinderGeometry args={[2.6, 2.6, 10.4, 14]} />
        <meshStandardMaterial color="#cbd5e1" metalness={0.65} roughness={0.35} />
      </mesh>
      <mesh position={[8.8, 10.4, -3]}>
        <sphereGeometry args={[2.6, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial color="#94a3b8" metalness={0.7} roughness={0.3} />
      </mesh>
      {/* Wooden fence perimeter */}
      {[-12, -6, 0, 6, 12].map((fx) => (
        <mesh key={fx} position={[fx, 0.85, 11]}>
          <boxGeometry args={[5.6, 0.16, 0.16]} />
          <meshStandardMaterial color="#785233" roughness={0.95} />
        </mesh>
      ))}
    </group>
  </group>
);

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
        baseY: getTerrainHeight(c.x, c.z) + 1.9
      })),
    [found]
  );

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    if (groupRef.current) {
      groupRef.current.children.forEach((child, idx) => {
        const col = visibleCols[idx];
        if (!col) return;
        child.rotation.y = t * 1.6 + idx;
        child.position.y = col.baseY + Math.sin(t * 2.4 + idx) * 0.35;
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
            <torusGeometry args={[1.45, 0.16, 12, 24]} />
            <meshStandardMaterial color="#fbbf24" emissive="#f59e0b" emissiveIntensity={1.8} />
          </mesh>
          <mesh>
            <octahedronGeometry args={[0.7, 0]} />
            <meshStandardMaterial color="#22d3ee" emissive="#06b6d4" emissiveIntensity={2.0} />
          </mesh>
        </group>
      ))}
    </group>
  );
};

export const WorldScene: React.FC<{ graphics: GraphicsConfig }> = ({ graphics }) => {
  const weather = useGameStore((s) => s.weather);
  const timeOfDay = useGameStore((s) => s.timeOfDay);
  const isNight = timeOfDay < 6.3 || timeOfDay > 19.2;
  const wetRoad = weather === 'rain' || weather === 'storm';
  const windStrength = weather === 'storm' ? 4.2 : weather === 'rain' ? 2.0 : 1.0;

  const textures = useMemo(() => getProceduralTextures(), []);
  const terrainGeo = useMemo(() => buildTerrainGeometry(), []);
  const mainLoopGeo = useMemo(() => buildRoadRibbonGeometry(MAIN_LOOP_SAMPLES, true, 0.14, 0.065), []);
  const blvdGeo = useMemo(() => buildRoadRibbonGeometry(BLVD_SAMPLES, false, 0.12, 0.07), []);
  const aveGeo = useMemo(() => buildRoadRibbonGeometry(AVENUE_SAMPLES, false, 0.16, 0.065), []);
  const dirtGeo = useMemo(() => buildRoadRibbonGeometry(DIRT_SAMPLES, false, 0.11, 0.09), []);

  const roadRoughness = wetRoad ? 0.18 : 0.78;
  const roadMetalness = wetRoad ? 0.56 : 0.08;

  return (
    <group name="solis_world">
      <mesh geometry={terrainGeo} receiveShadow>
        <meshStandardMaterial
          vertexColors
          map={textures.terrainNoise}
          roughness={wetRoad ? 0.58 : 0.94}
          metalness={wetRoad ? 0.12 : 0.02}
        />
      </mesh>

      {/* Dynamic GLSL Animated Ocean Water */}
      <OceanWater quality={graphics.waterQuality} timeOfDay={timeOfDay} weather={weather} />

      {/* Interconnected Roads */}
      <mesh geometry={mainLoopGeo} receiveShadow>
        <meshStandardMaterial map={textures.asphalt} roughness={roadRoughness} metalness={roadMetalness} side={THREE.DoubleSide} />
      </mesh>
      <mesh geometry={blvdGeo} receiveShadow>
        <meshStandardMaterial map={textures.asphalt} roughness={roadRoughness} metalness={roadMetalness} side={THREE.DoubleSide} />
      </mesh>
      <mesh geometry={aveGeo} receiveShadow>
        <meshStandardMaterial map={textures.asphalt} roughness={roadRoughness} metalness={roadMetalness} side={THREE.DoubleSide} />
      </mesh>
      <mesh geometry={dirtGeo} receiveShadow>
        <meshStandardMaterial map={textures.dirt} roughness={0.96} metalness={0.02} side={THREE.DoubleSide} />
      </mesh>

      {/* Drift Plaza */}
      <mesh position={[110, 0.08, 66]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[36, 48]} />
        <meshStandardMaterial color="#1f2937" roughness={roadRoughness} metalness={roadMetalness} />
      </mesh>
      <mesh position={[110, 0.11, 66]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[28, 29.4, 48]} />
        <meshBasicMaterial color="#ff5a1f" opacity={0.85} transparent />
      </mesh>
      <mesh position={[110, 0.11, 66]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[12, 13.0, 48]} />
        <meshBasicMaterial color="#f8fafc" opacity={0.55} transparent />
      </mesh>

      {/* Proving Grounds */}
      <mesh position={[-114, 0.08, 58]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[84, 68]} />
        <meshStandardMaterial color="#27303f" roughness={roadRoughness} metalness={roadMetalness} />
      </mesh>
      {[-12, 0, 12].map((off) => (
        <mesh key={off} position={[-114 + off, 0.11, 40]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[3.4, 3.7, 4]} />
          <meshBasicMaterial color="#fbbf24" />
        </mesh>
      ))}

      {/* Start / Finish Gantry positioned cleanly on the straight east of the Avenue T-junction */}
      <group position={[26, 0.23, 118]} rotation={[0, Math.PI / 2, 0]}>
        <mesh rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[15.5, 3.4]} />
          <meshStandardMaterial map={textures.checker} roughness={0.6} side={THREE.DoubleSide} />
        </mesh>
        <mesh position={[-8.4, 4.2, 0]} castShadow>
          <boxGeometry args={[0.9, 8.4, 1.2]} />
          <meshStandardMaterial color="#0f172a" metalness={0.5} roughness={0.4} />
        </mesh>
        <mesh position={[8.4, 4.2, 0]} castShadow>
          <boxGeometry args={[0.9, 8.4, 1.2]} />
          <meshStandardMaterial color="#0f172a" metalness={0.5} roughness={0.4} />
        </mesh>
        <mesh position={[0, 7.6, 0]} castShadow>
          <boxGeometry args={[18.2, 1.5, 1.5]} />
          <meshStandardMaterial color="#ff5a1f" emissive="#ff4d1a" emissiveIntensity={isNight ? 1.5 : 0.45} />
        </mesh>
      </group>

      {/* Arch Bridge */}
      <group position={[0, 0, 168]}>
        {[-22, 0, 22].map((pz) => (
          <group key={pz}>
            <mesh position={[-6.2, -1.6, pz]}>
              <cylinderGeometry args={[0.9, 1.1, 7.6, 10]} />
              <meshStandardMaterial color="#cbd5e1" roughness={0.8} />
            </mesh>
            <mesh position={[6.2, -1.6, pz]}>
              <cylinderGeometry args={[0.9, 1.1, 7.6, 10]} />
              <meshStandardMaterial color="#cbd5e1" roughness={0.8} />
            </mesh>
          </group>
        ))}
        {[-7.8, 7.8].map((px) => (
          <mesh key={px} position={[px, 2.2, 0]}>
            <boxGeometry args={[0.45, 1.1, 76]} />
            <meshStandardMaterial color="#e2e8f0" roughness={0.5} metalness={0.3} />
          </mesh>
        ))}
        {[-7.8, 7.8].map((px) => (
          <mesh key={`arch_${px}`} position={[px, 2.4, 0]} rotation={[0, Math.PI / 2, 0]}>
            <torusGeometry args={[26, 0.55, 8, 36, Math.PI]} />
            <meshStandardMaterial
              color="#f8fafc"
              emissive={isNight ? '#22d3ee' : '#000000'}
              emissiveIntensity={isNight ? 1.2 : 0}
              metalness={0.5}
              roughness={0.35}
            />
          </mesh>
        ))}
      </group>

      {/* Northwest Overpass / Tunnel Arch */}
      <group position={[-152, 0, -98]} rotation={[0, 0.65, 0]}>
        <mesh>
          <torusGeometry args={[10.5, 2.1, 10, 20, Math.PI]} />
          <meshStandardMaterial color="#475569" roughness={0.92} />
        </mesh>
        <mesh position={[0, 10.6, 0]}>
          <boxGeometry args={[22, 0.5, 5.2]} />
          <meshStandardMaterial color="#334155" roughness={0.85} />
        </mesh>
      </group>

      {/* City Buildings with Sidewalks */}
      {BUILDINGS.map((b) => (
        <group key={b.id} position={[b.x, 0, b.z]} rotation={[0, b.yaw ?? 0, 0]}>
          {/* Sidewalk apron */}
          {(b.kind === 'tower' || b.kind === 'midrise') && (
            <mesh position={[0, 0.14, 0]} receiveShadow>
              <boxGeometry args={[b.w + 3.2, 0.28, b.d + 3.2]} />
              <meshStandardMaterial color="#64748b" roughness={0.9} />
            </mesh>
          )}
          {b.kind === 'petrol' ? (
            <group>
              <mesh position={[0, b.h, 0]} castShadow receiveShadow>
                <boxGeometry args={[b.w, 1.1, b.d]} />
                <meshStandardMaterial color={b.color} roughness={0.4} metalness={0.2} />
              </mesh>
              <mesh position={[0, b.h - 0.55, 0]}>
                <boxGeometry args={[b.w + 0.3, 0.35, b.d + 0.3]} />
                <meshStandardMaterial color={b.accent} emissive={b.accent} emissiveIntensity={isNight ? 1.8 : 0.55} />
              </mesh>
              {[-b.w * 0.38, b.w * 0.38].map((px) => (
                <mesh key={px} position={[px, b.h * 0.5, 0]} castShadow>
                  <boxGeometry args={[0.9, b.h, 0.9]} />
                  <meshStandardMaterial color="#475569" metalness={0.5} />
                </mesh>
              ))}
              <mesh position={[0, 1.5, -b.d * 0.3]} castShadow>
                <boxGeometry args={[6.5, 3.0, 2.2]} />
                <meshStandardMaterial color="#1e293b" roughness={0.5} />
              </mesh>
            </group>
          ) : b.kind === 'garage' ? (
            <group>
              <mesh position={[0, b.h * 0.5, 0]} castShadow receiveShadow>
                <boxGeometry args={[b.w, b.h, b.d]} />
                <meshStandardMaterial color={b.color} roughness={0.55} metalness={0.35} />
              </mesh>
              <mesh position={[0, b.h + 0.25, 0]}>
                <boxGeometry args={[b.w + 0.5, 0.65, b.d + 0.5]} />
                <meshStandardMaterial color={b.accent} emissive={b.accent} emissiveIntensity={isNight ? 1.9 : 0.65} />
              </mesh>
              {[-6, 0, 6].map((dx) => (
                <mesh key={dx} position={[dx, 2.6, -b.d * 0.5 - 0.1]}>
                  <planeGeometry args={[4.6, 5.2]} />
                  <meshStandardMaterial color="#0f172a" emissive="#22d3ee" emissiveIntensity={isNight ? 1.1 : 0.3} />
                </mesh>
              ))}
            </group>
          ) : (
            <group>
              <mesh position={[0, b.h * 0.5, 0]} castShadow receiveShadow>
                <boxGeometry args={[b.w, b.h, b.d]} />
                <meshStandardMaterial
                  map={b.kind === 'tower' || b.kind === 'midrise' ? textures.buildingFacade : undefined}
                  color={b.kind === 'tower' ? '#7c8fa6' : '#8b9cb0'}
                  roughness={b.kind === 'tower' ? 0.25 : 0.6}
                  metalness={b.kind === 'tower' ? 0.58 : 0.2}
                />
              </mesh>
              <mesh position={[0, b.h + 0.5, 0]}>
                <boxGeometry args={[b.w + 0.4, 0.85, b.d + 0.4]} />
                <meshStandardMaterial color={b.accent} emissive={b.accent} emissiveIntensity={isNight ? 1.7 : 0.4} />
              </mesh>
            </group>
          )}
        </group>
      ))}

      <TreesInstanced density={graphics.vegetationDensity} windStrength={windStrength} />
      <RocksInstanced />
      <RoadsideChevrons />
      <StreetLamps lightsOn={isNight || weather === 'fog' || wetRoad} />
      <StorytellingLandmarks isNight={isNight} />
      <SoaringBirds />
      <CollectibleBeacons />
    </group>
  );
};
