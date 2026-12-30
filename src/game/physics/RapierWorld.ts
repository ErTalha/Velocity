import RAPIER from '@dimforge/rapier3d-compat';
import { BUILDINGS, WORLD_PROPS } from '../world/worldData';

// Rapier 3D collision & raycast world backing static buildings (rotated OBBs!),
// bridge safety barriers, photoscanned boulders, and camera occlusion rays.

export class RapierPhysicsWorld {
  world: RAPIER.World | null = null;
  playerBody: RAPIER.RigidBody | null = null;
  ready = false;
  private initializing = false;

  async init() {
    if (this.ready || this.initializing) return;
    this.initializing = true;
    try {
      await RAPIER.init();
      const gravity = new RAPIER.Vector3(0, -9.81, 0);
      this.world = new RAPIER.World(gravity);

      // Register static rotated building colliders
      for (const b of BUILDINGS) {
        const rbDesc = RAPIER.RigidBodyDesc.fixed().setTranslation(b.x, b.h * 0.5, b.z);
        if (b.yaw) {
          const half = b.yaw * 0.5;
          rbDesc.setRotation({ x: 0, y: Math.sin(half), z: 0, w: Math.cos(half) });
        }
        const rb = this.world.createRigidBody(rbDesc);
        this.world.createCollider(RAPIER.ColliderDesc.cuboid(b.w * 0.5, b.h * 0.5, b.d * 0.5), rb);
      }

      // Register boulder colliders aligned with PhotoscannedBoulders
      const boulders = WORLD_PROPS.rocks.slice(0, 26);
      for (const r of boulders) {
        const rb = this.world.createRigidBody(
          RAPIER.RigidBodyDesc.fixed().setTranslation(r.x, r.y + r.scaleY * 0.2, r.z)
        );
        this.world.createCollider(
          RAPIER.ColliderDesc.ball(Math.max(r.scaleX, r.scaleZ) * 0.42),
          rb
        );
      }

      // Bridge safety guardrails matching exact visual bridge rails (x = +-7.8, z = 128..208)
      for (const side of [-7.8, 7.8]) {
        const rb = this.world.createRigidBody(
          RAPIER.RigidBodyDesc.fixed().setTranslation(side, 2.2, 168)
        );
        this.world.createCollider(RAPIER.ColliderDesc.cuboid(0.32, 2.6, 39), rb);
      }

      // Kinematic proxy synced to player body for camera/environment ray separation
      const pBodyDesc = RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(-12, 1.0, 118);
      this.playerBody = this.world.createRigidBody(pBodyDesc);
      this.world.createCollider(RAPIER.ColliderDesc.cuboid(1.0, 0.65, 2.2), this.playerBody);

      this.world.step();
      this.ready = true;
    } catch (err) {
      console.warn('Rapier init fallback to analytic colliders:', err);
      this.ready = false;
    } finally {
      this.initializing = false;
    }
  }

  /**
   * Casts a ray against static buildings, bridge barriers, and boulders via Rapier.
   * Returns hit distance along ray (or null if unobstructed).
   */
  castWorldRay(
    ox: number,
    oy: number,
    oz: number,
    dx: number,
    dy: number,
    dz: number,
    maxToi: number
  ): number | null {
    if (!this.ready || !this.world) return null;
    try {
      const ray = new RAPIER.Ray({ x: ox, y: oy, z: oz }, { x: dx, y: dy, z: dz });
      const hit = this.world.castRay(ray, maxToi, true, undefined, undefined, undefined, this.playerBody ?? undefined);
      return hit ? hit.timeOfImpact : null;
    } catch {
      return null;
    }
  }

