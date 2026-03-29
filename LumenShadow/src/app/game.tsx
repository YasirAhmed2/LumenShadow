import { StatusBar } from "expo-status-bar";
import React from "react";
import { StyleSheet, View } from "react-native";
import { GameScreen } from "../screens/GameScreen";

export default function GameRouteScreen() {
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
    backgroundColor: "#000",
  },
});
