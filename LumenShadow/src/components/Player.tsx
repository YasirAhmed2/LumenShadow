import React from "react";
import { Image, StyleSheet } from "react-native";
import Animated, {
    Extrapolation,
    SharedValue,
    interpolate,
    useAnimatedStyle,
} from "react-native-reanimated";

const AnimatedImage = Animated.createAnimatedComponent(Image);

interface PlayerProps {
  x: SharedValue<number>;
  y: SharedValue<number>;
  bounce: SharedValue<number>;
  facing: SharedValue<number>;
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
  bounce,
  facing,
  width = 46,
  height = 64,
}) => {
  const animatedStyle = useAnimatedStyle(() => {
    const squashY = interpolate(
      bounce.value,
      [0, 1],
      [1, 0.9],
      Extrapolation.CLAMP,
    );
    const stretchX = interpolate(
      bounce.value,
      [0, 1],
      [1, 1.08],
      Extrapolation.CLAMP,
    );
    const tilt = interpolate(
      bounce.value,
      [0, 1],
      [0, -3],
      Extrapolation.CLAMP,
    );

    return {
      transform: [
        { translateX: x.value },
        { translateY: y.value },
        { scaleX: stretchX * (facing.value >= 0 ? 1 : -1) },
        { scaleY: squashY },
        { rotateZ: `${tilt}deg` },
      ],
    };
  });

  return (
    <AnimatedImage
      source={require("../../assets/player.png")}
      style={[styles.player, animatedStyle, { width, height }]}
      resizeMode="contain"
    />
  );
};

const styles = StyleSheet.create({
  player: {
    position: "absolute",
    top: 0,
    left: 0,
  },
});
