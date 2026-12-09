import { Feather } from '@expo/vector-icons';
import { ActivityIndicator, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { colors, layout, radius, spacing } from '@/theme';
import { AppText } from './AppText';
import { PressableScale } from './PressableScale';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'dangerOutline' | 'navy';
type IconName = keyof typeof Feather.glyphMap;

export interface ButtonProps {
  label: string;
  onPress?: () => void;
  variant?: ButtonVariant;
  loading?: boolean;
  disabled?: boolean;
  icon?: IconName;
  size?: 'md' | 'sm';
  fullWidth?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityHint?: string;
  testID?: string;
}

/**
 * Figma: primer = kuning butter + teks gelap; sekunder = outline gelap di putih;
 * bahaya = bata (Ya, Batalkan); navy = Coba Lagi / Keluar (dialog). Disabled = pasir pucat.
 */
const VARIANTS: Record<ButtonVariant, { bg: string; fg: string; border: string }> = {
  primary: { bg: colors.primary, fg: colors.onPrimary, border: colors.primary },
  secondary: { bg: colors.surface, fg: colors.text, border: colors.text },
  ghost: { bg: 'transparent', fg: colors.secondary, border: 'transparent' },
  danger: { bg: colors.danger, fg: colors.textInverse, border: colors.danger },
  dangerOutline: { bg: colors.surface, fg: colors.danger, border: colors.danger },
  navy: { bg: colors.secondary, fg: colors.textInverse, border: colors.secondary },
};

export function Button({
  label,
  onPress,
  variant = 'primary',
  loading = false,
  disabled = false,
  icon,
  size = 'md',
  fullWidth = true,
  style,
  accessibilityHint,
  testID,
}: ButtonProps) {
  const v = VARIANTS[variant];
  const inactive = disabled || loading;
  const bg = disabled && !loading ? colors.surfaceMuted : v.bg;
  const fg = disabled && !loading ? colors.textMuted : v.fg;
  const border = disabled && !loading ? colors.surfaceMuted : v.border;

  return (
    <PressableScale
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: inactive, busy: loading }}
      onPress={inactive ? undefined : onPress}
      disabled={inactive}
      style={[
        styles.base,
        size === 'sm' && styles.sm,
        { backgroundColor: bg, borderColor: border },
        !fullWidth && styles.inline,
        style,
      ]}
    >
      <View style={[styles.content, loading && styles.hidden]}>
        {icon ? <Feather name={icon} size={size === 'sm' ? 16 : 18} color={fg} /> : null}
        <AppText variant="button" style={{ color: fg }} numberOfLines={1}>
          {label}
        </AppText>
      </View>
      {loading ? <ActivityIndicator style={StyleSheet.absoluteFill} color={fg} /> : null}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: layout.controlHeight,
    borderRadius: radius.md,
    borderWidth: 1.5,
    paddingHorizontal: spacing.xl,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sm: { minHeight: 38, paddingHorizontal: spacing.lg, borderRadius: radius.sm },
  inline: { alignSelf: 'flex-start' },
  content: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  hidden: { opacity: 0 },
});
