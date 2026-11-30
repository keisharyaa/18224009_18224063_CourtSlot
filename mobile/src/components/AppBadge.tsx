import { StyleSheet, Text, View, ViewStyle } from 'react-native';
import { colors } from '@/theme/colors';
import { radius } from '@/theme/radius';
import { spacing } from '@/theme/spacing';
import { fontFamilies, typography } from '@/theme/typography';

export type AppBadgeVariant = 'active' | 'outline' | 'available' | 'confirmed' | 'nearlyFull' | 'occupied' | 'absent' | 'warning';

type Props = { label: string; variant?: AppBadgeVariant; style?: ViewStyle };

const badgeColors = {
  active: { backgroundColor: colors.navy, borderColor: colors.navy, text: colors.surface },
  outline: { backgroundColor: colors.surface, borderColor: colors.border, text: colors.ink },
  available: { backgroundColor: colors.successTint, borderColor: colors.success, text: colors.successInk },
  confirmed: { backgroundColor: colors.tintSun, borderColor: colors.sunLine, text: colors.ink },
  nearlyFull: { backgroundColor: colors.warningTint, borderColor: colors.warning, text: colors.ink },
  occupied: { backgroundColor: colors.disabled, borderColor: colors.disabled, text: colors.text2 },
  absent: { backgroundColor: colors.errorTint, borderColor: colors.error, text: colors.errorInk },
  warning: { backgroundColor: colors.warningTint, borderColor: colors.warning, text: colors.ink },
} as const;

export function AppBadge({ label, variant = 'outline', style }: Props) {
  const token = badgeColors[variant];
  return <View style={[styles.badge, { backgroundColor: token.backgroundColor, borderColor: token.borderColor }, style]}><Text style={[styles.label, { color: token.text }]}>{label}</Text></View>;
}

const styles = StyleSheet.create({
  badge: { minHeight: 32, alignSelf: 'flex-start', alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.md, borderWidth: 1, borderRadius: radius.chip },
  label: { ...typography.labelCaption, fontFamily: fontFamilies.bold },
});
