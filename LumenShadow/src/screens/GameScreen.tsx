import AsyncStorage from "@react-native-async-storage/async-storage";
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
import {
  pauseBackgroundMusicLoop,
  playBackgroundMusicLoop,
  playGameOverSoundEffect,
  playJumpSoundEffect,
  resumeBackgroundMusicLoop,
  setEffectsMuted,
  setMusicMuted,
  stopBackgroundMusicLoop,
  unloadGameAudio,
} from "../utils/audio";

const PLAYER_W = 46;
const PLAYER_H = 64;
const AUTO_RUN_SPEED = 188;
const CAMERA_LERP = 0.11;
const PARTICLE_SYNC_MS = 34;
const AMBIENT_PARTICLE_INTERVAL_MS = 95;
const DEATH_LIMIT = 3;
const RESPAWN_DELAY_MS = 850;
const GAME_OVER_NAV_DELAY_MS = 2200;
const AUDIO_SETTINGS_STORAGE_KEY = "lumenshadow.audio.settings.v1";
const GOAL_WIDTH = 64;
const GOAL_HEIGHT = 96;
const HAZARD_SYNC_INTERVAL_MS = 28;
const HAZARD_MOVE_AMPLITUDE = 54;
const HAZARD_MOVE_SPEED = 1.15;

const BACKGROUND_MUSIC_SOURCE = require("../../assets/backgroundMusic.mp3");
const JUMP_SOUND_SOURCE = require("../../assets/JumpSound.mp3");
const GAME_OVER_SOUND_SOURCE = require("../../assets/gameOver.mp3");

type AudioSettings = {
  musicMuted: boolean;
  effectsMuted: boolean;
};

function createDynamicGoalPortal(levelWidth: number, height: number) {
  const candidates = [
    { x: 430, y: height - 245 - GOAL_HEIGHT },
    { x: 790, y: height - 360 - GOAL_HEIGHT },
    { x: 1200, y: height - 290 - GOAL_HEIGHT },
    { x: 1600, y: height - 430 - GOAL_HEIGHT },
    { x: Math.max(980, levelWidth - 220), y: height - 100 - GOAL_HEIGHT },
  ];

  const safeCandidates = candidates.filter(
    (candidate) =>
      candidate.x > 40 &&
      candidate.x + GOAL_WIDTH < levelWidth - 40 &&
      candidate.y > 30,
  );

  const pool = safeCandidates.length > 0 ? safeCandidates : candidates;
  const selected = pool[Math.floor(Math.random() * pool.length)];

  return {
    x: selected.x,
    y: selected.y,
    width: GOAL_WIDTH,
    height: GOAL_HEIGHT,
  };
}

