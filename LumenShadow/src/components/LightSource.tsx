import React from 'react';
import { Image, StyleSheet } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  runOnJS,
  withSpring,
} from 'react-native-reanimated';

const AnimatedImage = Animated.createAnimatedComponent(Image);

interface LightSourceProps {
  initialX: number;
  initialY: number;
  radius?: number;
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
  onPositionChange,
}) => {
  const x = useSharedValue(initialX);
  const y = useSharedValue(initialY);
  const contextX = useSharedValue(0);
  const contextY = useSharedValue(0);
  const isDragging = useSharedValue(false);

  const panGesture = Gesture.Pan()
    .onStart(() => {
      isDragging.value = true;
      contextX.value = x.value;
      contextY.value = y.value;
    })
    .onUpdate((event) => {
      x.value = contextX.value + event.translationX;
      y.value = contextY.value + event.translationY;
      if (onPositionChange) {
        runOnJS(onPositionChange)(x.value, y.value);
      }
    })
    .onEnd(() => {
      isDragging.value = false;
    });

  // Outer ambient halo — large, soft, opacity-animated
  const haloStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: x.value - radius * 1.6 },
      { translateY: y.value - radius * 1.6 },
    ],
    opacity: withSpring(isDragging.value ? 0.85 : 0.5, { damping: 14, stiffness: 180 }),
  }));

  // Core orb — scales on press for tactile feedback
  const orbStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: x.value - radius },
      { translateY: y.value - radius },
      { scale: withSpring(isDragging.value ? 1.18 : 1.0, { damping: 10, stiffness: 220 }) },
    ],
  }));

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
          source={require('../../assets/light orb.png')}
          style={[
            styles.halo,
            haloStyle,
            { width: haloSize, height: haloSize, borderRadius: haloSize / 2 },
          ]}
          resizeMode="contain"
        />
        {/* Core interactive orb */}
        <AnimatedImage
          source={require('../../assets/light orb.png')}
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
    position: 'absolute',
    top: 0,
    left: 0,
    shadowColor: '#FCD34D',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.7,
    shadowRadius: 30,
  },
  orb: {
    position: 'absolute',
    top: 0,
    left: 0,
    shadowColor: '#FFFBEB',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.95,
    shadowRadius: 18,
    elevation: 18,
  },
});
