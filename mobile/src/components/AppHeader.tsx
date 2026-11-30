import { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '@/theme/colors';
import { spacing } from '@/theme/spacing';
import { fontFamilies, typography } from '@/theme/typography';

type Props = { title: string; subtitle?: string; onBack?: () => void; rightAdornment?: ReactNode };

export function AppHeader({ title, subtitle, onBack, rightAdornment }: Props) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.header, { paddingTop: Math.max(insets.top, spacing.xs), minHeight: Math.max(133, insets.top + 76) }]}>
      <View style={styles.row}>
        {onBack ? <Pressable accessibilityRole="button" accessibilityLabel="Kembali" hitSlop={10} onPress={onBack} style={styles.back}><Feather name="arrow-left" size={24} color={colors.ink} /></Pressable> : null}
        <View style={styles.copy}>
          <Text style={styles.title} numberOfLines={1}>{title}</Text>
          {subtitle ? <Text style={styles.subtitle} numberOfLines={2}>{subtitle}</Text> : null}
        </View>
        {rightAdornment ?? null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { paddingHorizontal: spacing.screen, paddingBottom: 18, backgroundColor: colors.brand, borderBottomLeftRadius: 20, borderBottomRightRadius: 20, position: 'relative' },
  row: { flex: 1, minHeight: 58, flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  back: { width: spacing.touchTarget, height: spacing.touchTarget, alignItems: 'center', justifyContent: 'center' },
  copy: { flex: 1, justifyContent: 'center' },
  title: { ...typography.titleSection, fontFamily: fontFamilies.bold, color: colors.ink },
  subtitle: { ...typography.labelCaption, color: colors.ink, marginTop: 1 },
});
