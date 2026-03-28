import React from 'react';
import { Polygon, G } from 'react-native-svg';
import { ShadowPolygon } from '../systems/ShadowSystem';

interface ShadowsProps {
  shadows: ShadowPolygon[];
  color?: string;
  opacity?: number;
}

/**
 * Shadows Renderer Component
 * Takes an array of calculated volumetric shadow polygon strings and efficiently 
 * renders them using react-native-svg.
 * 
 * We use React.memo to ensure that if the light source hasn't moved (the shadow array
 * is identical or unchanged), we skip a redundant UI render.
 */
export const Shadows: React.FC<ShadowsProps> = React.memo(({ 
  shadows,
  // Using a deep midnight blue to merge with the dark puzzle aesthetic (skills.md)
  color = '#1A202C', 
  opacity = 0.5 
}) => {
  return (
    <G id="ShadowsGroup">
      {shadows.map((shadow) => (
        <Polygon
          key={shadow.id}
          points={shadow.pointsString}
          fill={color}
          opacity={opacity}
          // The polygon naturally starts at the solid platform block and 
          // projects infinitely outward.
        />
      ))}
    </G>
  );
});

Shadows.displayName = 'ShadowsRenderer';
