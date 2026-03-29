import React, { useEffect } from "react";
import { Image, StyleSheet } from "react-native";
import Animated, {
    Easing,
    useAnimatedStyle,
    useSharedValue,
    withRepeat,
    withSequence,
    withTiming,
} from "react-native-reanimated";

const AnimatedImage = Animated.createAnimatedComponent(Image);

export interface PortalProps {
  x: number;
  y: number;
  width?: number;
  height?: number;
  isUnlocked?: boolean;
}

/**
 * Portal (Goal) Component
 *
 * Renders the portal using `portal or goal.png` with a layered glow halo.
 * A slow breathing scale + rotating halo opacity creates an ethereal,
 * premium feel entirely on the UI thread via Reanimated.
 */
export const Portal: React.FC<PortalProps> = ({
  x,
  y,
  width = 64,
  height = 96,
  isUnlocked = true,
}) => {
  const pulseScale = useSharedValue(1);
  const glowOpacity = useSharedValue(0.4);

  useEffect(() => {
    if (isUnlocked) {
      // Core gentle breathing
      pulseScale.value = withRepeat(
        withSequence(
          withTiming(1.1, { duration: 1400, easing: Easing.inOut(Easing.sin) }),
          withTiming(0.92, {
            duration: 1400,
            easing: Easing.inOut(Easing.sin),
          }),
        ),
        -1,
        true,
      );
      // Independent halo pulsing — offset for layered depth
      glowOpacity.value = withRepeat(
        withSequence(
          withTiming(0.9, { duration: 900, easing: Easing.inOut(Easing.ease) }),
          withTiming(0.3, { duration: 900, easing: Easing.inOut(Easing.ease) }),
        ),
        -1,
        true,
      );
    } else {
      pulseScale.value = withTiming(1, { duration: 400 });
      glowOpacity.value = withTiming(0.15, { duration: 400 });
    }
  }, [isUnlocked, pulseScale, glowOpacity]);

  // Outer large ambient halo
  const haloStyle = useAnimatedStyle(() => ({
    opacity: glowOpacity.value,
    transform: [{ scale: pulseScale.value * 1.3 }],
  }));

  // Core portal image — breathes in sync
  const coreStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pulseScale.value }],
  }));

  const haloW = width * 1.6;
  const haloH = height * 1.4;

  return (
    <Animated.View
      style={[
        styles.container,
        {
          left: x - (haloW - width) / 2,
          top: y - (haloH - height) / 2,
          width: haloW,
          height: haloH,
        },
      ]}
    >
      {/* Outer ambient halo — same image, scaled up, low opacity */}
      <AnimatedImage
        source={require("../../assets/portal or goal.png")}
        style={[styles.halo, haloStyle, { width: haloW, height: haloH }]}
        resizeMode="contain"
      />
      {/* Core portal sprite — perfectly centered over the halo */}
      <AnimatedImage
        source={require("../../assets/portal or goal.png")}
        style={[
          styles.core,
          coreStyle,
          {
            width,
            height,
            left: (haloW - width) / 2,
            top: (haloH - height) / 2,
            // Cyan portal glow
            shadowColor: isUnlocked ? "#4FD1C5" : "#4A5568",
            shadowOpacity: isUnlocked ? 0.95 : 0.2,
          },
        ]}
        resizeMode="contain"
      />
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  container: {
    position: "absolute",
  },
  halo: {
    position: "absolute",
    top: 0,
    left: 0,
  },
  core: {
    position: "absolute",
    shadowOffset: { width: 0, height: 0 },
    shadowRadius: 24,
    elevation: 22,
  },
});
