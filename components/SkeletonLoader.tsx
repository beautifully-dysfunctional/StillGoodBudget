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
      {/* Status line */}
      <View style={styles.center}>
        <SkeletonLine width={120} height={12} style={{ marginBottom: 12 }} />
        <SkeletonLine width={200} height={22} style={{ marginBottom: 8 }} />
        <SkeletonLine width={160} height={14} style={{ marginBottom: 32 }} />
      </View>

      {/* Safe to spend card */}
      <View style={styles.card}>
        <SkeletonLine width={100} height={13} style={{ marginBottom: 12 }} />
        <SkeletonLine width={160} height={52} borderRadius={8} style={{ marginBottom: 8 }} />
        <SkeletonLine width={140} height={13} />
      </View>

      {/* Pocket card */}
      <View style={[styles.card, { marginTop: 12 }]}>
        <SkeletonLine width={120} height={13} style={{ marginBottom: 12 }} />
        <SkeletonLine width={80} height={22} />
      </View>

      {/* Next payday card */}
      <View style={[styles.card, { marginTop: 12 }]}>
        <SkeletonLine width={80} height={13} style={{ marginBottom: 8 }} />
        <SkeletonLine width={100} height={20} />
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
              <SkeletonLine width={'60%' as `${number}%`} height={16} style={{ marginBottom: 8 }} />
              <SkeletonLine width={'40%' as `${number}%`} height={13} />
            </View>
            <SkeletonLine width={60} height={20} />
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
    marginBottom: 24,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },
});
