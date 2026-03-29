import { router, useLocalSearchParams } from "expo-router";
import React from "react";
import {
    ImageBackground,
    Pressable,
    StyleSheet,
    Text,
    View,
} from "react-native";
import Animated, {
    useAnimatedStyle,
    useSharedValue,
    withTiming,
} from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import {
    calculatePerformanceRating,
    formatElapsedTime,
} from "../systems/ScoreSystem";

const AnimatedView = Animated.createAnimatedComponent(View);

function clampNumber(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}

export default function SummaryScreen() {
  const params = useLocalSearchParams<{ timeMs?: string; deaths?: string }>();

  const parsedTimeMs = Number.parseInt(String(params.timeMs ?? "0"), 10);
  const parsedDeaths = Number.parseInt(String(params.deaths ?? "0"), 10);

  const timeMs = Number.isFinite(parsedTimeMs) ? Math.max(0, parsedTimeMs) : 0;
  const deaths = Number.isFinite(parsedDeaths) ? Math.max(0, parsedDeaths) : 0;

  const rating = calculatePerformanceRating(timeMs, deaths);
  const stars = "★".repeat(clampNumber(rating.stars, 1, 3));
  const emptyStars = "☆".repeat(3 - clampNumber(rating.stars, 1, 3));

  const opacity = useSharedValue(0);
  const translateY = useSharedValue(22);

  React.useEffect(() => {
    opacity.value = withTiming(1, { duration: 380 });
    translateY.value = withTiming(0, { duration: 420 });
  }, [opacity, translateY]);

  const cardAnimStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateY: translateY.value }],
  }));

  return (
    <ImageBackground
      source={require("../../assets/background.png")}
      style={styles.background}
      resizeMode="cover"
    >
      <View style={styles.scrim} />

      <SafeAreaView style={styles.safeArea}>
        <AnimatedView style={[styles.card, cardAnimStyle]}>
          <Text style={styles.title}>Level Complete</Text>
          <Text style={styles.subtitle}>Your run summary</Text>

          <View style={styles.metricsWrap}>
            <View style={styles.metricRow}>
              <Text style={styles.metricLabel}>Time Taken</Text>
              <Text style={styles.metricValue}>
                {formatElapsedTime(timeMs)}
              </Text>
            </View>
            <View style={styles.metricRow}>
              <Text style={styles.metricLabel}>Death Count</Text>
              <Text style={styles.metricValue}>{deaths}</Text>
            </View>
          </View>

          <View style={styles.ratingWrap}>
            <Text style={styles.ratingLabel}>Performance</Text>
            <Text style={styles.starsText}>
              {stars}
              <Text style={styles.emptyStarsText}>{emptyStars}</Text>
            </Text>
            <Text style={styles.ratingValue}>{rating.label}</Text>
          </View>

          <View style={styles.actions}>
            <Pressable
              style={[styles.button, styles.replayButton]}
              onPress={() => router.replace("/game" as never)}
            >
              <Text style={[styles.buttonText, styles.replayText]}>Replay</Text>
            </Pressable>

            <Pressable
              style={[styles.button, styles.nextButton]}
              onPress={() => router.replace("/game" as never)}
            >
              <Text style={[styles.buttonText, styles.nextText]}>
                Next Level
              </Text>
            </Pressable>
          </View>
        </AnimatedView>
      </SafeAreaView>
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  background: {
    flex: 1,
    backgroundColor: "#060A12",
  },
  scrim: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(4, 10, 18, 0.72)",
  },
  safeArea: {
    flex: 1,
    justifyContent: "center",
    paddingHorizontal: 18,
    paddingVertical: 20,
  },
  card: {
    borderRadius: 22,
    borderWidth: 1,
    borderColor: "rgba(111, 224, 211, 0.35)",
    backgroundColor: "rgba(8, 18, 30, 0.86)",
    paddingHorizontal: 18,
    paddingVertical: 20,
  },
  title: {
    color: "#E9FFF9",
    fontSize: 31,
    fontWeight: "800",
    letterSpacing: 0.8,
    textAlign: "center",
  },
  subtitle: {
    color: "#8CB7C8",
    textAlign: "center",
    marginTop: 6,
    marginBottom: 18,
    fontSize: 14,
    fontWeight: "600",
  },
  metricsWrap: {
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "rgba(111, 224, 211, 0.22)",
    backgroundColor: "rgba(14, 29, 48, 0.75)",
    paddingVertical: 6,
  },
  metricRow: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  metricLabel: {
    color: "#9FC2D1",
    fontSize: 15,
    fontWeight: "600",
  },
  metricValue: {
    color: "#F2FFFB",
    fontSize: 18,
    fontWeight: "800",
  },
  ratingWrap: {
    marginTop: 16,
    alignItems: "center",
  },
  ratingLabel: {
    color: "#8CB7C8",
    fontSize: 14,
    fontWeight: "700",
    letterSpacing: 0.4,
  },
  starsText: {
    color: "#FFD96A",
    fontSize: 34,
    marginTop: 8,
    letterSpacing: 2,
    fontWeight: "800",
  },
  emptyStarsText: {
    color: "rgba(255, 217, 106, 0.32)",
  },
  ratingValue: {
    color: "#D4FFF3",
    marginTop: 6,
    fontSize: 16,
    fontWeight: "800",
  },
  actions: {
    marginTop: 20,
    gap: 10,
  },
  button: {
    borderRadius: 12,
    minHeight: 48,
    justifyContent: "center",
    alignItems: "center",
  },
  replayButton: {
    backgroundColor: "#4FD1C5",
  },
  nextButton: {
    backgroundColor: "rgba(70, 106, 128, 0.25)",
    borderWidth: 1,
    borderColor: "rgba(159, 194, 209, 0.6)",
  },
  buttonText: {
    fontSize: 16,
    fontWeight: "800",
    letterSpacing: 0.5,
  },
  replayText: {
    color: "#04272A",
  },
  nextText: {
    color: "#DBF3FF",
  },
});
