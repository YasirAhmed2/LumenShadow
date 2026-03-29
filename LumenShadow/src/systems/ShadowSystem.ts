import { PlatformData } from "./PlatformSystem";

export interface Point {
  x: number;
  y: number;
}

export interface ShadowPolygon {
  id: string; // Relates to the platform casting the shadow
  pointsString: string; // Pre-formatted SVG polygon string: "x,y x,y x,y x,y"
  points: Point[]; // Raw geometry accessible for 60fps Physics math
}

export interface ShadowCollisionConfig {
  segmentsPerShadow: number;
  thickness: number;
  maxProjectionDistance: number;
}

export const DEFAULT_SHADOW_COLLISION_CONFIG: ShadowCollisionConfig = {
  segmentsPerShadow: 5,
  thickness: 18,
  maxProjectionDistance: 760,
};

/**
 * Calculates dynamic volumetric shadows by approximating the silhouette
 * of Axis-Aligned Bounding Box (AABB) platforms based on a point-light source.
 */
export const calculateShadowPolygons = (
  lightX: number,
  lightY: number,
  platforms: PlatformData[],
  projectionLength: number = 2500, // Arbitrarily large distance mapping out of screen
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
    const distRight =
      Math.sqrt(runRight * runRight + riseRight * riseRight) || 1;

    const farRight: Point = {
      x: rightCorner.x + (runRight / distRight) * projectionLength,
      y: rightCorner.y + (riseRight / distRight) * projectionLength,
    };

    // The shadow creates a solid 4-point polygon starting at the platform face
    // and widening endlessly outwards away from the light.
    const pointsString =
      `${leftCorner.x},${leftCorner.y} ` +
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

/**
 * Converts visual shadow polygons into a chain of AABB platforms.
 * This keeps collision stable and inexpensive while preserving the
 * dynamic "light creates usable shadow surfaces" core loop.
 */
export const createShadowCollisionPlatforms = (
  shadows: ShadowPolygon[],
  config: ShadowCollisionConfig = DEFAULT_SHADOW_COLLISION_CONFIG,
): PlatformData[] => {
  const shadowPlatforms: PlatformData[] = [];

  for (let i = 0; i < shadows.length; i++) {
    const shadow = shadows[i];
    if (shadow.points.length < 4) continue;

    const nearLeft = shadow.points[0];
    const nearRight = shadow.points[1];
    const farRight = shadow.points[2];
    const farLeft = shadow.points[3];

    const nearMid = {
      x: (nearLeft.x + nearRight.x) / 2,
      y: (nearLeft.y + nearRight.y) / 2,
    };
    const farMid = {
      x: (farLeft.x + farRight.x) / 2,
      y: (farLeft.y + farRight.y) / 2,
    };

    const dx = farMid.x - nearMid.x;
    const dy = farMid.y - nearMid.y;
    const distance = Math.hypot(dx, dy) || 1;
    const clampedDistance = Math.min(distance, config.maxProjectionDistance);
    const reach = clampedDistance / distance;

    const endPoint = {
      x: nearMid.x + dx * reach,
      y: nearMid.y + dy * reach,
    };

    for (let s = 0; s < config.segmentsPerShadow; s++) {
      const t0 = s / config.segmentsPerShadow;
      const t1 = (s + 1) / config.segmentsPerShadow;

      const p0 = {
        x: nearMid.x + (endPoint.x - nearMid.x) * t0,
        y: nearMid.y + (endPoint.y - nearMid.y) * t0,
      };
      const p1 = {
        x: nearMid.x + (endPoint.x - nearMid.x) * t1,
        y: nearMid.y + (endPoint.y - nearMid.y) * t1,
      };

      const x = Math.min(p0.x, p1.x) - 12;
      const y = Math.min(p0.y, p1.y) - config.thickness / 2;
      const width = Math.max(24, Math.abs(p1.x - p0.x) + 24);
      const height = Math.max(
        config.thickness,
        Math.abs(p1.y - p0.y) + config.thickness,
      );

      shadowPlatforms.push({
        id: `${shadow.id}-segment-${s}`,
        x,
        y,
        width,
        height,
        isShadow: true,
      });
    }
  }

  return shadowPlatforms;
};
