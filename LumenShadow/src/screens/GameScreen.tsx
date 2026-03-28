import React, { useRef, useState } from 'react';
import {
  ImageBackground,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import Svg from 'react-native-svg';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
} from 'react-native-reanimated';

// Systems
import { useGameLoop } from '../systems/GameLoop';
import { updatePhysicsAndCollisions, RigidBody, checkTriggerOverlap } from '../systems/PhysicsSystem';
import { calculateShadowPolygons, ShadowPolygon } from '../systems/ShadowSystem';
import { checkHazardCollision, HazardData } from '../systems/HazardSystem';
import { PlatformData } from '../systems/PlatformSystem';

// Components
import { Player } from '../components/Player';
import { Platforms } from '../components/Platforms';
import { Shadows } from '../components/Shadows';
import { Spikes } from '../components/Spikes';
import { LightSource } from '../components/LightSource';
import { Portal } from '../components/Portal';

// ─── Level Data ───────────────────────────────────────────────────────────────
const PLAYER_W = 46;
const PLAYER_H = 64;
const INITIAL_PLAYER: RigidBody = {
  x: 50, y: 150,
  width: PLAYER_W, height: PLAYER_H,
  vx: 0, vy: 0,
  isGrounded: false,
};

// ─── Overlay Components ───────────────────────────────────────────────────────

/** Semi-transparent full-screen tint for game-over / victory */
const GameOverlay: React.FC<{ label: string; color: string; visible: boolean }> = ({ label, color, visible }) => {
  const opacity = useSharedValue(0);

  // Animate opacity whenever visibility changes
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

  // Static level refs (no re-renders on mutation)
  const platforms = useRef<PlatformData[]>([
    { id: 'floor',      x: 0,            y: height - 100, width,          height: 100 },
    { id: 'wallLeft',   x: -50,          y: 0,            width: 50,      height },
    { id: 'wallRight',  x: width,        y: 0,            width: 50,      height },
    { id: 'midPlat',    x: width / 2 - 60, y: height - 270, width: 120,  height: 22 },
    { id: 'highPlat',   x: width - 160,  y: height - 430, width: 120,    height: 22 },
    { id: 'leftPlat',   x: 40,           y: height - 340, width: 100,    height: 22 },
  ]);

  const hazards = useRef<HazardData[]>([
    { id: 'spikePit', x: width / 2 - 110, y: height - 122, width: 220, height: 22, type: 'spike' },
  ]);

  const goalPortal = useRef({ x: width - 90, y: height - 530, width: 64, height: 96 });

  // Reanimated shared values — drive Player directly on UI thread
  const playerX = useSharedValue(INITIAL_PLAYER.x);
  const playerY = useSharedValue(INITIAL_PLAYER.y);

  // Shadow + game state on JS thread
  const playerState    = useRef<RigidBody>({ ...INITIAL_PLAYER });
  const lightPosition  = useRef({ x: width / 2, y: 160 });
  const jumpRequested  = useRef(false);

  const [shadows,   setShadows]   = useState<ShadowPolygon[]>([]);
  const [gameState, setGameState] = useState<'playing' | 'gameover' | 'victory'>('playing');

  // ─── Game Loop ──────────────────────────────────────────────────────────────
  useGameLoop((dt) => {
    if (gameState !== 'playing') return;

    // 1. Recalculate shadows every frame according to light position
    const generatedShadows = calculateShadowPolygons(
      lightPosition.current.x,
      lightPosition.current.y,
      platforms.current,
      2500,
    );
    setShadows(generatedShadows);

    // 2. Physics step
    const next = updatePhysicsAndCollisions(
      playerState.current,
      platforms.current,
      generatedShadows,
      dt,
      jumpRequested.current,
    );
    jumpRequested.current = false;

    // 3. Hazard check → death & respawn
    if (checkHazardCollision(next.x, next.y, next.width, next.height, hazards.current)) {
      setGameState('gameover');
      setTimeout(() => {
        playerState.current = { ...INITIAL_PLAYER };
        playerX.value = INITIAL_PLAYER.x;
        playerY.value = INITIAL_PLAYER.y;
        setGameState('playing');
      }, 800);
      return;
    }

    // 4. Victory check
    if (checkTriggerOverlap(
      next.x, next.y, next.width, next.height,
      goalPortal.current.x, goalPortal.current.y,
      goalPortal.current.width, goalPortal.current.height,
    )) {
      setGameState('victory');
    }

    // 5. Push to UI thread
    playerState.current = next;
    playerX.value = next.x;
    playerY.value = next.y;

  }, gameState === 'playing');

  return (
    <GestureHandlerRootView style={styles.root}>

      {/* ── Layer 0: Parallax Background ──────────────────────────────────── */}
      <ImageBackground
        source={require('../../assets/background.png')}
        style={StyleSheet.absoluteFill}
        resizeMode="cover"
      />

      {/* ── Layer 1: SVG Canvas (Shadows + Platforms) ─────────────────────── */}
      <View
        style={styles.canvas}
        onTouchStart={() => { if (gameState === 'playing') jumpRequested.current = true; }}
      >
        <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
          {/* Render order: Shadows → Platforms */}
          <Shadows shadows={shadows} />
          <Platforms platforms={platforms.current} />
        </Svg>
      </View>

      {/* ── Layer 2: PNG Sprite Canvas (Player + Hazards) ─────────────────── */}
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        {/* Spike hazard zones */}
        <Spikes hazards={hazards.current} />

        {/* Player sprite — driven by SharedValues */}
        <Player x={playerX} y={playerY} width={PLAYER_W} height={PLAYER_H} />
      </View>

      {/* ── Layer 3: HUD (Portal + Light — interactive) ───────────────────── */}
      <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
        <Portal
          x={goalPortal.current.x}
          y={goalPortal.current.y}
          width={goalPortal.current.width}
          height={goalPortal.current.height}
          isUnlocked={true}
        />

        <LightSource
          initialX={width / 2}
          initialY={160}
          radius={36}
          onPositionChange={(x, y) => { lightPosition.current = { x, y }; }}
        />
      </View>

      {/* ── Layer 4: Game State Overlays — always mounted, faded in/out ────── */}
      <GameOverlay
        label="💀  You Died"
        color="rgba(120,0,0,0.55)"
        visible={gameState === 'gameover'}
      />
      <GameOverlay
        label="✨  Level Complete!"
        color="rgba(0,80,80,0.60)"
        visible={gameState === 'victory'}
      />

    </GestureHandlerRootView>
  );
};

// ─── Styles ───────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#080811',
  },
  canvas: {
    ...StyleSheet.absoluteFillObject,
    overflow: 'hidden',
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'center',
  },
  overlayText: {
    color: '#FFFFFF',
    fontSize: 34,
    fontWeight: '700',
    letterSpacing: 1.5,
    textShadowColor: 'rgba(0,0,0,0.8)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 12,
  },
});
