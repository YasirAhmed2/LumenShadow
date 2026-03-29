import { Stack } from 'expo-router';
import React from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { StyleSheet } from 'react-native';

/**
 * Root Layout
 * GestureHandlerRootView MUST wrap the entire app at root level
 * (not inside individual screens) for react-native-gesture-handler to work.
 * Uses expo-router's Stack navigator with header hidden
 * for a full-screen immersive game experience.
 */
export default function RootLayout() {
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
});
