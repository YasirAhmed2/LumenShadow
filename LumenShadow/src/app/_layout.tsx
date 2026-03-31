import { Asset } from 'expo-asset';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import React, { useEffect, useState } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { StyleSheet, View } from 'react-native';

// Prevent the splash screen from hiding until all assets are loaded.
SplashScreen.preventAutoHideAsync();

/**
 * All heavy game assets pre-loaded before ANY screen mounts.
 * This is the fix for the black screen on iOS: the game screen was
 * trying to decode 7× 5–8 MB images at runtime while the JS thread
 * was also starting the game loop, causing OOM-kills on iOS Expo Go.
 */
const GAME_ASSETS = [
  require('../../assets/background.png'),
  require('../../assets/player.png'),
  require('../../assets/light orb.png'),
  require('../../assets/portal or goal.png'),
  require('../../assets/hazards.png'),
  require('../../assets/logo.png'),
  require('../../assets/backgroundMusic.mp3'),
  require('../../assets/JumpSound.mp3'),
  require('../../assets/gameOver.mp3'),
];

async function preloadAssets(): Promise<void> {
  await Asset.loadAsync(GAME_ASSETS);
}

/**
 * Root Layout
 * GestureHandlerRootView MUST wrap the entire app at root level
 * (not inside individual screens) for react-native-gesture-handler to work.
 * Uses expo-router's Stack navigator with header hidden
 * for a full-screen immersive game experience.
 */
export default function RootLayout() {
  const [assetsReady, setAssetsReady] = useState(false);

  useEffect(() => {
    preloadAssets()
      .catch((e) => console.warn('Asset preload warning:', e))
      .finally(() => {
        setAssetsReady(true);
        SplashScreen.hideAsync();
      });
  }, []);

  if (!assetsReady) {
    // Keep showing the splash backing view while assets load.
    return <View style={styles.splashBg} />;
  }

  return (
    <GestureHandlerRootView style={styles.root}>
      <Stack
        screenOptions={{
          headerShown: false,
          animation: 'fade',
          contentStyle: { backgroundColor: '#080811' },
        }}
      />
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  splashBg: {
    flex: 1,
    backgroundColor: '#208AEF', // matches splash-screen backgroundColor in app.json
  },
});
