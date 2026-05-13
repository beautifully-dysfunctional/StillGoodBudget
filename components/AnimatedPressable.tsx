import React from 'react';
import { Pressable, Animated, PressableProps, ViewStyle, StyleProp, TouchableOpacity, Text, StyleSheet } from 'react-native';
import { useRef, useCallback } from 'react';
import { useRouter } from 'expo-router';

interface AnimatedPressableProps extends PressableProps {
  scaleValue?: number;
  style?: StyleProp<ViewStyle>;
}

export function AnimatedPressable({
  onPress,
  style,
  children,
  disabled,
  scaleValue = 0.97,
  ...props
}: AnimatedPressableProps) {
  const scale = useRef(new Animated.Value(1)).current;

  const animateIn = useCallback(() => {
    Animated.spring(scale, {
      toValue: scaleValue,
      useNativeDriver: true,
      speed: 50,
      bounciness: 4,
    }).start();
  }, [scale, scaleValue]);

  const animateOut = useCallback(() => {
    Animated.spring(scale, {
      toValue: 1,
      useNativeDriver: true,
      speed: 50,
      bounciness: 4,
    }).start();
  }, [scale]);

  return (
    <Animated.View style={[{ transform: [{ scale }] }, disabled && { opacity: 0.5 }]}>
      <Pressable
        onPressIn={animateIn}
        onPressOut={animateOut}
        onPress={onPress}
        disabled={disabled}
        style={style}
        {...props}
      >
        {children}
      </Pressable>
    </Animated.View>
  );
}

/**
 * PlusBadge — small purple pill shown next to Plus-gated features.
 * Only renders when the user does NOT have a Plus subscription.
 * Tapping it navigates to the paywall.
 *
 * Import: import { PlusBadge } from '@/components/AnimatedPressable';
 */
export function PlusBadge({ marginLeft = 0, isPlus }: { marginLeft?: number; isPlus: boolean }) {
  const router = useRouter();

  if (isPlus) return null;

  return (
    <TouchableOpacity
      style={[plusBadgeStyles.badge, { marginLeft }]}
      onPress={() => router.push('/paywall')}
      activeOpacity={0.75}
      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
    >
      <Text style={plusBadgeStyles.text}>Plus ✨</Text>
    </TouchableOpacity>
  );
}

const plusBadgeStyles = StyleSheet.create({
  badge: {
    backgroundColor: '#EDE9FE',
    borderRadius: 99,
    paddingHorizontal: 8,
    paddingVertical: 3,
    alignSelf: 'center',
  },
  text: {
    fontSize: 13,
    fontWeight: '600',
    color: '#6D28D9',
  },
});
