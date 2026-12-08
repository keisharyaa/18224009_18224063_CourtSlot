import { useEffect } from 'react';
import { StyleSheet, View, type DimensionValue, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { colors, radius, spacing } from '@/theme';

export interface SkeletonProps {
  width?: DimensionValue;
  height?: number;
  radius?: number;
  style?: StyleProp<ViewStyle>;
}

/** Blok placeholder berdenyut (Figma 16 · Memuat). Reduce motion -> statis. */
export function Skeleton({ width = '100%', height = 14, radius: r = radius.xs, style }: SkeletonProps) {
  const reduce = useReducedMotion();
  const pulse = useSharedValue(0.55);

  useEffect(() => {
    if (reduce) return;
    pulse.value = withRepeat(withTiming(1, { duration: 800 }), -1, true);
    return () => cancelAnimation(pulse);
  }, [reduce, pulse]);

  const animated = useAnimatedStyle(() => ({ opacity: pulse.value }));
  return (
    <Animated.View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[{ width, height, borderRadius: r, backgroundColor: colors.surfaceMuted }, animated, style]}
    />
  );
}

/** Kartu daftar skeleton: thumbnail + 3 baris (sama dengan frame 16 Figma). */
export function SkeletonListItem() {
  return (
    <View style={styles.item} accessibilityLabel="Memuat">
      <Skeleton width={56} height={56} radius={radius.md} />
      <View style={styles.lines}>
        <Skeleton width="70%" height={14} />
        <Skeleton width="45%" height={10} />
        <Skeleton width="35%" height={10} />
      </View>
    </View>
  );
}

export function SkeletonList({ count = 4 }: { count?: number }) {
  return (
    <View style={styles.list}>
      {Array.from({ length: count }, (_, i) => (
        <SkeletonListItem key={i} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.md },
  item: {
    flexDirection: 'row',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderSoft,
  },
  lines: { flex: 1, gap: spacing.sm, justifyContent: 'center' },
});
