import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { VehicleCustomizations, VehicleSpec } from '../config/vehicles';
import { getLicensePlateTexture } from '../world/proceduralTextures';

interface VehicleMeshProps {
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
  simplified?: boolean;
  clearcoat?: boolean;
}

function createCarParts(bodyStyle: 'coupe' | 'supercar' | 'suv', width: number, length: number) {
  const halfL = length * 0.5;
  const bodyW = width * 0.88;
  const beltShape = new THREE.Shape();

  if (bodyStyle === 'supercar') {
    beltShape.moveTo(-halfL, 0.14);
    beltShape.lineTo(halfL - 0.14, 0.1);
    beltShape.lineTo(halfL, 0.28);
    beltShape.quadraticCurveTo(halfL - 0.4, 0.46, halfL - 1.15, 0.52);
    beltShape.lineTo(-halfL + 0.3, 0.62);
    beltShape.lineTo(-halfL, 0.56);
    beltShape.closePath();
  } else if (bodyStyle === 'suv') {
    beltShape.moveTo(-halfL, 0.12);
    beltShape.lineTo(halfL - 0.08, 0.12);
    beltShape.lineTo(halfL, 0.62);
    beltShape.lineTo(halfL - 0.2, 0.78);
    beltShape.lineTo(-halfL + 0.05, 0.8);
    beltShape.lineTo(-halfL, 0.2);
    beltShape.closePath();
  } else {
    beltShape.moveTo(-halfL, 0.14);
    beltShape.lineTo(halfL - 0.12, 0.12);
    beltShape.lineTo(halfL, 0.42);
    beltShape.quadraticCurveTo(halfL - 0.35, 0.58, halfL - 1.15, 0.62);
    beltShape.lineTo(-halfL + 0.18, 0.68);
    beltShape.lineTo(-halfL, 0.6);
    beltShape.closePath();
  }

  const lowerGeo = new THREE.ExtrudeGeometry(beltShape, {
    depth: bodyW,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.055,
    bevelSegments: 2,
    curveSegments: 10
  });
  lowerGeo.translate(0, 0, -bodyW * 0.5);
  lowerGeo.rotateY(-Math.PI / 2);
  lowerGeo.computeVertexNormals();

  const glassW = bodyW * 0.84;
  const gShape = new THREE.Shape();
  if (bodyStyle === 'supercar') {
    gShape.moveTo(halfL - 1.12, 0.49);
    gShape.lineTo(halfL - 1.85, 0.92);
    gShape.quadraticCurveTo(0.05, 1.0, -0.58, 0.92);
    gShape.lineTo(-halfL + 0.48, 0.58);
    gShape.closePath();
  } else if (bodyStyle === 'suv') {
    gShape.moveTo(halfL - 1.28, 0.78);
    gShape.lineTo(halfL - 1.66, 1.34);
    gShape.lineTo(-halfL + 0.32, 1.34);
    gShape.lineTo(-halfL + 0.08, 0.78);
    gShape.closePath();
  } else {
    gShape.moveTo(halfL - 1.18, 0.58);
    gShape.lineTo(halfL - 1.78, 1.05);
    gShape.quadraticCurveTo(-0.08, 1.12, -0.78, 1.03);
    gShape.lineTo(-halfL + 0.36, 0.64);
    gShape.closePath();
  }

  const glassGeo = new THREE.ExtrudeGeometry(gShape, {
    depth: glassW,
    bevelEnabled: true,
    bevelThickness: 0.055,
    bevelSize: 0.03,
    bevelSegments: 2,
    curveSegments: 10
  });
  glassGeo.translate(0, 0, -glassW * 0.5);
  glassGeo.rotateY(-Math.PI / 2);
  glassGeo.computeVertexNormals();

  const roofCapW = glassW * 0.94;
  const roofLen = bodyStyle === 'suv' ? length * 0.44 : bodyStyle === 'supercar' ? length * 0.16 : length * 0.19;
  const roofY = bodyStyle === 'suv' ? 1.35 : bodyStyle === 'supercar' ? 0.97 : 1.045;
  const roofZ = bodyStyle === 'suv' ? -0.35 : bodyStyle === 'supercar' ? 0.14 : -0.11;

  return { lowerGeo, glassGeo, roofCapW, roofLen, roofY, roofZ };
}

