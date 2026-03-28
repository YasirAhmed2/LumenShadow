import { PlatformData } from './PlatformSystem';
import { ShadowPolygon } from './ShadowSystem';

export interface RigidBody {
  x: number;
  y: number;
  width: number;
  height: number;
  vx: number;
  vy: number;
  isGrounded?: boolean; // Useful state for animations or jumping logic
}

/**
 * Scans geometric line-segments of shadow polygons to determine if the player 
 * is landing on one. Uses Linear Interpolation (Lerp) to approximate the exact 
 * Y height of the surface corresponding to the player's center X.
 */
const checkShadowCollisions = (
  playerCenterX: number,
  previousBottom: number,
  nextBottom: number,
  vy: number,
  shadows: ShadowPolygon[]
): number | null => {
  // We only test surfaces when physically falling downwards
  if (vy <= 0) return null;

  let highestSurfaceY: number | null = null;

  for (let s = 0; s < shadows.length; s++) {
    const pts = shadows[s].points;
    if (!pts || pts.length < 4) continue;

    // A polygon has N edges bridging its points (0->1, 1->2, 2->3, 3->0)
    for (let i = 0; i < pts.length; i++) {
      const pA = pts[i];
      const pB = pts[(i + 1) % pts.length];

      // Order the segment's points from Left-to-Right by X coordinate
      const [leftPoint, rightPoint] = pA.x < pB.x ? [pA, pB] : [pB, pA];

      // AABB check: Is the player horizontally crossing this specific line segment?
      if (playerCenterX >= leftPoint.x && playerCenterX <= rightPoint.x) {
        
        const deltaX = rightPoint.x - leftPoint.x;
        // Avoid division by zero for perfectly vertical walls (we can't stand on them anyway)
        if (deltaX === 0) continue;

        // Linear Interpolate to find the exact Y surface height underneath the player's center
        const t = (playerCenterX - leftPoint.x) / deltaX;
        const interpolatedY = leftPoint.y + t * (rightPoint.y - leftPoint.y);

        // Swept Collision: Did our feet cross this mathematical line during this exact frame?
        // We add a tiny 2px tolerance buffer to smooth out diagonal descent tunneling.
        if (previousBottom <= interpolatedY + 2 && nextBottom >= interpolatedY) {
          
          // Determine the "highest" floor (Lowest Y numerical value in screen coords)
          if (highestSurfaceY === null || interpolatedY < highestSurfaceY) {
            highestSurfaceY = interpolatedY;
          }
        }
      }
    }
  }

  return highestSurfaceY;
};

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
  shadows: ShadowPolygon[], // Injected shadow instances
  deltaTimeMs: number,
  jumpRequested: boolean = false
): RigidBody => {
  const dt = deltaTimeMs / 1000;

  const GRAVITY = 2000;        // px/s^2 downward force
  const JUMP_VELOCITY = -750;  // px/s upward burst

  let { x, y, width, height, vx, vy } = entity;
  
  // Predict trajectory bottom mapping
  const previousBottom = y + height;
  
  vy += GRAVITY * dt;
  let nextY = y + vy * dt;
  let nextBottom = nextY + height;

  let isGrounded = false;

  // 1. AABB Resolve against Solid Physical Platforms First
  for (let i = 0; i < platforms.length; i++) {
    const p = platforms[i];

    if (x < p.x + p.width && x + width > p.x) {
      if (vy > 0 && previousBottom <= p.y + 2 && nextBottom >= p.y) {
        nextY = p.y - height; 
        vy = 0;               
        isGrounded = true;
      }
      else if (vy < 0 && y >= p.y + p.height && nextY <= p.y + p.height) {
        nextY = p.y + p.height; 
        vy = 0;                 
      }
    }
  }

  // 2. Resolve against sloped Dynamic Shadow Platforms
  // We evaluate shadows only if the player isn't already safely grounded on physical rock
  if (!isGrounded && shadows.length > 0) {
    const playerCenterX = x + width / 2;
    
    // Scans all shadow edges and interpolates their exact height at the player's X
    const shadowFloorY = checkShadowCollisions(
      playerCenterX,
      previousBottom,
      nextBottom,
      vy,
      shadows
    );

    if (shadowFloorY !== null) {
      nextY = shadowFloorY - height; // Stand directly on the calculated sloped line!
      vy = 0;
      isGrounded = true;
    }
  }

  // 3. Jump Execution
  if (jumpRequested && isGrounded) {
    vy = JUMP_VELOCITY;
    isGrounded = false; 
  }

  // 4. Horizontal Integration
  let nextX = x + vx * dt;

  return {
    x: nextX,
    y: nextY,
    width,
    height,
    vx,
    vy,
    isGrounded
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
  triggerHeight: number
): boolean => {
  return (
    entityX < triggerX + triggerWidth &&
    entityX + entityWidth > triggerX &&
    entityY < triggerY + triggerHeight &&
    entityY + entityHeight > triggerY
  );
};

