import { PlatformData } from './PlatformSystem';

export interface Point {
  x: number;
  y: number;
}

export interface ShadowPolygon {
  id: string; // Relates to the platform casting the shadow
  pointsString: string; // Pre-formatted SVG polygon string: "x,y x,y x,y x,y"
  points: Point[]; // Raw geometry accessible for 60fps Physics math
}

/**
 * Calculates dynamic volumetric shadows by approximating the silhouette 
 * of Axis-Aligned Bounding Box (AABB) platforms based on a point-light source.
 */
export const calculateShadowPolygons = (
  lightX: number,
  lightY: number,
  platforms: PlatformData[],
  projectionLength: number = 2500 // Arbitrarily large distance mapping out of screen
): ShadowPolygon[] => {
  const shadows: ShadowPolygon[] = [];

  for (let i = 0; i < platforms.length; i++) {
    const p = platforms[i];
    
    // Ignore casting shadows from other dynamic shadow platforms if they exist
    if (p.isShadow) continue;

    // Define the 4 corners of the AABB Platform
    const corners: Point[] = [
      { x: p.x, y: p.y },
      { x: p.x + p.width, y: p.y },
      { x: p.x, y: p.y + p.height },
      { x: p.x + p.width, y: p.y + p.height },
    ];

    // Determine the center to use as an angular baseline reference
    const centerX = p.x + p.width / 2;
    const centerY = p.y + p.height / 2;
    const baseAngle = Math.atan2(centerY - lightY, centerX - lightX);

    // We only need the TWO most extreme corners (silhouettes) to project.
    // We find them by calculating the largest angular difference from the center line.
    let minDiff = Infinity;
    let maxDiff = -Infinity;
    let leftCorner = corners[0];
    let rightCorner = corners[0];

    for (const corner of corners) {
      const angle = Math.atan2(corner.y - lightY, corner.x - lightX);
      
      // Normalize angle difference tightly to [-PI, PI] to prevent wrap-around bugs
      let diff = angle - baseAngle;
      while (diff <= -Math.PI) diff += Math.PI * 2;
      while (diff > Math.PI) diff -= Math.PI * 2;

      if (diff < minDiff) {
        minDiff = diff;
        leftCorner = corner;
      }
      if (diff > maxDiff) {
        maxDiff = diff;
        rightCorner = corner;
      }
    }

    // Now simply project those two extreme corners endlessly outward.
    const runLeft = leftCorner.x - lightX;
    const riseLeft = leftCorner.y - lightY;
    const distLeft = Math.sqrt(runLeft * runLeft + riseLeft * riseLeft) || 1;
    
    const farLeft: Point = {
      x: leftCorner.x + (runLeft / distLeft) * projectionLength,
      y: leftCorner.y + (riseLeft / distLeft) * projectionLength,
    };

    const runRight = rightCorner.x - lightX;
    const riseRight = rightCorner.y - lightY;
    const distRight = Math.sqrt(runRight * runRight + riseRight * riseRight) || 1;

    const farRight: Point = {
      x: rightCorner.x + (runRight / distRight) * projectionLength,
      y: rightCorner.y + (riseRight / distRight) * projectionLength,
    };

    // The shadow creates a solid 4-point polygon starting at the platform face
    // and widening endlessly outwards away from the light.
    const pointsString = `${leftCorner.x},${leftCorner.y} ` +
                         `${rightCorner.x},${rightCorner.y} ` +
                         `${farRight.x},${farRight.y} ` +
                         `${farLeft.x},${farLeft.y}`;

    shadows.push({
      id: `shadow-cast-${p.id}`,
      pointsString: pointsString,
      points: [leftCorner, rightCorner, farRight, farLeft],
    });
  }

  return shadows;
};
