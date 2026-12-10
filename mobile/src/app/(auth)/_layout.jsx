import { useEffect, useState } from "react";
import { Animated, Easing, StyleSheet, Text, View } from "react-native";
import { Redirect, Stack } from "expo-router";
import { useAuth } from "@clerk/expo";
import { Ionicons } from "@expo/vector-icons";
import { COLORS } from "../../../constants/colors";

const INTRO_DURATION = 4500;

function WelcomeIntro() {
  const [coins] = useState(() => [
    new Animated.Value(0),
    new Animated.Value(0),
    new Animated.Value(0),
  ]);
  const [boyBounce] = useState(() => new Animated.Value(0));
  const [walletPulse] = useState(() => new Animated.Value(0));
  const [titleOpacity] = useState(() => new Animated.Value(0));

  useEffect(() => {
    const coinAnimations = coins.map((progress, index) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(index * 280),
          Animated.timing(progress, {
            toValue: 1,
            duration: 1050,
            easing: Easing.inOut(Easing.quad),
            useNativeDriver: true,
          }),
          Animated.timing(progress, {
            toValue: 0,
            duration: 1,
            useNativeDriver: true,
          }),
        ])
      )
    );

    const boyAnimation = Animated.loop(
      Animated.sequence([
        Animated.timing(boyBounce, {
          toValue: 1,
          duration: 420,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(boyBounce, {
          toValue: 0,
          duration: 420,
          easing: Easing.in(Easing.quad),
          useNativeDriver: true,
        }),
      ])
    );

    const walletAnimation = Animated.loop(
      Animated.sequence([
        Animated.timing(walletPulse, {
          toValue: 1,
          duration: 220,
          useNativeDriver: true,
        }),
        Animated.timing(walletPulse, {
          toValue: 0,
          duration: 320,
          useNativeDriver: true,
        }),
        Animated.delay(510),
      ])
    );

    const titleAnimation = Animated.timing(titleOpacity, {
      toValue: 1,
      delay: 500,
      duration: 700,
      easing: Easing.out(Easing.quad),
      useNativeDriver: true,
    });

    coinAnimations.forEach((animation) => animation.start());
    boyAnimation.start();
    walletAnimation.start();
    titleAnimation.start();

    return () => {
      coinAnimations.forEach((animation) => animation.stop());
      boyAnimation.stop();
      walletAnimation.stop();
      titleAnimation.stop();
    };
  }, [boyBounce, coins, titleOpacity, walletPulse]);

  return (
    <View style={styles.intro}>
      <View style={styles.scene}>
        <Animated.Text
          accessibilityLabel="A boy collecting money"
          style={[
            styles.boy,
            {
              transform: [
                {
                  translateY: boyBounce.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0, -12],
                  }),
                },
              ],
            },
          ]}
        >
          🧒
        </Animated.Text>

        {coins.map((progress, index) => (
          <Animated.View
            key={index}
            style={[
              styles.coin,
              {
                opacity: progress.interpolate({
                  inputRange: [0, 0.12, 0.8, 1],
                  outputRange: [0, 1, 1, 0],
                }),
                transform: [
                  {
                    translateX: progress.interpolate({
                      inputRange: [0, 1],
                      outputRange: [0, 112],
                    }),
                  },
                  {
                    translateY: progress.interpolate({
                      inputRange: [0, 1],
                      outputRange: [0, 104],
                    }),
                  },
                  {
                    rotate: progress.interpolate({
                      inputRange: [0, 1],
                      outputRange: ["0deg", "360deg"],
                    }),
                  },
                ],
              },
            ]}
          >
            <Text style={styles.coinText}>$</Text>
          </Animated.View>
        ))}

        <Animated.View
          style={[
            styles.wallet,
            {
              transform: [
                {
                  scale: walletPulse.interpolate({
                    inputRange: [0, 1],
                    outputRange: [1, 1.12],
                  }),
                },
              ],
            },
          ]}
        >
          <Ionicons name="wallet" size={62} color={COLORS.primary} />
          <Ionicons
            name="checkmark-circle"
            size={24}
            color={COLORS.income}
            style={styles.walletCheck}
          />
        </Animated.View>
      </View>

      <Animated.View style={{ opacity: titleOpacity }}>
        <Text style={styles.welcome}>Welcome to my wallet</Text>
        <Text style={styles.tagline}>Your money, right where it belongs.</Text>
      </Animated.View>
    </View>
  );
}

export default function AuthRoutesLayout() {
  const { isLoaded, isSignedIn } = useAuth();
  const [showIntro, setShowIntro] = useState(true);

  useEffect(() => {
    if (!isLoaded || isSignedIn) return undefined;

    const timeout = setTimeout(() => setShowIntro(false), INTRO_DURATION);
    return () => clearTimeout(timeout);
  }, [isLoaded, isSignedIn]);

  if (isLoaded && isSignedIn) {
    return <Redirect href="/" />;
  }

  if (showIntro || !isLoaded) {
    return <WelcomeIntro />;
  }

  return <Stack />;
}

const styles = StyleSheet.create({
  intro: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.background,
    paddingHorizontal: 24,
  },
  scene: {
    width: "100%",
    maxWidth: 320,
    height: 260,
    position: "relative",
    marginBottom: 20,
  },
  boy: {
    position: "absolute",
    left: 18,
    top: 62,
    fontSize: 94,
  },
  coin: {
    position: "absolute",
    left: 82,
    top: 54,
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 18,
    backgroundColor: "#F4C542",
    borderWidth: 2,
    borderColor: "#E5A927",
    zIndex: 1,
  },
  coinText: {
    color: "#8B593E",
    fontSize: 19,
    fontWeight: "800",
  },
  wallet: {
    position: "absolute",
    right: 24,
    bottom: 20,
    width: 76,
    height: 76,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 22,
    backgroundColor: COLORS.white,
    shadowColor: COLORS.shadow,
    shadowOpacity: 0.12,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 5 },
    elevation: 4,
  },
  walletCheck: {
    position: "absolute",
    right: -3,
    top: -5,
    backgroundColor: COLORS.white,
    borderRadius: 12,
  },
  welcome: {
    color: COLORS.text,
    fontSize: 28,
    fontWeight: "800",
    textAlign: "center",
  },
  tagline: {
    color: COLORS.textLight,
    fontSize: 15,
    marginTop: 8,
    textAlign: "center",
  },
});
