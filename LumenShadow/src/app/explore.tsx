/**
 * explore.tsx — Stub
 * This route is not used in LumenShadow. 
 * Replaced to avoid importing SDK 55-only packages (expo-symbols, expo-image).
 * The game entry point is src/app/index.tsx → GameScreen.
 */
import React from 'react';
import { StyleSheet, View } from 'react-native';

export default function ExploreScreen() {
  return <View style={styles.container} />;
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#080811',
  },
});
