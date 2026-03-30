import { router } from "expo-router";
import React, { useEffect, useMemo, useRef, useState } from "react";
import {
    ImageBackground,
    Platform,
    Pressable,
    StyleSheet,
    Text,
    useWindowDimensions,
    View,
} from "react-native";
import Animated, {
    useAnimatedStyle,
    useSharedValue,
    withSequence,
    withTiming,
} from "react-native-reanimated";
import Svg from "react-native-svg";

import { LightSource } from "../components/LightSource";
import { Particles } from "../components/Particles";
import { Platforms } from "../components/Platforms";
import { Player } from "../components/Player";
import { Portal } from "../components/Portal";
import { Shadows } from "../components/Shadows";
import { Spikes } from "../components/Spikes";
import {
    FxParticle,
    getShakeOffset,
    spawnAmbientAroundLight,
    spawnBurst,
    updateParticles,
} from "../systems/FeedbackSystem";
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
    createShadowCollisionPlatforms,
    ShadowPolygon,
} from "../systems/ShadowSystem";

const PLAYER_W = 46;
const PLAYER_H = 64;
const AUTO_RUN_SPEED = 188;
const CAMERA_LERP = 0.11;
const PARTICLE_SYNC_MS = 34;
const AMBIENT_PARTICLE_INTERVAL_MS = 95;

const isJumpKey = (value: string): boolean => {
  const normalized = value.toLowerCase();
  return (
    normalized === "space" ||
    normalized === " " ||
    normalized === "arrowup" ||
    normalized === "keyw" ||
    normalized === "w"
  );
};

