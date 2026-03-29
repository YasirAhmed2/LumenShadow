import React, { useMemo } from 'react';
import { ImageBackground, StyleSheet, View } from 'react-native';
import { HazardData } from '../systems/HazardSystem';

interface SpikesProps {
  hazards: HazardData[];
}

/**
 * Spikes Renderer Component
 *
 * Uses ImageBackground with resizeMode="cover" to fill the hazard zone
 * cross-platform (iOS + Android). resizeMode="repeat" is NOT supported on iOS,
 * so we rely on cover which scales the sprite to fill the bounding box cleanly.
 *
 * React.memo ensures stable hazard zones skip reconciliation every frame.
 */
export const Spikes: React.FC<SpikesProps> = React.memo(({ hazards }) => {
  const spikeZones = useMemo(
    () => hazards.filter((h) => h.type === 'spike'),
    [hazards]
  );

  return (
    <>
      {spikeZones.map((hazard) => (
        <ImageBackground
          key={hazard.id}
          source={require('../../assets/hazards.png')}
          resizeMode="cover"        // cross-platform: works on both iOS & Android
          style={[
            styles.hazardZone,
            {
              left: hazard.x,
              top: hazard.y,
              width: hazard.width,
              height: hazard.height,
            },
          ]}
        />
      ))}
    </>
  );
});

Spikes.displayName = 'SpikesRenderer';

const styles = StyleSheet.create({
  hazardZone: {
    position: 'absolute',
    overflow: 'hidden',
    // Subtle red glow to signal danger
    shadowColor: '#FC8181',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 10,
    elevation: 8,
  },
});
