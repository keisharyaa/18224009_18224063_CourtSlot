import { useEffect } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { colors, radius } from '@/theme';

/** Bar tipis membulat (kuota pekan ini, sisa kursi, countdown). value 0..1 */
export function ProgressBar({ value, color = colors.secondary, track = colors.surfaceMuted, height = 6, style }: {
  value: number;
  color?: string;
  track?: string;
  height?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const reduce = useReducedMotion();
  const v = useSharedValue(Math.max(0, Math.min(1, value)));
  useEffect(() => {
    const clamped = Math.max(0, Math.min(1, value));
    v.value = reduce ? clamped : withTiming(clamped, { duration: 300 });
  }, [value, reduce, v]);
  const fill = useAnimatedStyle(() => ({ width: `${v.value * 100}%` }));
  return (
    <View
      style={[styles.track, { height, backgroundColor: track, borderRadius: radius.pill }, style]}
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(value * 100) }}
    >
      <Animated.View style={[{ height, backgroundColor: color, borderRadius: radius.pill }, fill]} />
    </View>
  );
}

const styles = StyleSheet.create({ track: { overflow: 'hidden', width: '100%' } });
