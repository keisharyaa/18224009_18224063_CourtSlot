import { Feather } from '@expo/vector-icons';
import { Pressable, StyleSheet, View } from 'react-native';
import { colors, layout, spacing } from '@/theme';
import { AppText } from './AppText';

export interface SectionHeaderProps {
  title: string;
  subtitle?: string;
  actionLabel?: string;
  onAction?: () => void;
}

/** Judul section + tautan "Lihat semua" (Figma 03_Beranda: "Reservasi Berikutnya · Lihat semua"). */
export function SectionHeader({ title, subtitle, actionLabel = 'Lihat semua', onAction }: SectionHeaderProps) {
  return (
    <View style={styles.row}>
      <View style={styles.texts}>
        <AppText variant="h3" accessibilityRole="header">
          {title}
        </AppText>
        {subtitle ? (
          <AppText variant="caption" color="textMuted">
            {subtitle}
          </AppText>
        ) : null}
      </View>
      {onAction ? (
        <Pressable onPress={onAction} hitSlop={layout.hitSlop} accessibilityRole="link" accessibilityLabel={`${actionLabel}: ${title}`} style={styles.action}>
          <AppText variant="captionStrong" style={styles.actionText}>
            {actionLabel}
          </AppText>
          <Feather name="chevron-right" size={14} color={colors.secondary} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: spacing.md, marginBottom: spacing.md },
  texts: { flex: 1, gap: 2 },
  action: { flexDirection: 'row', alignItems: 'center', gap: 2, paddingVertical: 2 },
  actionText: { color: colors.secondary },
});
