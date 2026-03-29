import React from "react";
import { StyleSheet, View } from "react-native";
import { FxParticle } from "../systems/FeedbackSystem";

interface ParticlesProps {
  particles: FxParticle[];
}

export const Particles: React.FC<ParticlesProps> = React.memo(
  ({ particles }) => {
    return (
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        {particles.map((p) => {
          const lifeProgress = Math.max(0, Math.min(1, 1 - p.ageMs / p.lifeMs));
          return (
            <View
              key={p.id}
              style={[
                styles.particle,
                {
                  left: p.x,
                  top: p.y,
                  width: p.size,
                  height: p.size,
                  borderRadius: p.size / 2,
                  opacity: lifeProgress,
                  backgroundColor: p.color,
                },
              ]}
            />
          );
        })}
      </View>
    );
  },
);

Particles.displayName = "Particles";

const styles = StyleSheet.create({
  particle: {
    position: "absolute",
  },
});
