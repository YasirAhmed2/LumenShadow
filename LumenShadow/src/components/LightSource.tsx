import React from "react";
import { Image, StyleSheet } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
    Extrapolation,
    SharedValue,
    interpolate,
    runOnJS,
    useAnimatedStyle,
    useSharedValue,
    withSpring,
    withTiming,
} from "react-native-reanimated";

const AnimatedImage = Animated.createAnimatedComponent(Image);

interface LightSourceProps {
  initialX: number;
  initialY: number;
  radius?: number;
  minX?: number;
  maxX?: number;
  minY?: number;
  maxY?: number;
  cameraX?: SharedValue<number>;
  onPositionChange?: (x: number, y: number) => void;
}

/**
 * LightSource Component
 *
 * Draggable light orb rendered with `light orb.png`.
 * Uses a dual-layer halo + core approach for a premium ambient glow.
 * Gesture and animations run entirely on the UI thread.
 */
export const LightSource: React.FC<LightSourceProps> = ({
  initialX,
  initialY,
  radius = 36,
  minX = 0,
  maxX = Number.POSITIVE_INFINITY,
  minY = 0,
  maxY = Number.POSITIVE_INFINITY,
  cameraX,
  onPositionChange,
}) => {
  const worldX = useSharedValue(initialX);
  const worldY = useSharedValue(initialY);
  const contextX = useSharedValue(0);
  const contextY = useSharedValue(0);
  const isDragging = useSharedValue(false);
  const pulse = useSharedValue(0);

  const clamp = (value: number, low: number, high: number) => {
    'worklet';
    return Math.max(low, Math.min(high, value));
  };

  const toCameraSpaceX = (x: number) => {
    'worklet';
    return x - (cameraX?.value ?? 0);
  };

  const panGesture = Gesture.Pan()
    .onStart(() => {
      isDragging.value = true;
      contextX.value = worldX.value;
      contextY.value = worldY.value;
      pulse.value = withTiming(1, { duration: 130 });
    })
    .onUpdate((event) => {
      const nextX = clamp(contextX.value + event.translationX, minX, maxX);
      const nextY = clamp(contextY.value + event.translationY, minY, maxY);

      worldX.value = withTiming(nextX, { duration: 90 });
      worldY.value = withTiming(nextY, { duration: 90 });

      if (onPositionChange) {
        runOnJS(onPositionChange)(nextX, nextY);
      }
    })
    .onEnd(() => {
      isDragging.value = false;
      pulse.value = withTiming(0, { duration: 220 });
    });

  // Outer ambient halo — large, soft, opacity-animated
  const haloStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: toCameraSpaceX(worldX.value) - radius * 1.6 },
      { translateY: worldY.value - radius * 1.6 },
    ],
    opacity: withSpring(isDragging.value ? 0.92 : 0.52, {
      damping: 14,
      stiffness: 180,
    }),
  }));

  // Core orb — scales on press for tactile feedback
  const orbStyle = useAnimatedStyle(() => {
    const pulseScale = interpolate(
      pulse.value,
      [0, 1],
      [1, 1.12],
      Extrapolation.CLAMP,
    );

    return {
      transform: [
        { translateX: toCameraSpaceX(worldX.value) - radius },
        { translateY: worldY.value - radius },
        {
          scale: withSpring(isDragging.value ? 1.2 : pulseScale, {
            damping: 10,
            stiffness: 220,
          }),
        },
      ],
    };
  });

  const haloSize = radius * 3.2;
  const orbSize = radius * 2;

  return (
    <GestureDetector gesture={panGesture}>
      {/*
        The outer Animated.View must NOT have pointerEvents="box-none"
        so the GestureDetector can receive touch events properly.
      */}
      <Animated.View style={styles.gestureArea}>
        {/* Outer ambient glow halo */}
        <AnimatedImage
          source={require("../../assets/light orb.png")}
          style={[
            styles.halo,
            haloStyle,
            { width: haloSize, height: haloSize, borderRadius: haloSize / 2 },
          ]}
          resizeMode="contain"
        />
        {/* Core interactive orb */}
        <AnimatedImage
          source={require("../../assets/light orb.png")}
          style={[
            styles.orb,
            orbStyle,
            { width: orbSize, height: orbSize, borderRadius: orbSize / 2 },
          ]}
          resizeMode="contain"
        />
      </Animated.View>
    </GestureDetector>
  );
};

const styles = StyleSheet.create({
  // Full-screen invisible area so gestures are registered everywhere — the images themselves
  // are positioned absolutely within this container using translateX/Y
  gestureArea: {
    ...StyleSheet.absoluteFillObject,
  },
  halo: {
    position: "absolute",
    top: 0,
    left: 0,
    shadowColor: "#FCD34D",
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.7,
    shadowRadius: 30,
  },
  orb: {
    position: "absolute",
    top: 0,
    left: 0,
    shadowColor: "#FFFBEB",
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.95,
    shadowRadius: 18,
    elevation: 18,
  },
});