const GameOverlay: React.FC<{
  label: string;
  color: string;
  visible: boolean;
}> = ({ label, color, visible }) => {
  const opacity = useSharedValue(0);

  React.useEffect(() => {
    opacity.value = withTiming(visible ? 1 : 0, { duration: 280 });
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

export const GameScreen: React.FC = () => {
  const { width, height } = useWindowDimensions();
  const isReady = width > 0 && height > 0;
  const isMobile = Platform.OS !== "web";

  const levelWidth = useMemo(() => Math.max(width * 2.7, 2200), [width]);

  const platforms = useMemo<PlatformData[]>(() => {
    if (!isReady) return [];

    return [
      { id: "floor", x: 0, y: height - 100, width: levelWidth, height: 100 },
      { id: "wallLeft", x: -80, y: 0, width: 80, height },
      { id: "wallRight", x: levelWidth, y: 0, width: 90, height },
      { id: "midA", x: 350, y: height - 245, width: 180, height: 24 },
      { id: "midB", x: 760, y: height - 360, width: 160, height: 24 },
      { id: "midC", x: 1160, y: height - 290, width: 180, height: 24 },
      { id: "midD", x: 1560, y: height - 430, width: 180, height: 24 },
    ];
  }, [height, isReady, levelWidth]);

  const hazards = useMemo<HazardData[]>(() => {
    if (!isReady) return [];

    return [
      {
        id: "spike-1",
        x: 720,
        y: height - 122,
        width: 170,
        height: 22,
        type: "spike",
      },
      {
        id: "spike-2",
        x: 1460,
        y: height - 122,
        width: 170,
        height: 22,
        type: "spike",
      },
    ];
  }, [height, isReady]);

  const goalPortal = useMemo(() => {
    if (!isReady) return { x: 0, y: 0, width: 0, height: 0 };
    return {
      x: levelWidth - 180,
      y: height - 520,
      width: 64,
      height: 96,
    };
  }, [height, isReady, levelWidth]);

  const playerX = useSharedValue(80);
  const playerY = useSharedValue(height - 220);
  const playerBounce = useSharedValue(0);
  const playerFacing = useSharedValue(1);
  const cameraX = useSharedValue(0);

  const initialPlayer = useMemo<RigidBody>(
    () => ({
      x: 80,
      y: height - 220,
      width: PLAYER_W,
      height: PLAYER_H,
      vx: AUTO_RUN_SPEED,
      vy: 0,
      isGrounded: false,
    }),
    [height],
  );

  const playerState = useRef<RigidBody>({ ...initialPlayer });
  const lightPosition = useRef({ x: width * 0.34 || 220, y: 170 });
  const jumpRequested = useRef(false);

  const [shadows, setShadows] = useState<ShadowPolygon[]>([]);
  const [shadowCollisionPlatforms, setShadowCollisionPlatforms] = useState<
    PlatformData[]
  >([]);
  const [particles, setParticles] = useState<FxParticle[]>([]);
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
  const particleSyncAccumulatorRef = useRef(0);
  const ambientParticleAccumulatorRef = useRef(0);
  const particlesRef = useRef<FxParticle[]>([]);
  const cameraXRef = useRef(0);
  const shakeStateRef = useRef({ elapsedMs: 0, durationMs: 0, amplitude: 0 });

  const requestJump = React.useCallback(() => {
    if (gameState !== "playing") return;
    jumpRequested.current = true;
  }, [gameState]);

  useEffect(() => {
    playerX.value = initialPlayer.x;
    playerY.value = initialPlayer.y;
    playerState.current = { ...initialPlayer };
    lightPosition.current = { x: width * 0.34 || 220, y: 170 };
  }, [initialPlayer, playerX, playerY, width]);

  useEffect(() => {
    return () => {
      if (summaryNavigateTimeoutRef.current) {
        clearTimeout(summaryNavigateTimeoutRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (Platform.OS !== "web") return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.repeat) return;

      if (isJumpKey(event.code) || isJumpKey(event.key)) {
        event.preventDefault();
        requestJump();
      }
    };

    window.addEventListener("keydown", handleKeyDown, { passive: false });
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [requestJump]);

  const worldAnimStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: -cameraX.value }],
  }));

  useGameLoop(
    (dt) => {
      if (!isReady || gameState !== "playing") return;

      tickScore(dt);

      const generatedShadows = calculateShadowPolygons(
        lightPosition.current.x,
        lightPosition.current.y,
        platforms,
        2400,
      );
      const generatedShadowPlatforms =
        createShadowCollisionPlatforms(generatedShadows);
      const allCollisionPlatforms = [...platforms, ...generatedShadowPlatforms];

      setShadows(generatedShadows);
      setShadowCollisionPlatforms(generatedShadowPlatforms);

      const next = updatePhysicsAndCollisions(
        playerState.current,
        allCollisionPlatforms,
        dt,
        jumpRequested.current,
      );
      jumpRequested.current = false;

      if (next.hitWallDirection) {
        next.vx = next.hitWallDirection > 0 ? -AUTO_RUN_SPEED : AUTO_RUN_SPEED;
        playerFacing.value = next.vx >= 0 ? 1 : -1;
      }

      if (next.justLanded) {
        playerBounce.value = withSequence(
          withTiming(1, { duration: 90 }),
          withTiming(0, { duration: 160 }),
        );

        particlesRef.current = [
          ...particlesRef.current,
          ...spawnBurst(
            next.x + next.width / 2,
            next.y + next.height,
            9,
            "rgba(171, 255, 239, 0.92)",
            95,
          ),
        ];
      }

      if (
        checkHazardCollision(next.x, next.y, next.width, next.height, hazards)
      ) {
        registerDeath();
        setGameState("gameover");

        shakeStateRef.current = {
          elapsedMs: 0,
          durationMs: 420,
          amplitude: 16,
        };
        particlesRef.current = [
          ...particlesRef.current,
          ...spawnBurst(
            next.x + next.width / 2,
            next.y + next.height / 2,
            14,
            "rgba(255, 136, 120, 0.9)",
            150,
          ),
        ];

        setTimeout(() => {
          playerState.current = {
            ...initialPlayer,
            vx: playerFacing.value >= 0 ? AUTO_RUN_SPEED : -AUTO_RUN_SPEED,
          };
          playerX.value = playerState.current.x;
          playerY.value = playerState.current.y;
          setGameState("playing");
        }, 850);
        return;
      }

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

        if (!summaryNavigateTimeoutRef.current) {
          summaryNavigateTimeoutRef.current = setTimeout(() => {
            router.push({
              pathname: "/summary" as never,
              params: {
                timeMs: String(Math.round(getDisplayedElapsedMs(finalScore))),
                deaths: String(finalScore.deaths),
              },
            } as never);
          }, 820);
        }
        return;
      }

      playerState.current = next;
      playerX.value = next.x;
      playerY.value = next.y;

      const targetCamera = Math.max(
        0,
        Math.min(levelWidth - width, next.x - width * 0.34),
      );
      cameraXRef.current += (targetCamera - cameraXRef.current) * CAMERA_LERP;

      if (shakeStateRef.current.elapsedMs < shakeStateRef.current.durationMs) {
        shakeStateRef.current.elapsedMs += dt;
      }

      const shakeOffset = getShakeOffset(
        shakeStateRef.current.elapsedMs,
        shakeStateRef.current.durationMs,
        shakeStateRef.current.amplitude,
      );

      cameraX.value = cameraXRef.current + shakeOffset;

      ambientParticleAccumulatorRef.current += dt;
      if (
        ambientParticleAccumulatorRef.current >= AMBIENT_PARTICLE_INTERVAL_MS
      ) {
        ambientParticleAccumulatorRef.current = 0;
        particlesRef.current.push(
          spawnAmbientAroundLight(
            lightPosition.current.x,
            lightPosition.current.y,
          ),
        );
      }

      particlesRef.current = updateParticles(particlesRef.current, dt);

      particleSyncAccumulatorRef.current += dt;
      if (particleSyncAccumulatorRef.current >= PARTICLE_SYNC_MS) {
        particleSyncAccumulatorRef.current = 0;
        setParticles([...particlesRef.current]);
      }
    },
    isReady && gameState === "playing",
  );

  if (!isReady) {
    return <View style={styles.root} />;
  }

  return (
    <View style={styles.root}>
      <ImageBackground
        source={require("../../assets/background.png")}
        style={StyleSheet.absoluteFill}
        resizeMode="cover"
      />

      <View
        style={StyleSheet.absoluteFill}
        onTouchStart={requestJump}
        onPointerDown={requestJump}
      >
        <Animated.View style={[styles.worldContainer, worldAnimStyle]}>
          <Svg width={levelWidth} height={height} style={styles.svgLayer}>
            <Shadows shadows={shadows} opacity={0.54} />
            <Platforms platforms={platforms} />
            <Platforms
              platforms={shadowCollisionPlatforms}
              shadowColor={"rgba(94, 167, 255, 0.38)"}
            />
          </Svg>

          <Spikes hazards={hazards} />
          <Particles particles={particles} />
          <Player
            x={playerX}
            y={playerY}
            bounce={playerBounce}
            facing={playerFacing}
            width={PLAYER_W}
            height={PLAYER_H}
          />
          <Portal
            x={goalPortal.x}
            y={goalPortal.y}
            width={goalPortal.width}
            height={goalPortal.height}
            isUnlocked={true}
          />
          <LightSource
            initialX={lightPosition.current.x}
            initialY={lightPosition.current.y}
            minX={20}
            maxX={levelWidth - 20}
            minY={40}
            maxY={height - 130}
            cameraX={cameraX}
            radius={38}
            onPositionChange={(x, y) => {
              lightPosition.current = { x, y };
            }}
          />
        </Animated.View>
      </View>

      <View style={styles.scoreHud} pointerEvents="none">
        <Text style={styles.scoreText}>
          Time: {formatElapsedTime(getDisplayedElapsedMs(scoreState))}
        </Text>
        <Text style={styles.scoreText}>Deaths: {scoreState.deaths}</Text>
      </View>

      {isMobile && (
        <View style={styles.jumpButtonWrap} pointerEvents="box-none">
          <Pressable
            style={({ pressed }) => [
              styles.jumpButton,
              pressed && styles.jumpButtonPressed,
            ]}
            onPressIn={requestJump}
          >
            <Text style={styles.jumpButtonText}>JUMP</Text>
          </Pressable>
        </View>
      )}

      <GameOverlay
        label="You Died"
        color="rgba(120,0,0,0.5)"
        visible={gameState === "gameover"}
      />
      <GameOverlay
        label="Level Complete"
        color="rgba(0,80,80,0.56)"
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
  worldContainer: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  svgLayer: {
    ...StyleSheet.absoluteFillObject,
  },
  scoreHud: {
    position: "absolute",
    top: 20,
    left: 16,
    zIndex: 10,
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
  jumpButtonWrap: {
    position: "absolute",
    right: 18,
    bottom: 24,
    zIndex: 20,
  },
  jumpButton: {
    minWidth: 96,
    height: 96,
    borderRadius: 48,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "rgba(26, 44, 76, 0.68)",
    borderWidth: 2,
    borderColor: "rgba(104, 248, 226, 0.72)",
    shadowColor: "#0EF0CD",
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.45,
    shadowRadius: 12,
    elevation: 8,
  },
  jumpButtonPressed: {
    transform: [{ scale: 0.94 }],
    backgroundColor: "rgba(38, 66, 108, 0.85)",
  },
  jumpButtonText: {
    color: "#EFFFFC",
    fontSize: 16,
    fontWeight: "900",
    letterSpacing: 1,
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: "center",
    alignItems: "center",
  },
  overlayText: {
    color: "#FFFFFF",
    fontSize: 32,
    fontWeight: "800",
    letterSpacing: 1.1,
  },
});
