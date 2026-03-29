import { PlatformData } from "./PlatformSystem";

export interface RigidBody {
  x: number;
  y: number;
  width: number;
  height: number;
  vx: number;
  vy: number;
  isGrounded?: boolean; // Useful state for animations or jumping logic
  justLanded?: boolean;
  hitWallDirection?: -1 | 1 | 0;
}

/**
 * Physicsystem
 *
 * Handles discrete integration of gravity and velocity while resolving AABB collisions
 * with rigid physical platforms AND mathematically interpolating collisions against
 * dynamic, sloped shadow projection geometry.
 */
export const updatePhysicsAndCollisions = (
  entity: RigidBody,
  platforms: PlatformData[],
  deltaTimeMs: number,
  jumpRequested: boolean = false,
): RigidBody => {
  const dt = deltaTimeMs / 1000;

  const GRAVITY = 2000; // px/s^2 downward force
  const JUMP_VELOCITY = -750; // px/s upward burst

  let { x, y, width, height, vx, vy } = entity;
  const wasGrounded = !!entity.isGrounded;

  if (jumpRequested && wasGrounded) {
    vy = JUMP_VELOCITY;
  }

  vy += GRAVITY * dt;
  let nextY = y + vy * dt;
  let isGrounded = false;

  // 1) Vertical sweep resolution
  for (let i = 0; i < platforms.length; i++) {
    const p = platforms[i];

    if (x < p.x + p.width && x + width > p.x) {
      const previousBottom = y + height;
      const nextBottom = nextY + height;

      if (vy > 0 && previousBottom <= p.y + 2 && nextBottom >= p.y) {
        nextY = p.y - height;
        vy = 0;
        isGrounded = true;
      } else if (vy < 0 && y >= p.y + p.height && nextY <= p.y + p.height) {
        nextY = p.y + p.height;
        vy = 0;
      }
    }
  }

  // 2) Horizontal sweep resolution
  let nextX = x + vx * dt;
  let hitWallDirection: -1 | 1 | 0 = 0;

  for (let i = 0; i < platforms.length; i++) {
    const p = platforms[i];

    if (nextY < p.y + p.height && nextY + height > p.y) {
      if (vx > 0 && x + width <= p.x + 1 && nextX + width >= p.x) {
        nextX = p.x - width;
        hitWallDirection = 1;
      } else if (vx < 0 && x >= p.x + p.width - 1 && nextX <= p.x + p.width) {
        nextX = p.x + p.width;
        hitWallDirection = -1;
      }
    }
  }

  const justLanded = !wasGrounded && isGrounded;

  return {
    x: nextX,
    y: nextY,
    width,
    height,
    vx,
    vy,
    isGrounded,
    justLanded,
    hitWallDirection,
  };
};

/**
 * Trigger Overlap Detection (AABB)
 * Returns true if an entity's rect overlaps a trigger zone rect without resolving physical coordinates.
 * Extremely fast and perfectly suited for Portals, Collectibles, or Spikes.
 */
export const checkTriggerOverlap = (
  entityX: number,
  entityY: number,
  entityWidth: number,
  entityHeight: number,
  triggerX: number,
  triggerY: number,
  triggerWidth: number,
  triggerHeight: number,
): boolean => {
  return (
    entityX < triggerX + triggerWidth &&
    entityX + entityWidth > triggerX &&
    entityY < triggerY + triggerHeight &&
    entityY + entityHeight > triggerY
  );
};