const geoCache = new Map<string, ReturnType<typeof createCarParts>>();
function getCachedParts(spec: VehicleSpec) {
  const key = `${spec.bodyStyle}_${spec.width}_${spec.length}`;
  let hit = geoCache.get(key);
  if (!hit) {
    hit = createCarParts(spec.bodyStyle, spec.width, spec.length);
    geoCache.set(key, hit);
  }
  return hit;
}

const WheelAssembly: React.FC<{
  radius: number;
  width: number;
  rimColor: string;
  style: string;
  spin: number;
  steer: number;
  caliperColor: string;
}> = ({ radius, width, rimColor, style, spin, steer, caliperColor }) => (
  <group rotation={[0, steer, 0]}>
    <mesh rotation={[0, 0, Math.PI / 2]}>
      <cylinderGeometry args={[radius * 0.52, radius * 0.52, width * 0.3, 14]} />
      <meshStandardMaterial color="#64748b" metalness={0.85} roughness={0.32} />
    </mesh>
    <mesh position={[0, radius * 0.24, radius * 0.28]}>
      <boxGeometry args={[width * 0.55, radius * 0.22, radius * 0.16]} />
      <meshStandardMaterial color={caliperColor} roughness={0.3} metalness={0.4} />
    </mesh>
    <group rotation={[spin, 0, Math.PI / 2]}>
      <mesh castShadow>
        <cylinderGeometry args={[radius, radius, width, 22]} />
        <meshStandardMaterial color="#12161f" roughness={0.92} metalness={0.05} />
      </mesh>
      <mesh>
        <cylinderGeometry args={[radius * 0.68, radius * 0.68, width + 0.025, 18]} />
        <meshStandardMaterial color={rimColor} metalness={0.9} roughness={0.2} envMapIntensity={1.3} />
      </mesh>
      <mesh>
        <cylinderGeometry args={[radius * 0.18, radius * 0.18, width + 0.055, 12]} />
        <meshStandardMaterial color="#ff5a1f" metalness={0.6} roughness={0.3} />
      </mesh>
      {style === 'offroad'
        ? [0, 1.047, 2.094, 3.14, 4.188, 5.235].map((ang) => (
            <mesh key={ang} rotation={[0, ang, 0]}>
              <boxGeometry args={[radius * 1.18, width + 0.04, 0.095]} />
              <meshStandardMaterial color="#cbd5e1" metalness={0.65} roughness={0.35} />
            </mesh>
          ))
        : (style === 'mesh' ? [0, 0.78, 1.57, 2.35] : [0, 1.256, 2.513, 3.77, 5.026]).map((ang) => (
            <mesh key={ang} rotation={[0, ang, 0]}>
              <boxGeometry args={[radius * 1.24, width + 0.045, style === 'mesh' ? 0.04 : 0.06]} />
              <meshStandardMaterial color="#f1f5f9" metalness={0.92} roughness={0.16} envMapIntensity={1.3} />
            </mesh>
          ))}
    </group>
  </group>
);

