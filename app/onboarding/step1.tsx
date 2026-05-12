import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, Animated } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path, Circle } from 'react-native-svg';
import { COLORS } from '@/constants/Colors';
import { AnimatedPressable } from '@/components/AnimatedPressable';

function LeafIcon() {
  return (
    <Svg width={64} height={64} viewBox="0 0 24 24" fill="none">
      <Path
        d="M17 8C8 10 5.9 16.17 3.82 19.82C3.82 19.82 8 22 12 17C12 17 14 22 17 22C17 22 22 16 22 10C22 4 17 2 17 2C17 2 17 6 17 8Z"
        fill={COLORS.primary}
        stroke={COLORS.primary}
        strokeWidth={1}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path
        d="M3.82 19.82C3.82 19.82 7 17 12 17"
        stroke={COLORS.primaryDark}
        strokeWidth={1.5}
        strokeLinecap="round"
      />
    </Svg>
  );
}

export default function OnboardingStep1() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(24)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, { toValue: 1, duration: 500, useNativeDriver: true }),
      Animated.timing(slideAnim, { toValue: 0, duration: 500, useNativeDriver: true }),
    ]).start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleGetStarted = () => {
    console.log('[Onboarding] Tapped: Get started');
    router.push('/onboarding/step2');
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top + 40, paddingBottom: insets.bottom + 32 }]}>
      <Animated.View style={[styles.content, { opacity: fadeAnim, transform: [{ translateY: slideAnim }] }]}>
        <View style={styles.iconCircle}>
          <LeafIcon />
        </View>

        <Text style={styles.heading}>Hey. Let's make sure you're okay.</Text>

        <Text style={styles.body}>
          Still Good shows you one number — what you can safely spend until payday. No charts. No shame. Just what you need to know.
        </Text>

        <View style={styles.spacer} />

        <AnimatedPressable style={styles.btn} onPress={handleGetStarted}>
          <Text style={styles.btnText}>Get started</Text>
        </AnimatedPressable>

        <Text style={styles.hint}>Takes about 3 minutes</Text>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
    paddingHorizontal: 32,
  },
  content: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconCircle: {
    width: 160,
    height: 160,
    borderRadius: 80,
    backgroundColor: COLORS.primaryMuted,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 40,
  },
  heading: {
    fontSize: 28,
    fontWeight: '700',
    color: COLORS.text,
    textAlign: 'center',
    maxWidth: 300,
    letterSpacing: -0.5,
    lineHeight: 36,
    marginBottom: 20,
  },
  body: {
    fontSize: 17,
    color: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 28,
    maxWidth: 320,
  },
  spacer: {
    flex: 1,
    maxHeight: 60,
  },
  btn: {
    backgroundColor: COLORS.primary,
    borderRadius: 12,
    paddingVertical: 18,
    width: '100%',
    alignItems: 'center',
    marginBottom: 16,
  },
  btnText: {
    fontSize: 17,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  hint: {
    fontSize: 14,
    color: COLORS.textTertiary,
    textAlign: 'center',
  },
});