  /**
   * Exact oriented-bounding-box (OBB) building collision, bridge guardrail clamp,
   * and matched boulder collision for jitter-free high-speed impacts & wall sliding.
   */
  resolveCollision(
    x: number,
    y: number,
    z: number,
    radius = 1.35
  ): { x: number; z: number; hit: boolean; nx: number; nz: number; depth: number } {
    let outX = x;
    let outZ = z;
    let hit = false;
    let hitNx = 0;
    let hitNz = 0;
    let maxDepth = 0;

    // 1. Buildings (proper rotated OBB local projection!)
    for (let i = 0; i < BUILDINGS.length; i++) {
      const b = BUILDINGS[i];
      const maxSpan = Math.hypot(b.w, b.d) * 0.5 + radius + 2;
      if (Math.abs(outX - b.x) > maxSpan || Math.abs(outZ - b.z) > maxSpan) continue;

      const yaw = b.yaw ?? 0;
      const cosY = Math.cos(-yaw);
      const sinY = Math.sin(-yaw);
      const relX = outX - b.x;
      const relZ = outZ - b.z;
      const localX = relX * cosY - relZ * sinY;
      const localZ = relX * sinY + relZ * cosY;

      const hw = b.w * 0.5 + radius;
      const hd = b.d * 0.5 + radius;
      if (Math.abs(localX) < hw && Math.abs(localZ) < hd) {
        const penX = hw - Math.abs(localX);
        const penZ = hd - Math.abs(localZ);
        let lnx = 0;
        let lnz = 0;
        let pOutX = localX;
        let pOutZ = localZ;
        if (penX < penZ) {
          lnx = localX >= 0 ? 1 : -1;
          pOutX += lnx * penX;
          maxDepth = Math.max(maxDepth, penX);
        } else {
          lnz = localZ >= 0 ? 1 : -1;
          pOutZ += lnz * penZ;
          maxDepth = Math.max(maxDepth, penZ);
        }
        const cosW = Math.cos(yaw);
        const sinW = Math.sin(yaw);
        outX = b.x + (pOutX * cosW - pOutZ * sinW);
        outZ = b.z + (pOutX * sinW + pOutZ * cosW);
        hitNx = lnx * cosW - lnz * sinW;
        hitNz = lnx * sinW + lnz * cosW;
        hit = true;
      }
    }

    // 2. Bridge safety guardrails matching exact bridge width
    if (z > 128 && z < 208 && y > -0.1) {
      const safeEdge = Math.max(4.6, 7.25 - radius * 0.85);
      if (outX < -safeEdge) {
        maxDepth = Math.max(maxDepth, -safeEdge - outX);
        outX = -safeEdge;
        hit = true;
        hitNx = 1;
        hitNz = 0;
      } else if (outX > safeEdge) {
        maxDepth = Math.max(maxDepth, outX - safeEdge);
        outX = safeEdge;
        hit = true;
        hitNx = -1;
        hitNz = 0;
      }
    }

    // 3. Matched photoscanned boulder collisions
    const boulders = WORLD_PROPS.rocks;
    const solidCount = Math.min(26, boulders.length);
    for (let i = 0; i < solidCount; i++) {
      const r = boulders[i];
      const minR = Math.max(r.scaleX, r.scaleZ) * 0.42 + radius;
      const dx = outX - r.x;
      const dz = outZ - r.z;
      const d2 = dx * dx + dz * dz;
      if (d2 < minR * minR && d2 > 0.0001) {
        const d = Math.sqrt(d2);
        const pen = minR - d;
        const nx = dx / d;
        const nz = dz / d;
        outX += nx * pen;
        outZ += nz * pen;
        hit = true;
        hitNx = nx;
        hitNz = nz;
        maxDepth = Math.max(maxDepth, pen);
      }
    }

    // 4. Sync kinematic proxy body inside Rapier for accurate camera ray occlusion
    if (this.ready && this.playerBody) {
      this.playerBody.setNextKinematicTranslation({ x: outX, y: Math.max(0.75, y + 0.75), z: outZ });
    }

    // 5. Playable world perimeter boundary
    const maxBound = 320;
    if (outX < -maxBound) {
      outX = -maxBound;
      hit = true;
      hitNx = 1;
      hitNz = 0;
    } else if (outX > maxBound) {
      outX = maxBound;
      hit = true;
      hitNx = -1;
      hitNz = 0;
    }
    if (outZ < -260) {
      outZ = -260;
      hit = true;
      hitNx = 0;
      hitNz = 1;
    } else if (outZ > 268) {
      outZ = 268;
      hit = true;
      hitNx = 0;
      hitNz = -1;
    }

    return { x: outX, z: outZ, hit, nx: hitNx, nz: hitNz, depth: maxDepth };
  }
}

export const rapierWorld = new RapierPhysicsWorld();
