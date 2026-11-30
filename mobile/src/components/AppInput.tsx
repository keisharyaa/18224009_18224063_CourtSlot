import { ReactNode, useState } from 'react';
import { StyleSheet, Text, TextInput, TextInputProps, View, ViewStyle } from 'react-native';
import { colors } from '@/theme/colors';
import { radius } from '@/theme/radius';
import { spacing } from '@/theme/spacing';
import { fontFamilies, typography } from '@/theme/typography';

type Props = TextInputProps & {
  label?: string;
  error?: string;
  helperText?: string;
  leading?: ReactNode;
  trailing?: ReactNode;
  containerStyle?: ViewStyle;
};

export function AppInput({ label, error, helperText, leading, trailing, containerStyle, style, ...inputProps }: Props) {
  const [focused, setFocused] = useState(false);
  const hasError = Boolean(error);
  return (
    <View style={[styles.container, containerStyle]}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <View style={[styles.ring, focused && !hasError && styles.focusRing, hasError && styles.errorRing]}>
        <View style={[styles.field, focused && !hasError && styles.focusField, hasError && styles.errorField]}>
          {leading ? <View style={styles.adornment}>{leading}</View> : null}
          <TextInput
            {...inputProps}
            accessibilityLabel={inputProps.accessibilityLabel ?? label}
            onFocus={(event) => { setFocused(true); inputProps.onFocus?.(event); }}
            onBlur={(event) => { setFocused(false); inputProps.onBlur?.(event); }}
            placeholderTextColor={colors.text2}
            style={[styles.input, style]}
          />
          {trailing ? <View style={styles.adornment}>{trailing}</View> : null}
        </View>
      </View>
      {error ? <Text accessibilityRole="alert" style={styles.errorText}>{error}</Text> : helperText ? <Text style={styles.helper}>{helperText}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { width: '100%', alignSelf: 'stretch', gap: spacing.xs },
  label: { ...typography.bodySmall, fontFamily: fontFamilies.bold, color: colors.ink },
  ring: { borderWidth: 3, borderColor: 'transparent', borderRadius: radius.control },
  focusRing: { borderColor: colors.sky },
  errorRing: { borderColor: 'transparent' },
  field: { width: '100%', minHeight: spacing.inputHeight, flexDirection: 'row', alignItems: 'center', gap: spacing.xs, paddingHorizontal: spacing.md, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.inputLine, borderRadius: radius.control },
  focusField: { borderColor: colors.navy },
  errorField: { backgroundColor: colors.errorTint, borderColor: colors.error },
  input: { flex: 1, minWidth: 0, minHeight: spacing.inputHeight - 2, paddingVertical: 0, color: colors.ink, ...typography.bodySmall, fontFamily: fontFamilies.regular },
  adornment: { alignItems: 'center', justifyContent: 'center' },
  errorText: { ...typography.labelCaption, color: colors.error },
  helper: { ...typography.labelCaption, color: colors.text2 },
});
