import { router } from "expo-router";
import React, { useEffect, useMemo, useRef, useState } from "react";
import {
    ImageBackground,
    StyleSheet,
    Text,
    useWindowDimensions,
    View,
} from "react-native";
import Animated, {
    useAnimatedStyle,
    useSharedValue,
    withTiming,
} from "react-native-reanimated";
import Svg from "react-native-svg";

// Systems
import { useGameLoop } from "../systems/GameLoop";
import { checkHazardCollision, HazardData } from "../systems/HazardSystem";
import {
    checkTriggerOverlap,
    RigidBody,
    updatePhysicsAndCollisions,
} from "../systems/PhysicsSystem";
import { PlatformData } from "../systems/PlatformSystem";
import {
    formatElapsedTime,
    getDisplayedElapsedMs,
    useScoreSystem,
} from "../systems/ScoreSystem";
import {
    calculateShadowPolygons,
    ShadowPolygon,
} from "../systems/ShadowSystem";

// Components
import { LightSource } from "../components/LightSource";
import { Platforms } from "../components/Platforms";
import { Player } from "../components/Player";
import { Portal } from "../components/Portal";
import { Shadows } from "../components/Shadows";
import { Spikes } from "../components/Spikes";

// ─── Constants ───────────────────────────────────────────────────────────────
const PLAYER_W = 46;
const PLAYER_H = 64;
const INITIAL_PLAYER: RigidBody = {
  x: 50,
  y: 150,
  width: PLAYER_W,
  height: PLAYER_H,
  vx: 0,
  vy: 0,
  isGrounded: false,
};

// ─── Overlay Component ───────────────────────────────────────────────────────
const GameOverlay: React.FC<{
  label: string;
  color: string;
  visible: boolean;
}> = ({ label, color, visible }) => {
  const opacity = useSharedValue(0);

  React.useEffect(() => {
    opacity.value = withTiming(visible ? 1 : 0, { duration: 350 });
  }, [visible, opacity]);

  const animStyle = useAnimatedStyle(() => ({ opacity: opacity.value }));

  return (
    <Animated.View
      style={[styles.overlay, { backgroundColor: color }, animStyle]}
      pointerEvents="none"
    >
      <Text style={styles.overlayText}>{label}</Text>
    </Animated.View>
  );
};

