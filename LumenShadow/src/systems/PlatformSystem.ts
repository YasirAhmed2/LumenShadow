/**
 * PlatformSystem
 * 
 * Manages platform data structures and provides fast, mathematical 
 * collision detection (AABB) intended to run at 60fps inside the GameLoop.
 */

export interface PlatformData {
  id: string; // Unique identifier for efficient React key mapping
  x: number;
  y: number;
  width: number;
  height: number;
  isShadow?: boolean; // Vital for the light-manipulation puzzle mechanic (skills.md)
}

/**
 * Axis-Aligned Bounding Box (AABB) Collision Detection
 * 
 * Iterates through all platforms to check if a rectangular entity (e.g. Player) 
 * overlaps with them. Can be extended to return directional collision info (top, side).
 */
export const checkPlatformCollision = (
  entityX: number,
  entityY: number,
  entityWidth: number,
  entityHeight: number,
  platforms: PlatformData[]
): PlatformData | null => {
  // Classic For-loop used instead of .find() to avoid overhead inside hot 60fps game loops
  for (let i = 0; i < platforms.length; i++) {
    const p = platforms[i];
    
    // AABB Check (Left, Right, Top, Bottom)
    if (
      entityX < p.x + p.width &&
      entityX + entityWidth > p.x &&
      entityY < p.y + p.height &&
      entityY + entityHeight > p.y
    ) {
      return p; // Hit detected
    }
  }
  
  return null; // Safe
};
