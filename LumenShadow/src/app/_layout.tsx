import { Stack } from 'expo-router';
import React from 'react';

/**
 * Root Layout
 * Uses expo-router's Stack navigator with header hidden
 * for a full-screen immersive game experience.
 */
export default function RootLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        animation: 'fade',
        contentStyle: { backgroundColor: '#080811' },
      }}
    />
  );
}
