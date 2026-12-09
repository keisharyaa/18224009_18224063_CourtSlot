import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { colors, radius, shadows, spacing } from '@/theme';
import { PressableScale } from './PressableScale';

export interface CardProps {
  children: ReactNode;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  /** Kartu terpilih (border gelap tebal seperti "Pavilion A" di Figma 04). */
  selected?: boolean;
  tone?: 'surface' | 'muted' | 'success' | 'warning' | 'danger' | 'navy';
  padded?: boolean;
  accessibilityLabel?: string;
  accessibilityHint?: string;
}

const TONES = {
  surface: { bg: colors.surface, border: colors.borderSoft },
  muted: { bg: colors.backgroundAlt, border: colors.borderSoft },
  success: { bg: colors.successBg, border: colors.successBorder },
  warning: { bg: colors.warningBg, border: '#E9D78B' },
  danger: { bg: colors.dangerBg, border: colors.dangerBorder },
  navy: { bg: colors.secondary, border: colors.secondary },
} as const;

export function Card({ children, onPress, style, selected, tone = 'surface', padded = true, accessibilityLabel, accessibilityHint }: CardProps) {
  const t = TONES[tone];
  const s = [
    styles.card,
    { backgroundColor: t.bg, borderColor: selected ? colors.text : t.border },
    selected && styles.selected,
    padded && styles.padded,
    tone === 'surface' && shadows.card,
    style,
  ];
  if (onPress) {
    return (
      <PressableScale
        onPress={onPress}
        style={s}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        accessibilityHint={accessibilityHint}
        accessibilityState={{ selected }}
      >
        {children}
      </PressableScale>
    );
  }
  return <View style={s}>{children}</View>;
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.lg, borderWidth: 1 },
  selected: { borderWidth: 2 },
  padded: { padding: spacing.lg },
});
