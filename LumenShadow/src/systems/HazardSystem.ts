import { checkTriggerOverlap } from './PhysicsSystem';

export interface HazardData {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  type: 'spike' | 'laser'; // Extensible for future hazard types
}

/**
 * System handling static and dynamic hazards.
 * Efficiently computes player overlap against all hazard AABBs.
 */
export const checkHazardCollision = (
  playerX: number,
  playerY: number,
  playerWidth: number,
  playerHeight: number,
  hazards: HazardData[]
): HazardData | null => {
  // We use a "strict" inside-hitbox for the player to ensure fairness.
  // Games often shrink the fatal hitbox by a few pixels so players don't 
  // feel cheated if they visually just scrape past a spike perfectly.
  const hitboxLeniency = 4;
  
  const hitX = playerX + hitboxLeniency;
  const hitY = playerY + hitboxLeniency;
  const hitW = Math.max(1, playerWidth - hitboxLeniency * 2);
  const hitH = Math.max(1, playerHeight - hitboxLeniency * 2);

  const hitRight = hitX + hitW;
  const hitBottom = hitY + hitH;

  // Fast for-loop iteration to maintain 60FPS
  for (let i = 0; i < hazards.length; i++) {
    const hazard = hazards[i];
    const hazardRight = hazard.x + hazard.width;
    const hazardBottom = hazard.y + hazard.height;

    const overlapX = Math.min(hitRight, hazardRight) - Math.max(hitX, hazard.x);
    const overlapY =
      Math.min(hitBottom, hazardBottom) - Math.max(hitY, hazard.y);

    if (overlapX <= 0 || overlapY <= 0) {
      continue;
    }

    // Requires meaningful penetration into the spike zone to avoid unfair deaths.
    const minRequiredHorizontalOverlap = Math.min(hitW, hazard.width) * 0.28;
    const lowerBodyContact = hitBottom >= hazard.y + hazard.height * 0.55;

    if (overlapX < minRequiredHorizontalOverlap || !lowerBodyContact) {
      continue;
    }

    if (
      checkTriggerOverlap(
        hitX,
        hitY,
        hitW,
        hitH,
        hazard.x,
        hazard.y,
        hazard.width,
        hazard.height
      )
    ) {
      return hazard; // Returns the exact hazard struck to trigger the level reset!
    }
  }

  return null; // Safe!
};
