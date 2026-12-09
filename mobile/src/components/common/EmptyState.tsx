import { StyleSheet, View } from 'react-native';
import { spacing } from '@/theme';
import { AppText } from './AppText';
import { Button } from './Button';
import { Mascot, type MascotMood } from './Mascot';

export interface EmptyStateProps {
  title: string;
  message?: string;
  actionLabel?: string;
  onAction?: () => void;
  mood?: MascotMood;
  compact?: boolean;
}

/** Figma 14 · Reservasi kosong: beruang mengantuk + judul + tombol kuning. */
export function EmptyState({ title, message, actionLabel, onAction, mood = 'sleepy', compact }: EmptyStateProps) {
  return (
    <View style={[styles.wrap, compact && styles.compact]} accessibilityRole="summary">
      <Mascot kind="bear" mood={mood} size={compact ? 64 : 104} />
      <AppText variant={compact ? 'title' : 'h3'} align="center">
        {title}
      </AppText>
      {message ? (
        <AppText variant="small" color="textSecondary" align="center" style={styles.msg}>
          {message}
        </AppText>
      ) : null}
      {actionLabel && onAction ? <Button label={actionLabel} onPress={onAction} fullWidth={false} style={styles.btn} size={compact ? 'sm' : 'md'} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', paddingVertical: spacing.xxxl, paddingHorizontal: spacing.xl, gap: spacing.sm },
  compact: { paddingVertical: spacing.lg },
  msg: { maxWidth: 280 },
  btn: { alignSelf: 'center', marginTop: spacing.sm, minWidth: 180 },
});