// ─── Main Screen ──────────────────────────────────────────────────────────────
export const GameScreen: React.FC = () => {
  const { width, height } = useWindowDimensions();

  // 1. SAFE BOOT GUARD
  // Fixes "Invalid Constraints" crash. On many devices, dimensions start at 0.
  // We wait for the first valid layout before initializing physics/platforms.
  const isReady = width > 0 && height > 0;

  // 2. Dynamic Level Initialization
  // We use useMemo to recalculate platform positions only when dimensions change.
  // This replaces the stale 'useRef' that was causing the crash.
  const platforms = useMemo<PlatformData[]>(() => {
    if (!isReady) return [];
    return [
      { id: "floor", x: 0, y: height - 100, width: width, height: 100 },
      { id: "wallLeft", x: -50, y: 0, width: 50, height: height },
      { id: "wallRight", x: width, y: 0, width: 50, height: height },
      {
        id: "midPlat",
        x: width / 2 - 60,
        y: height - 270,
        width: 120,
        height: 22,
      },
      {
        id: "highPlat",
        x: width - 160,
        y: height - 430,
        width: 120,
        height: 22,
      },
      { id: "leftPlat", x: 40, y: height - 340, width: 100, height: 22 },
    ];
  }, [isReady, width, height]);

  const hazards = useMemo<HazardData[]>(() => {
    if (!isReady) return [];
    return [
      {
        id: "spikePit",
        x: width / 2 - 110,
        y: height - 122,
        width: 220,
        height: 22,
        type: "spike",
      },
    ];
  }, [isReady, width, height]);

  const goalPortal = useMemo(() => {
    if (!isReady) return { x: 0, y: 0, width: 0, height: 0 };
    return { x: width - 90, y: height - 530, width: 64, height: 96 };
  }, [isReady, width, height]);

  // 3. Game State & Bindings
  const playerX = useSharedValue(INITIAL_PLAYER.x);
  const playerY = useSharedValue(INITIAL_PLAYER.y);
  const playerState = useRef<RigidBody>({ ...INITIAL_PLAYER });
  const lightPosition = useRef({ x: width / 2 || 150, y: 160 });
  const jumpRequested = useRef(false);

  const [shadows, setShadows] = useState<ShadowPolygon[]>([]);
  const [gameState, setGameState] = useState<
    "playing" | "gameover" | "victory"
  >("playing");
  const {
    scoreState,
    tick: tickScore,
    registerDeath,
    markLevelComplete,
    getCurrentScoreState,
  } = useScoreSystem();
  const summaryNavigateTimeoutRef = useRef<ReturnType<
    typeof setTimeout
  > | null>(null);

  useEffect(() => {
    return () => {
      if (summaryNavigateTimeoutRef.current) {
        clearTimeout(summaryNavigateTimeoutRef.current);
      }
    };
  }, []);

  // 4. Game Loop Orchestrator
  useGameLoop(
    (dt) => {
      if (!isReady || gameState !== "playing") return;

      tickScore(dt);

      // A. Shadows Generation
      const generatedShadows = calculateShadowPolygons(
        lightPosition.current.x,
        lightPosition.current.y,
        platforms,
        2500,
      );
      setShadows(generatedShadows);

      // B. Physics Step
      const next = updatePhysicsAndCollisions(
        playerState.current,
        platforms,
        generatedShadows,
        dt,
        jumpRequested.current,
      );
      jumpRequested.current = false;

      // C. Death/Hazard Check
      if (
        checkHazardCollision(next.x, next.y, next.width, next.height, hazards)
      ) {
        registerDeath();
        setGameState("gameover");
        setTimeout(() => {
          playerState.current = { ...INITIAL_PLAYER };
          playerX.value = INITIAL_PLAYER.x;
          playerY.value = INITIAL_PLAYER.y;
          setGameState("playing");
        }, 800);
        return;
      }

      // D. Victory Check
      if (
        checkTriggerOverlap(
          next.x,
          next.y,
          next.width,
          next.height,
          goalPortal.x,
          goalPortal.y,
          goalPortal.width,
          goalPortal.height,
        )
      ) {
        const finalScore = getCurrentScoreState();
        markLevelComplete();
        setGameState("victory");

        // Let the victory overlay breathe briefly before transitioning.
        if (!summaryNavigateTimeoutRef.current) {
          summaryNavigateTimeoutRef.current = setTimeout(() => {
            router.push({
              pathname: "/summary" as never,
              params: {
                timeMs: String(Math.round(getDisplayedElapsedMs(finalScore))),
                deaths: String(finalScore.deaths),
              },
            } as never);
          }, 700);
        }
        return;
      }

      // E. Sync State
      playerState.current = next;
      playerX.value = next.x;
      playerY.value = next.y;
    },
    isReady && gameState === "playing",
  );

  // Waiting for dimensions to settle
  if (!isReady) {
    return <View style={styles.root} />;
  }

  return (
    <View style={styles.root}>
      {/* Background */}
      <ImageBackground
        source={require("../../assets/background.png")}
        style={StyleSheet.absoluteFill}
        resizeMode="cover"
      />

      {/* Layer 1: SVG Shadows & Platforms */}
      <View
        style={styles.canvas}
        onTouchStart={() => {
          if (gameState === "playing") jumpRequested.current = true;
        }}
      >
        <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
          <Shadows shadows={shadows} />
          <Platforms platforms={platforms} />
        </Svg>
      </View>

      {/* Layer 2: Sprites — pointerEvents in style (RN 0.76+) */}
      <View style={[StyleSheet.absoluteFill, { pointerEvents: "none" }]}>
        <Spikes hazards={hazards} />
        <Player x={playerX} y={playerY} width={PLAYER_W} height={PLAYER_H} />
      </View>

      {/* Layer 3: HUD & Interactivity */}
      <View style={[StyleSheet.absoluteFill, { pointerEvents: "box-none" }]}>
        <View style={styles.scoreHud}>
          <Text style={styles.scoreText}>
            Time: {formatElapsedTime(getDisplayedElapsedMs(scoreState))}
          </Text>
          <Text style={styles.scoreText}>Deaths: {scoreState.deaths}</Text>
        </View>

        <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
          <Portal
            x={goalPortal.x}
            y={goalPortal.y}
            width={goalPortal.width}
            height={goalPortal.height}
            isUnlocked={true}
          />

          <LightSource
            initialX={width / 2}
            initialY={160}
            radius={36}
            onPositionChange={(x, y) => {
              lightPosition.current = { x, y };
            }}
          />
        </View>
      </View>

      {/* Overlays */}
      <GameOverlay
        label="💀  You Died"
        color="rgba(120,0,0,0.55)"
        visible={gameState === "gameover"}
      />
      <GameOverlay
        label="✨  Level Complete!"
        color="rgba(0,80,80,0.60)"
        visible={gameState === "victory"}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: "#080811",
  },
  canvas: {
    ...StyleSheet.absoluteFillObject,
    overflow: "hidden",
  },
  scoreHud: {
    position: "absolute",
    top: 22,
    left: 16,
    zIndex: 5,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: "rgba(3, 12, 24, 0.62)",
    borderWidth: 1,
    borderColor: "rgba(79, 209, 197, 0.35)",
  },
  scoreText: {
    color: "#D8FFF9",
    fontSize: 14,
    fontWeight: "700",
    letterSpacing: 0.3,
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: "center",
    alignItems: "center",
  },
  overlayText: {
    color: "#FFFFFF",
    fontSize: 34,
    fontWeight: "700",
    letterSpacing: 1.5,
    textShadowColor: "rgba(0,0,0,0.8)",
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 12,
  },
});
