import React from 'react';
import { Rect, G } from 'react-native-svg';
import { PlatformData } from '../systems/PlatformSystem';

interface PlatformsProps {
  platforms: PlatformData[];
  baseColor?: string;
  shadowColor?: string;
}

/**
 * Platforms Renderer Component
 * Renders an array of platform definitions efficiently.
 * 
 * We use React.memo here because iterating and rendering multiple SVG Rects 
 * would be an expensive operation if fired 60 times a second. By memoizing, 
 * React skips re-rendering platforms unless the `platforms` array reference changes 
 * (like when a shadow moves or a new level loads).
 */
export const Platforms: React.FC<PlatformsProps> = React.memo(({ 
  platforms, 
  baseColor = '#2D3748', // Neutral dark slate for physical platforms
  shadowColor = '#6B46C1' // Glowing purple accent for manipulated shadow platforms
}) => {
  return (
    <G>
      {platforms.map((platform) => (
        <Rect
          key={platform.id}
          x={platform.x}
          y={platform.y}
          width={platform.width}
          height={platform.height}
          // Style differs for generated shadows based on skills.md mechanics
          fill={platform.isShadow ? shadowColor : baseColor}
          opacity={platform.isShadow ? 0.75 : 1.0}
          rx={3} // Provide a minimal geometric rounded aesthetic
        />
      ))}
    </G>
  );
});

// Defining a display name for explicit React DevTools inspection
Platforms.displayName = 'PlatformsRenderer';
