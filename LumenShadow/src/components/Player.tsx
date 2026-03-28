import React from 'react';
import { Image, StyleSheet } from 'react-native';
import Animated, { useAnimatedStyle, SharedValue } from 'react-native-reanimated';

const AnimatedImage = Animated.createAnimatedComponent(Image);

interface PlayerProps {
  x: SharedValue<number>;
  y: SharedValue<number>;
  width?: number;
  height?: number;
}

/**
 * Player Component
 *
 * Renders the player using the high-res player.png asset.
 * Position is driven directly by SharedValues from the physics loop
 * via useAnimatedStyle, ensuring zero-overhead 60fps movement on the UI thread.
 */
export const Player: React.FC<PlayerProps> = ({
  x,
  y,
  width = 46,
  height = 64,
}) => {
  const animatedStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: x.value },
      { translateY: y.value },
    ],
  }));

  return (
    <AnimatedImage
      source={require('../../assets/player.png')}
      style={[
        styles.player,
        animatedStyle,
        { width, height },
      ]}
      resizeMode="contain"
    />
  );
};

const styles = StyleSheet.create({
  player: {
    position: 'absolute',
    top: 0,
    left: 0,
  },
});

/**
 * Player Physics & Movement Logic
 * Decoupled from React — safe to call 60x/s inside the GameLoop.
 */
export const calculatePlayerPhysics = (
  currentX: number,
  currentY: number,
  velocityY: number,
  deltaTimeMs: number,
  groundLevel: number,
  jumpRequested: boolean = false
) => {
  const dt = deltaTimeMs / 1000;
  const GRAVITY = 1500;
  const JUMP_VELOCITY = -600;

  let newVy = velocityY;
  if (jumpRequested && currentY >= groundLevel) {
    newVy = JUMP_VELOCITY;
  }
  newVy += GRAVITY * dt;

  const newX = currentX;
  let newY = currentY + newVy * dt;
  if (newY >= groundLevel) {
    newY = groundLevel;
    newVy = 0;
  }

  return { x: newX, y: newY, vy: newVy };
};
