import { Text, type TextProps } from 'react-native';
import { colors, typography, type ColorToken, type TypographyToken } from '@/theme';

export interface AppTextProps extends TextProps {
  variant?: TypographyToken;
  color?: ColorToken;
  align?: 'left' | 'center' | 'right';
}

/** Text dengan token tipografi. Membatasi font scaling agar layout Figma tidak pecah. */
export function AppText({ variant = 'body', color = 'text', align, style, maxFontSizeMultiplier = 1.4, ...rest }: AppTextProps) {
  return (
    <Text
      maxFontSizeMultiplier={maxFontSizeMultiplier}
      style={[typography[variant], { color: colors[color] }, align ? { textAlign: align } : null, style]}
      {...rest}
    />
  );
}
