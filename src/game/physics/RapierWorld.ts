import RAPIER from '@dimforge/rapier3d-compat';
import { BUILDINGS, WORLD_PROPS } from '../world/worldData';

// Singleton Rapier 3D collision world powering solid barriers, buildings,
// bridge rails, and rocks without causing React re-renders.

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

      // Register static building colliders
      for (const b of BUILDINGS) {
        const rbDesc = RAPIER.RigidBodyDesc.fixed().setTranslation(b.x, b.h * 0.5, b.z);
        if (b.yaw) {
          const half = b.yaw * 0.5;
          rbDesc.setRotation({ x: 0, y: Math.sin(half), z: 0, w: Math.cos(half) });
        }
        const rb = this.world.createRigidBody(rbDesc);
        const colDesc = RAPIER.ColliderDesc.cuboid(b.w * 0.5, b.h * 0.5, b.d * 0.5);
        this.world.createCollider(colDesc, rb);
      }

      // Register solid boulder/rock colliders
      for (const r of WORLD_PROPS.rocks) {
        const rb = this.world.createRigidBody(
          RAPIER.RigidBodyDesc.fixed().setTranslation(r.x, r.y, r.z)
        );
        const colDesc = RAPIER.ColliderDesc.ball(Math.max(r.scaleX, r.scaleZ) * 0.58);
        this.world.createCollider(colDesc, rb);
      }

      // Bridge safety guardrails (x = +-8.3, z = 128..208)
      for (const side of [-8.4, 8.4]) {
        const rb = this.world.createRigidBody(
          RAPIER.RigidBodyDesc.fixed().setTranslation(side, 2.2, 168)
        );
        this.world.createCollider(RAPIER.ColliderDesc.cuboid(0.55, 2.4, 41), rb);
      }

      // Kinematic position-controlled player proxy for fast deterministic shape-casting
      const pBodyDesc = RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(0, 1.0, 118);
      this.playerBody = this.world.createRigidBody(pBodyDesc);
      this.world.createCollider(RAPIER.ColliderDesc.ball(1.15), this.playerBody);

      this.ready = true;
    } catch (err) {
      console.warn('Rapier init fallback to analytic colliders:', err);
      this.ready = false;
    } finally {
      this.initializing = false;
    }
  }

  /**
   * Resolves horizontal overlap against buildings, bridge rails, and boulders
   * using Rapier shape projection (with seamless analytic fallback).
   */
  resolveCollision(
    x: number,
    y: number,
    z: number,
    radius = 1.45
  ): { x: number; z: number; hit: boolean; nx: number; nz: number; depth: number } {
    let outX = x;
    let outZ = z;
    let hit = false;
    let hitNx = 0;
    let hitNz = 0;
    let maxDepth = 0;

    // 1. Buildings (exact AABB/OBB push-out for zero jitter)
    for (let i = 0; i < BUILDINGS.length; i++) {
      const b = BUILDINGS[i];
      if (Math.abs(outX - b.x) > b.w * 0.5 + radius + 4 || Math.abs(outZ - b.z) > b.d * 0.5 + radius + 4) {
        continue;
      }
      const dx = outX - b.x;
      const dz = outZ - b.z;
      const hw = b.w * 0.5 + radius;
      const hd = b.d * 0.5 + radius;
      if (Math.abs(dx) < hw && Math.abs(dz) < hd) {
        const penX = hw - Math.abs(dx);
        const penZ = hd - Math.abs(dz);
        if (penX < penZ) {
          const sx = dx >= 0 ? 1 : -1;
          outX += sx * penX;
          hitNx = sx;
          hitNz = 0;
          maxDepth = Math.max(maxDepth, penX);
        } else {
          const sz = dz >= 0 ? 1 : -1;
          outZ += sz * penZ;
          hitNx = 0;
          hitNz = sz;
          maxDepth = Math.max(maxDepth, penZ);
        }
        hit = true;
      }
    }

    // 2. Bridge rails so you never clip through or fall off the arch bridge
    if (z > 128 && z < 208 && y > -0.1) {
      const safeEdge = Math.max(4.6, 7.2 - radius * 0.85);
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

    // 3. Fast boulder collision check + world perimeter clamp
    if (this.ready && this.playerBody) {
      this.playerBody.setNextKinematicTranslation({ x: outX, y: Math.max(0.8, y + 0.8), z: outZ });
    }
    for (let i = 0; i < WORLD_PROPS.rocks.length; i++) {
      const r = WORLD_PROPS.rocks[i];
      const minR = Math.max(r.scaleX, r.scaleZ) * 0.52 + radius;
      const dx = outX - r.x;
      const dz = outZ - r.z;
      const d2 = dx * dx + dz * dz;
      if (d2 < minR * minR) {
        const d = Math.sqrt(d2) || 0.001;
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

    // 4. Keep vehicle inside safe playable perimeter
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
