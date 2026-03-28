import React from 'react';
import { StyleSheet, View } from 'react-native';
import { GameScreen } from '../screens/GameScreen';
import { StatusBar } from 'expo-status-bar';

/**
 * App Entry Point
 * Renders the GameScreen as a full-screen immersive experience.
 */
export default function HomeScreen() {
  return (
    <View style={styles.container}>
      <StatusBar hidden />
      <GameScreen />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
  },
});