export const VehicleMesh: React.FC<VehicleMeshProps> = ({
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
  castShadow = true,
  simplified = false,
  clearcoat = true
}) => {
  const bodyRef = useRef<THREE.Group>(null);
  const parts = useMemo(() => getCachedParts(spec), [spec.bodyStyle, spec.width, spec.length]);
  const plateTex = useMemo(() => getLicensePlateTexture(custom?.plate ?? 'VEL-01'), [custom?.plate]);

  const paint = custom?.paintColor ?? spec.defaultColor;
  const secondary = custom?.secondaryColor ?? spec.defaultSecondary;
  const rimColor = custom?.wheelColor ?? '#d4d4d8';
  const wheelStyle = custom?.wheelStyle ?? 'twin5';
  const tint = custom?.windowTint ?? 0.68;
  const spoiler = custom?.spoiler ?? (spec.bodyStyle === 'supercar' ? 'gt_wing' : 'none');
  const decal = custom?.decal ?? 'none';
  const underglow = custom?.underglow ?? null;
  const suspOffset = custom?.suspensionOffset ?? 0;

  const r = spec.wheelRadius;
  const wheelY = r;
  const trackHalf = spec.width * 0.46;
  const wbHalf = spec.wheelbase * 0.5;
  const bodyBaseY = spec.rideHeight * 0.68 + r * 0.25 + suspOffset + suspensionBump;

  const isSUV = spec.bodyStyle === 'suv';
  const isSuper = spec.bodyStyle === 'supercar';
  const halfL = spec.length * 0.5;
  const deckH = isSUV ? 0.8 : isSuper ? 0.58 : 0.64;
  const frontLightY = isSUV ? 0.56 : isSuper ? 0.28 : 0.38;
  const rearLightY = isSUV ? 0.58 : isSuper ? 0.44 : 0.48;
  const frontZ = halfL + 0.065;
  const rearZ = -halfL - 0.065;

  const usePhys = clearcoat && !simplified;

  return (
    <group>
      <group ref={bodyRef} position={[0, bodyBaseY, 0]} rotation={[bodyPitch, 0, bodyRoll]}>
        {/* Sculpted lower body shell with glossy PBR clearcoat */}
        <mesh geometry={parts.lowerGeo} castShadow={castShadow} receiveShadow>
          {usePhys ? (
            <meshPhysicalMaterial
              color={paint}
              metalness={isSUV ? 0.42 : 0.68}
              roughness={isSUV ? 0.32 : 0.18}
              clearcoat={isSUV ? 0.55 : 1.0}
              clearcoatRoughness={0.07}
              envMapIntensity={1.45}
            />
          ) : (
            <meshStandardMaterial color={paint} metalness={isSUV ? 0.35 : 0.56} roughness={0.26} />
          )}
        </mesh>

        {/* Tinted greenhouse canopy reflecting sky */}
        <mesh geometry={parts.glassGeo}>
          <meshStandardMaterial
            color="#0a1628"
            metalness={0.92}
            roughness={0.06}
            envMapIntensity={1.65}
            transparent
            opacity={0.74 + tint * 0.22}
          />
        </mesh>

        {/* Painted roof cap */}
        <mesh position={[0, parts.roofY, parts.roofZ]}>
          <boxGeometry args={[parts.roofCapW, 0.075, parts.roofLen]} />
          {usePhys ? (
            <meshPhysicalMaterial
              color={paint}
              metalness={isSUV ? 0.42 : 0.68}
              roughness={0.18}
              clearcoat={1.0}
              clearcoatRoughness={0.08}
              envMapIntensity={1.45}
            />
          ) : (
            <meshStandardMaterial color={paint} metalness={0.54} roughness={0.24} />
          )}
        </mesh>

        {/* Lower aero splitter, side skirts & rear diffuser */}
        <mesh position={[0, 0.07, 0]}>
          <boxGeometry args={[spec.width * 0.96, 0.12, spec.length * 1.01]} />
          <meshStandardMaterial color={secondary} roughness={0.55} metalness={0.38} />
        </mesh>

        {/* Front air intake grille */}
        <mesh position={[0, frontLightY * 0.55, frontZ]}>
          <boxGeometry args={[spec.width * 0.54, isSUV ? 0.22 : 0.14, 0.06]} />
          <meshStandardMaterial color="#0b0f17" roughness={0.8} metalness={0.2} />
        </mesh>

        {/* Rear dark diffuser inset */}
        <mesh position={[0, 0.21, rearZ]}>
          <boxGeometry args={[spec.width * 0.78, 0.18, 0.06]} />
          <meshStandardMaterial color="#0f172a" roughness={0.62} metalness={0.35} />
        </mesh>

        {/* Side Mirrors */}
        {!simplified && [-spec.width * 0.51, spec.width * 0.51].map((mx, i) => (
          <mesh key={`mir_${i}`} position={[mx, deckH + 0.12, 0.34]}>
            <boxGeometry args={[0.22, 0.11, 0.15]} />
            <meshStandardMaterial color={paint} metalness={0.6} roughness={0.2} />
          </mesh>
        ))}

        {/* Wheel Arch Flared Fenders */}
        {!simplified && [
          [-trackHalf * 0.95, wbHalf],
          [trackHalf * 0.95, wbHalf],
          [-trackHalf * 0.95, -wbHalf],
          [trackHalf * 0.95, -wbHalf]
        ].map(([ax, az], idx) => (
          <mesh key={`arch_${idx}`} position={[ax, r - bodyBaseY + 0.02, az]} rotation={[0, Math.PI / 2, 0]}>
            <torusGeometry args={[r * 1.12, isSUV ? 0.11 : 0.065, 8, 18, Math.PI]} />
            <meshStandardMaterial color={isSUV ? '#1f2937' : secondary} roughness={0.6} metalness={0.35} />
          </mesh>
        ))}

        {/* Racing Stripes / Side Bolt Decals */}
        {decal === 'stripe' && (
          <>
            <mesh position={[-0.2, deckH + 0.04, halfL * 0.58]} rotation={[0.12, 0, 0]}>
              <boxGeometry args={[0.16, 0.016, halfL * 0.38]} />
              <meshStandardMaterial color="#f8fafc" roughness={0.26} />
            </mesh>
            <mesh position={[0.2, deckH + 0.04, halfL * 0.58]} rotation={[0.12, 0, 0]}>
              <boxGeometry args={[0.16, 0.016, halfL * 0.38]} />
              <meshStandardMaterial color="#f8fafc" roughness={0.26} />
            </mesh>
            <mesh position={[-0.2, parts.roofY + 0.048, parts.roofZ]}>
              <boxGeometry args={[0.16, 0.016, parts.roofLen * 0.96]} />
              <meshStandardMaterial color="#f8fafc" roughness={0.26} />
            </mesh>
            <mesh position={[0.2, parts.roofY + 0.048, parts.roofZ]}>
              <boxGeometry args={[0.16, 0.016, parts.roofLen * 0.96]} />
              <meshStandardMaterial color="#f8fafc" roughness={0.26} />
            </mesh>
          </>
        )}
        {decal === 'side_bolt' && (
          <>
            <mesh position={[spec.width * 0.49, deckH * 0.52, 0]}>
              <boxGeometry args={[0.04, 0.12, spec.length * 0.52]} />
              <meshStandardMaterial color="#22d3ee" emissive="#06b6d4" emissiveIntensity={0.9} />
            </mesh>
            <mesh position={[-spec.width * 0.49, deckH * 0.52, 0]}>
              <boxGeometry args={[0.04, 0.12, spec.length * 0.52]} />
              <meshStandardMaterial color="#22d3ee" emissive="#06b6d4" emissiveIntensity={0.9} />
            </mesh>
          </>
        )}

        {/* Roof rack for Off-Road SUV */}
        {isSUV && (
          <mesh position={[0, 1.46, -0.3]}>
            <boxGeometry args={[spec.width * 0.68, 0.08, spec.length * 0.5]} />
            <meshStandardMaterial color="#1f2937" metalness={0.6} roughness={0.45} />
          </mesh>
        )}

        {/* Spoilers */}
        {!simplified && spoiler === 'lip' && (
          <mesh position={[0, deckH + 0.08, -halfL + 0.05]} castShadow>
            <boxGeometry args={[spec.width * 0.88, 0.08, 0.24]} />
            <meshStandardMaterial color={secondary} metalness={0.6} roughness={0.3} />
          </mesh>
        )}
        {!simplified && spoiler === 'gt_wing' && (
          <group position={[0, deckH + 0.36, -halfL + 0.16]}>
            <mesh position={[-0.5, -0.18, 0]}>
              <boxGeometry args={[0.07, 0.36, 0.2]} />
              <meshStandardMaterial color={secondary} />
            </mesh>
            <mesh position={[0.5, -0.18, 0]}>
              <boxGeometry args={[0.07, 0.36, 0.2]} />
              <meshStandardMaterial color={secondary} />
            </mesh>
            <mesh castShadow>
              <boxGeometry args={[spec.width * 1.02, 0.065, 0.34]} />
              <meshStandardMaterial color={secondary} metalness={0.78} roughness={0.2} envMapIntensity={1.4} />
            </mesh>
            {[-spec.width * 0.51, spec.width * 0.51].map((wx, idx) => (
              <mesh key={idx} position={[wx, 0, 0]}>
                <boxGeometry args={[0.04, 0.22, 0.38]} />
                <meshStandardMaterial color={paint} metalness={0.65} roughness={0.22} />
              </mesh>
            ))}
          </group>
        )}

        {/* LED DRL Headlights */}
        {[-spec.width * 0.31, spec.width * 0.31].map((hx, idx) => (
          <mesh key={`hl_${idx}`} position={[hx, frontLightY, frontZ]}>
            <boxGeometry args={[0.48, 0.12, 0.07]} />
            <meshStandardMaterial
              color="#fef9c3"
              emissive="#fef08a"
              emissiveIntensity={headlightsOn ? 2.6 : 1.15}
            />
          </mesh>
        ))}

        {/* Full-Width Rear LED Tail Lightbar */}
        <mesh position={[0, rearLightY, rearZ]}>
          <boxGeometry args={[spec.width * 0.84, 0.11, 0.07]} />
          <meshStandardMaterial
            color={braking ? '#ff1f1f' : '#dc2626'}
            emissive="#ef4444"
            emissiveIntensity={braking ? 3.5 : headlightsOn ? 2.0 : 1.15}
          />
        </mesh>

        {/* Active White Reverse Lights (gear === -1) */}
        {reversing &&
          [-spec.width * 0.28, spec.width * 0.28].map((rx, idx) => (
            <mesh key={`rev_${idx}`} position={[rx, rearLightY - 0.12, rearZ]}>
              <boxGeometry args={[0.24, 0.07, 0.07]} />
              <meshStandardMaterial color="#f8fafc" emissive="#e0f2fe" emissiveIntensity={3.2} />
            </mesh>
          ))}

        {/* Dynamic Custom License Plate Canvas Texture */}
        {!simplified && (
          <mesh position={[0, 0.33, rearZ - 0.015]} rotation={[0, Math.PI, 0]}>
            <planeGeometry args={[0.58, 0.165]} />
            <meshStandardMaterial map={plateTex} roughness={0.4} metalness={0.12} />
          </mesh>
        )}

        {/* Twin Chrome Exhaust Tips & Active Nitro Jet Flames */}
        {[-0.46, 0.46].map((ex, i) => (
          <group key={`ex_${i}`} position={[ex, 0.17, rearZ - 0.06]}>
            <mesh rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.085, 0.085, 0.18, 12]} />
              <meshStandardMaterial color="#cbd5e1" metalness={0.94} roughness={0.18} envMapIntensity={1.5} />
            </mesh>
            {nitroActive && (
              <mesh position={[0, 0, -0.62]} rotation={[-Math.PI / 2, 0, 0]}>
                <coneGeometry args={[0.17, 1.25, 10]} />
                <meshBasicMaterial color="#38bdf8" transparent opacity={0.92} />
              </mesh>
            )}
          </group>
        ))}

        {/* Optional Underglow */}
        {underglow && !simplified && (
          <mesh position={[0, -bodyBaseY + 0.04, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[spec.width * 1.28, spec.length * 1.04]} />
            <meshBasicMaterial color={underglow} transparent opacity={0.4} side={THREE.DoubleSide} />
          </mesh>
        )}
      </group>

      {/* 4 Wheels with Brake Calipers */}
      <group position={[-trackHalf, wheelY, wbHalf]}>
        <WheelAssembly radius={r} width={isSUV ? 0.36 : 0.28} rimColor={rimColor} style={wheelStyle} spin={wheelSpin} steer={steerAngle} caliperColor="#ff4d1a" />
      </group>
      <group position={[trackHalf, wheelY, wbHalf]}>
        <WheelAssembly radius={r} width={isSUV ? 0.36 : 0.28} rimColor={rimColor} style={wheelStyle} spin={wheelSpin} steer={steerAngle} caliperColor="#ff4d1a" />
      </group>
      <group position={[-trackHalf, wheelY, -wbHalf]}>
        <WheelAssembly radius={r} width={isSUV ? 0.38 : 0.32} rimColor={rimColor} style={wheelStyle} spin={wheelSpin} steer={0} caliperColor="#ff4d1a" />
      </group>
      <group position={[trackHalf, wheelY, -wbHalf]}>
        <WheelAssembly radius={r} width={isSUV ? 0.38 : 0.32} rimColor={rimColor} style={wheelStyle} spin={wheelSpin} steer={0} caliperColor="#ff4d1a" />
      </group>
    </group>
  );
};
