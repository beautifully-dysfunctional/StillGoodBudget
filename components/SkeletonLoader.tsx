import React, { useEffect, useRef } from 'react';
import { Animated, View, StyleSheet, ViewStyle, StyleProp } from 'react-native';
import { COLORS } from '@/constants/Colors';

interface SkeletonLineProps {
  width: number | `${number}%`;
  height?: number;
  borderRadius?: number;
  style?: StyleProp<ViewStyle>;
}

export function SkeletonLine({ width, height = 14, borderRadius, style }: SkeletonLineProps) {
  const opacity = useRef(new Animated.Value(0.3)).current;

  useEffect(() => {
    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, {
          toValue: 0.7,
          duration: 800,
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue: 0.3,
          duration: 800,
          useNativeDriver: true,
        }),
      ])
    );
    animation.start();
    return () => animation.stop();
  }, [opacity]);

  return (
    <Animated.View
      style={[
        {
          width,
          height,
          borderRadius: borderRadius ?? height / 2,
          backgroundColor: COLORS.surfaceSecondary,
          opacity,
        },
        style,
      ]}
    />
  );
}

export function HomeScreenSkeleton() {
  return (
    <View style={styles.container}>
      {/* App label + status + subtext */}
      <View style={styles.center}>
        <SkeletonLine width={80} height={12} style={{ marginBottom: 14 }} />
        <SkeletonLine width={210} height={22} style={{ marginBottom: 10 }} />
        <SkeletonLine width={170} height={13} style={{ marginBottom: 32 }} />
      </View>

      {/* Safe to spend card — green-tinted, tall */}
      <View style={[styles.card, styles.safeCard]}>
        <View style={styles.center}>
          <SkeletonLine width={100} height={13} style={{ marginBottom: 14 }} />
          <SkeletonLine width={180} height={52} borderRadius={8} style={{ marginBottom: 10 }} />
          <SkeletonLine width={130} height={13} />
        </View>
      </View>

      {/* Pocket card */}
      <View style={[styles.card, { marginTop: 12, height: 80, justifyContent: 'center' }]}>
        <SkeletonLine width={120} height={13} style={{ marginBottom: 10 }} />
        <SkeletonLine width={80} height={20} />
      </View>

      {/* Next payday card */}
      <View style={[styles.card, { marginTop: 12, height: 70, justifyContent: 'center' }]}>
        <SkeletonLine width={80} height={13} style={{ marginBottom: 8 }} />
        <SkeletonLine width={110} height={20} />
      </View>
    </View>
  );
}

export function ListSkeleton({ count = 3 }: { count?: number }) {
  return (
    <View>
      {Array.from({ length: count }).map((_, i) => (
        <View key={i} style={[styles.card, { marginBottom: 12 }]}>
          <View style={styles.row}>
            <View style={{ flex: 1 }}>
              <SkeletonLine width={'65%' as `${number}%`} height={16} style={{ marginBottom: 10 }} />
              <SkeletonLine width={'42%' as `${number}%`} height={13} />
            </View>
            <SkeletonLine width={64} height={20} />
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 24,
    paddingTop: 24,
  },
  center: {
    alignItems: 'center',
    marginBottom: 0,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  safeCard: {
    backgroundColor: COLORS.primaryMuted,
    borderWidth: 0,
    paddingVertical: 28,
    borderRadius: 24,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },
});
