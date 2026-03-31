import { router, useLocalSearchParams } from "expo-router";
import React from "react";
import {
  ImageBackground,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { formatElapsedTime } from "../systems/ScoreSystem";

export default function GameOverScreen() {
  const params = useLocalSearchParams<{ timeMs?: string; deaths?: string }>();

  const parsedTimeMs = Number.parseInt(String(params.timeMs ?? "0"), 10);
  const parsedDeaths = Number.parseInt(String(params.deaths ?? "0"), 10);

  const timeMs = Number.isFinite(parsedTimeMs) ? Math.max(0, parsedTimeMs) : 0;
  const deaths = Number.isFinite(parsedDeaths) ? Math.max(0, parsedDeaths) : 0;

  return (
    <ImageBackground
      source={require("../../assets/background.png")}
      style={styles.background}
      resizeMode="cover"
    >
      <View style={styles.scrim} />

      <SafeAreaView style={styles.safeArea}>
        <View style={styles.card}>
          <Text style={styles.title}>Game Over</Text>
          <Text style={styles.subtitle}>You reached the death limit (3).</Text>

          <View style={styles.metricsWrap}>
            <View style={styles.metricRow}>
              <Text style={styles.metricLabel}>Survival Time</Text>
              <Text style={styles.metricValue}>{formatElapsedTime(timeMs)}</Text>
            </View>
            <View style={styles.metricRow}>
              <Text style={styles.metricLabel}>Deaths</Text>
              <Text style={styles.metricValue}>{deaths}</Text>
            </View>
          </View>

          <Pressable
            style={styles.replayButton}
            onPress={() => router.replace("/game" as never)}
          >
            <Text style={styles.replayText}>Play Again</Text>
          </Pressable>
        </View>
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
    backgroundColor: "rgba(25, 6, 10, 0.74)",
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
    borderColor: "rgba(255, 132, 148, 0.45)",
    backgroundColor: "rgba(33, 12, 19, 0.88)",
    paddingHorizontal: 18,
    paddingVertical: 20,
  },
  title: {
    color: "#FFEDEE",
    fontSize: 32,
    fontWeight: "900",
    letterSpacing: 0.8,
    textAlign: "center",
  },
  subtitle: {
    color: "#F2B8BF",
    textAlign: "center",
    marginTop: 6,
    marginBottom: 18,
    fontSize: 14,
    fontWeight: "600",
  },
  metricsWrap: {
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "rgba(255, 132, 148, 0.35)",
    backgroundColor: "rgba(54, 16, 26, 0.82)",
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
    color: "#FFC7CD",
    fontSize: 15,
    fontWeight: "600",
  },
  metricValue: {
    color: "#FFF3F4",
    fontSize: 18,
    fontWeight: "800",
  },
  replayButton: {
    marginTop: 18,
    borderRadius: 12,
    minHeight: 48,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#FF8799",
  },
  replayText: {
    color: "#3B0C15",
    fontSize: 16,
    fontWeight: "900",
    letterSpacing: 0.5,
  },
});
