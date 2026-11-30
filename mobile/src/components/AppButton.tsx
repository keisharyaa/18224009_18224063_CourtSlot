import { ActivityIndicator, Pressable, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { colors } from '@/theme/colors';
import { radius } from '@/theme/radius';
import { spacing } from '@/theme/spacing';
import { fontFamilies, typography } from '@/theme/typography';

export type AppButtonVariant = 'primary' | 'dark' | 'outline' | 'soft' | 'danger' | 'disabled' | 'text';

type Props = {
  label: string;
  onPress?: () => void;
  variant?: AppButtonVariant;
  disabled?: boolean;
  loading?: boolean;
  leading?: React.ReactNode;
  style?: ViewStyle;
  accessibilityLabel?: string;
};

const variantStyles = {
  primary: { backgroundColor: colors.sun, borderColor: colors.sun, label: colors.ink },
  dark: { backgroundColor: colors.navy, borderColor: colors.navy, label: colors.surface },
  outline: { backgroundColor: colors.surface, borderColor: colors.ink, label: colors.ink },
  soft: { backgroundColor: colors.tintBlue, borderColor: colors.tintBlue, label: colors.ink },
  danger: { backgroundColor: colors.error, borderColor: colors.error, label: colors.surface },
  disabled: { backgroundColor: colors.disabled, borderColor: colors.disabled, label: colors.text2 },
  text: { backgroundColor: 'transparent', borderColor: 'transparent', label: colors.ink },
} as const;

export function AppButton({ label, onPress, variant = 'primary', disabled = false, loading = false, leading, style, accessibilityLabel }: Props) {
  const visual = disabled ? variantStyles.disabled : variantStyles[variant];
  const isDisabled = disabled || loading || variant === 'disabled';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      disabled={isDisabled}
      onPress={onPress}
      style={({ pressed }) => [styles.button, { backgroundColor: visual.backgroundColor, borderColor: visual.borderColor }, variant === 'text' && styles.textButton, pressed && !isDisabled && styles.pressed, style]}
    >
      {loading ? <ActivityIndicator color={visual.label} /> : (
        <View style={styles.content}>
          {leading}
          <Text style={[styles.label, { color: visual.label }]}>{label}</Text>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { minHeight: spacing.buttonHeight, paddingHorizontal: spacing.md, borderWidth: 1.5, borderRadius: radius.control, alignItems: 'center', justifyContent: 'center' },
  textButton: { borderWidth: 0, paddingHorizontal: spacing.xs },
  content: { minHeight: spacing.buttonHeight - 2, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.xs },
  label: { ...typography.labelAction, fontFamily: fontFamilies.bold },
  pressed: { opacity: 0.82 },
});
