import type { ReactNode } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import Animated, { FadeInDown, useReducedMotion } from 'react-native-reanimated';
import { motion } from '@/theme';

/** Fade + geser kecil bertahap (stagger) untuk section Beranda. Mati otomatis saat reduce motion. */
export function FadeInView({ index = 0, children, style }: { index?: number; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const reduce = useReducedMotion();
  return (
    <Animated.View entering={reduce ? undefined : FadeInDown.duration(motion.slow).delay(index * motion.stagger)} style={style}>
      {children}
    </Animated.View>
  );
}
