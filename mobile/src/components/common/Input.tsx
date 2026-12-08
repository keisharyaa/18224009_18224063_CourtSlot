import { Feather } from '@expo/vector-icons';
import { forwardRef, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View, type StyleProp, type TextInputInstance, type TextInputProps, type ViewStyle } from 'react-native';
import { colors, fontFamily, layout, radius, spacing } from '@/theme';
import { AppText } from './AppText';

type IconName = keyof typeof Feather.glyphMap;

export interface InputProps extends Omit<TextInputProps, 'style'> {
  label?: string;
  error?: string;
  hint?: string;
  icon?: IconName;
  /** Tampilkan tombol mata untuk password. */
  secureToggle?: boolean;
  containerStyle?: StyleProp<ViewStyle>;
}

/**
 * Figma 01/02: label tebal di atas, field putih radius 14 border abu,
 * error = latar rose + border merah + pesan merah kecil di bawah.
 */
export const Input = forwardRef<TextInputInstance, InputProps>(function Input(
  { label, error, hint, icon, secureToggle, secureTextEntry, containerStyle, onFocus, onBlur, editable = true, ...rest },
  ref,
) {
  const [focused, setFocused] = useState(false);
  const [hidden, setHidden] = useState(true);
  const isSecure = secureToggle ? hidden : secureTextEntry;

  const borderColor = error ? colors.dangerBorder : focused ? colors.secondary : colors.border;
  const backgroundColor = error ? colors.dangerBg : editable ? colors.surface : colors.surfaceMuted;

  return (
    <View style={[styles.wrap, containerStyle]}>
      {label ? (
        <AppText variant="label" style={styles.label}>
          {label}
        </AppText>
      ) : null}
      <View style={[styles.field, { borderColor, backgroundColor }, focused && !error && styles.focused]}>
        {icon ? <Feather name={icon} size={18} color={colors.textSecondary} style={styles.icon} /> : null}
        <TextInput
          ref={ref}
          editable={editable}
          placeholderTextColor={error ? colors.dangerBorder : colors.textMuted}
          selectionColor={colors.secondary}
          secureTextEntry={isSecure}
          accessibilityLabel={label}
          accessibilityHint={error}
          maxFontSizeMultiplier={1.4}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          style={styles.input}
          {...rest}
        />
        {secureToggle ? (
          <Pressable
            onPress={() => setHidden((h) => !h)}
            hitSlop={layout.hitSlop}
            accessibilityRole="button"
            accessibilityLabel={hidden ? 'Tampilkan password' : 'Sembunyikan password'}
          >
            <Feather name={hidden ? 'eye' : 'eye-off'} size={20} color={colors.textSecondary} />
          </Pressable>
        ) : null}
      </View>
      {error ? (
        <AppText variant="caption" color="dangerText" style={styles.message} accessibilityLiveRegion="polite">
          {error}
        </AppText>
      ) : hint ? (
        <AppText variant="caption" color="textMuted" style={styles.message}>
          {hint}
        </AppText>
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  wrap: { gap: spacing.xs + 2 },
  label: { color: colors.text },
  field: {
    minHeight: layout.controlHeight,
    borderWidth: 1.5,
    borderRadius: radius.md,
    paddingHorizontal: spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  focused: { borderWidth: 2 },
  icon: { marginRight: spacing.xxs },
  input: { flex: 1, fontFamily: fontFamily.body, fontSize: 15, color: colors.text, paddingVertical: spacing.md },
  message: { marginTop: -2 },
});
