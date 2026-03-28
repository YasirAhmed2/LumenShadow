import React, { useMemo } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { HazardData } from '../systems/HazardSystem';

interface SpikesProps {
  hazards: HazardData[];
}

/**
 * Spikes Renderer Component
 *
 * Tiles `hazards.png` horizontally across the HazardData bounding box 
 * instead of computing calculated SVG polygons — far simpler rendering 
 * and visually matches the asset-based art style.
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
        <View
          key={hazard.id}
          style={[
            styles.hazardZone,
            {
              left: hazard.x,
              top: hazard.y,
              width: hazard.width,
              height: hazard.height,
            },
          ]}
        >
          <Image
            source={require('../../assets/hazards.png')}
            style={styles.hazardImage}
            resizeMode="repeat"
          />
        </View>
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
  hazardImage: {
    width: '100%',
    height: '100%',
  },
});