function mapMovingHazards(baseHazards: HazardData[], elapsedMs: number): HazardData[] {
  const t = elapsedMs / 1000;

  return baseHazards.map((hazard, index) => {
    const phase = index * Math.PI * 0.85;
    const offsetX = Math.sin(t * HAZARD_MOVE_SPEED + phase) * HAZARD_MOVE_AMPLITUDE;

    return {
      ...hazard,
      x: hazard.x + offsetX,
    };
  });
}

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
    return createDynamicGoalPortal(levelWidth, height);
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
  const [liveHazards, setLiveHazards] = useState<HazardData[]>([]);
  const [isPaused, setIsPaused] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [musicMuted, setMusicMutedUi] = useState(false);
  const [effectsMuted, setEffectsMutedUi] = useState(false);
  const [gameState, setGameState] = useState<
    "playing" | "gameover" | "victory" | "finalgameover"
  >("playing");

  const {
    scoreState,
    tick: tickScore,
    registerJump,
    registerHazardCross,
    registerDeath,
    markLevelComplete,
    reset,
    getCurrentScoreState,
  } = useScoreSystem();

  const summaryNavigateTimeoutRef = useRef<ReturnType<
    typeof setTimeout
  > | null>(null);
  const particleSyncAccumulatorRef = useRef(0);
  const hazardSyncAccumulatorRef = useRef(0);
  const hazardMotionElapsedRef = useRef(0);
  const hazardSideRef = useRef<Map<string, "left" | "right">>(new Map());
  const ambientParticleAccumulatorRef = useRef(0);
  const particlesRef = useRef<FxParticle[]>([]);
  const cameraXRef = useRef(0);
  const shakeStateRef = useRef({ elapsedMs: 0, durationMs: 0, amplitude: 0 });

  const requestJump = React.useCallback(() => {
    if (gameState !== "playing" || isPaused) return;
    jumpRequested.current = true;
  }, [gameState, isPaused]);

  const persistAudioSettings = React.useCallback(
    async (settings: AudioSettings) => {
      try {
        await AsyncStorage.setItem(
          AUDIO_SETTINGS_STORAGE_KEY,
          JSON.stringify(settings),
        );
      } catch (error) {
        console.warn("Failed to persist audio settings", error);
      }
    },
    [],
  );

  const togglePause = React.useCallback(() => {
    if (gameState !== "playing") return;
    setIsPaused((prev) => !prev);
  }, [gameState]);

  const toggleSettingsDrawer = React.useCallback(() => {
    setIsSettingsOpen((prev) => !prev);
  }, []);

  const toggleMusicMute = React.useCallback(() => {
    const next = !musicMuted;
    setMusicMutedUi(next);

    void setMusicMuted(next).catch((error) => {
      console.warn("Failed to toggle music mute", error);
    });

    void persistAudioSettings({
      musicMuted: next,
      effectsMuted,
    });
  }, [effectsMuted, musicMuted, persistAudioSettings]);

  const toggleEffectsMute = React.useCallback(() => {
    const next = !effectsMuted;
    setEffectsMutedUi(next);
    setEffectsMuted(next);

    void persistAudioSettings({
      musicMuted,
      effectsMuted: next,
    });
  }, [effectsMuted, musicMuted, persistAudioSettings]);

  useEffect(() => {
    reset();
    playerX.value = initialPlayer.x;
    playerY.value = initialPlayer.y;
    playerState.current = { ...initialPlayer };
    lightPosition.current = { x: width * 0.34 || 220, y: 170 };
    hazardSideRef.current.clear();
    hazardMotionElapsedRef.current = 0;
  }, [initialPlayer, playerX, playerY, reset, width]);

  useEffect(() => {
    setLiveHazards(hazards);
  }, [hazards]);

  useEffect(() => {
    return () => {
      if (summaryNavigateTimeoutRef.current) {
        clearTimeout(summaryNavigateTimeoutRef.current);
      }

      void unloadGameAudio();
    };
  }, []);

  useEffect(() => {
    let isMounted = true;

    const startMusic = async () => {
      try {
        if (!isMounted) return;

        let loadedSettings: AudioSettings = {
          musicMuted: false,
          effectsMuted: false,
        };

        const stored = await AsyncStorage.getItem(AUDIO_SETTINGS_STORAGE_KEY);
        if (stored) {
          const parsed = JSON.parse(stored) as Partial<AudioSettings>;
          loadedSettings = {
            musicMuted: !!parsed.musicMuted,
            effectsMuted: !!parsed.effectsMuted,
          };
        }

        setMusicMutedUi(loadedSettings.musicMuted);
        setEffectsMutedUi(loadedSettings.effectsMuted);
        setEffectsMuted(loadedSettings.effectsMuted);
        await setMusicMuted(loadedSettings.musicMuted);

        await playBackgroundMusicLoop(BACKGROUND_MUSIC_SOURCE);
      } catch (error) {
        console.warn("Failed to start background music", error);
      }
    };

    void startMusic();

    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    if (gameState !== "playing") return;

    if (isPaused) {
      void pauseBackgroundMusicLoop().catch((error) => {
        console.warn("Failed to pause background music", error);
      });
      return;
    }

    void resumeBackgroundMusicLoop().catch((error) => {
      console.warn("Failed to resume background music", error);
    });
  }, [gameState, isPaused]);

  useEffect(() => {
    if (Platform.OS !== "web") return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.repeat) return;

      const normalizedCode = event.code.toLowerCase();
      const normalizedKey = event.key.toLowerCase();

      if (
        normalizedCode === "keyp" ||
        normalizedKey === "p" ||
        normalizedKey === "escape"
      ) {
        event.preventDefault();
        togglePause();
        return;
      }

      if (isJumpKey(event.code) || isJumpKey(event.key)) {
        event.preventDefault();
        requestJump();
      }
    };

    window.addEventListener("keydown", handleKeyDown, { passive: false });
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [requestJump, togglePause]);

  const worldAnimStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: -cameraX.value }],
  }));

  useGameLoop(
    (dt) => {
      if (!isReady || gameState !== "playing") return;

      tickScore(dt);
      hazardMotionElapsedRef.current += dt;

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

      if (
        gameState === "playing" &&
        next.vy < -120 &&
        playerState.current.vy >= -20
      ) {
        registerJump();
        void playJumpSoundEffect(JUMP_SOUND_SOURCE).catch((error) => {
          console.warn("Failed to play jump effect", error);
        });
      }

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

      const currentHazards =
        liveHazards.length > 0
          ? liveHazards
          : mapMovingHazards(hazards, hazardMotionElapsedRef.current);

      if (
        checkHazardCollision(
          next.x,
          next.y,
          next.width,
          next.height,
          currentHazards,
        )
      ) {
        const deathCount = registerDeath();

        if (deathCount >= DEATH_LIMIT) {
          setGameState("finalgameover");

          if (!summaryNavigateTimeoutRef.current) {
            void stopBackgroundMusicLoop().catch((error) => {
              console.warn("Failed to stop background music", error);
            });

            void playGameOverSoundEffect(GAME_OVER_SOUND_SOURCE).catch(
              (error) => {
                console.warn("Failed to play game over effect", error);
              },
            );

            summaryNavigateTimeoutRef.current = setTimeout(() => {
              const finalScore = getCurrentScoreState();
              router.replace({
                pathname: "/game-over" as never,
                params: {
                  timeMs: String(
                    Math.round(getDisplayedElapsedMs(finalScore)),
                  ),
                  score: String(Math.round(finalScore.score)),
                  deaths: String(finalScore.deaths),
                },
              } as never);
            }, GAME_OVER_NAV_DELAY_MS);
          }

          return;
        }

        setGameState("gameover");
        setIsPaused(false);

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
          setIsPaused(false);
        }, RESPAWN_DELAY_MS);
        return;
      }

      const playerCenterX = next.x + next.width / 2;
      for (let i = 0; i < currentHazards.length; i++) {
        const hazard = currentHazards[i];
        const hazardCenterX = hazard.x + hazard.width / 2;
        const currentSide: "left" | "right" =
          playerCenterX < hazardCenterX ? "left" : "right";

        const previousSide = hazardSideRef.current.get(hazard.id);
        if (!previousSide) {
          hazardSideRef.current.set(hazard.id, currentSide);
          continue;
        }

        if (previousSide !== currentSide) {
          registerHazardCross();
          hazardSideRef.current.set(hazard.id, currentSide);
        }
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
        void stopBackgroundMusicLoop().catch((error) => {
          console.warn("Failed to stop background music", error);
        });

        if (!summaryNavigateTimeoutRef.current) {
          summaryNavigateTimeoutRef.current = setTimeout(() => {
            router.push({
              pathname: "/summary" as never,
              params: {
                timeMs: String(Math.round(getDisplayedElapsedMs(finalScore))),
                score: String(Math.round(finalScore.score)),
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

      hazardSyncAccumulatorRef.current += dt;
      if (hazardSyncAccumulatorRef.current >= HAZARD_SYNC_INTERVAL_MS) {
        hazardSyncAccumulatorRef.current = 0;
        setLiveHazards(mapMovingHazards(hazards, hazardMotionElapsedRef.current));
      }
    },
    isReady && gameState === "playing" && !isPaused,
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

          <Spikes hazards={liveHazards} />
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
        <Text style={styles.scoreText}>Score: {Math.round(scoreState.score)}</Text>
        <Text style={styles.scoreText}>Deaths: {scoreState.deaths}</Text>
      </View>

      <View style={styles.controlHud}>
        <Pressable
          style={styles.controlButton}
          onPress={togglePause}
          disabled={gameState !== "playing"}
        >
          <Text style={styles.controlButtonText}>
            {isPaused ? "Resume" : "Pause"}
          </Text>
        </Pressable>

        <Pressable style={styles.controlButton} onPress={toggleSettingsDrawer}>
          <Text style={styles.controlButtonText}>
            {isSettingsOpen ? "Close Settings" : "Settings"}
          </Text>
        </Pressable>

        {isSettingsOpen && (
          <View style={styles.settingsDrawer}>
            <Pressable style={styles.drawerButton} onPress={toggleMusicMute}>
              <Text style={styles.drawerButtonText}>
                {musicMuted ? "Unmute Music" : "Mute Music"}
              </Text>
            </Pressable>
            <Pressable style={styles.drawerButton} onPress={toggleEffectsMute}>
              <Text style={styles.drawerButtonText}>
                {effectsMuted ? "Unmute FX" : "Mute FX"}
              </Text>
            </Pressable>
          </View>
        )}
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
        label={gameState === "finalgameover" ? "Game Over" : "You Died"}
        color="rgba(120,0,0,0.5)"
        visible={gameState === "gameover" || gameState === "finalgameover"}
      />
      <GameOverlay
        label="Level Complete"
        color="rgba(0,80,80,0.56)"
        visible={gameState === "victory"}
      />
      <GameOverlay
        label="Paused"
        color="rgba(0, 0, 0, 0.42)"
        visible={isPaused && gameState === "playing"}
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
  controlHud: {
    position: "absolute",
    top: 18,
    right: 12,
    zIndex: 12,
    gap: 8,
    alignItems: "flex-end",
  },
  controlButton: {
    minHeight: 34,
    minWidth: 114,
    borderRadius: 10,
    paddingHorizontal: 10,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "rgba(7, 19, 35, 0.76)",
    borderWidth: 1,
    borderColor: "rgba(122, 226, 246, 0.38)",
  },
  controlButtonText: {
    color: "#D8F8FF",
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 0.3,
  },
  settingsDrawer: {
    minWidth: 146,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "rgba(122, 226, 246, 0.34)",
    backgroundColor: "rgba(8, 17, 30, 0.92)",
    padding: 8,
    gap: 8,
  },
  drawerButton: {
    minHeight: 34,
    borderRadius: 9,
    paddingHorizontal: 10,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "rgba(18, 39, 62, 0.92)",
    borderWidth: 1,
    borderColor: "rgba(126, 241, 234, 0.35)",
  },
  drawerButtonText: {
    color: "#E0FCFF",
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 0.2,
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
