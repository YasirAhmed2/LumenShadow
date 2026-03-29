import { router } from "expo-router";
import React from "react";
import { Image, StyleSheet, View } from "react-native";
import Animated, {
    useAnimatedStyle,
    useSharedValue,
    withTiming,
} from "react-native-reanimated";

const LOAD_DURATION_MS = 1050;

export default function LoadingScreen() {
  const opacity = useSharedValue(0);

  React.useEffect(() => {
    opacity.value = withTiming(1, { duration: 520 });

    const timer = setTimeout(() => {
      router.replace("/game" as never);
    }, LOAD_DURATION_MS);

    return () => clearTimeout(timer);
  }, [opacity]);

  const logoAnimStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
  }));

  return (
    <View style={styles.container}>
      <Animated.View style={logoAnimStyle}>
        <Image
          source={require("../../assets/logo.png")}
          style={styles.logo}
          resizeMode="contain"
        />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#07080F",
    alignItems: "center",
    justifyContent: "center",
  },
  logo: {
    width: 168,
    height: 168,
  },
});
