import { StyleSheet, View } from 'react-native';
import { ApiError } from '@/services/api';
import { spacing } from '@/theme';
import { AppText } from './AppText';
import { Button } from './Button';
import { Mascot } from './Mascot';

export interface ErrorStateProps {
  error?: unknown;
  title?: string;
  message?: string;
  onRetry?: () => void;
  compact?: boolean;
}

function describe(error: unknown): { title: string; message: string } {
  if (error instanceof ApiError) {
    if (error.kind === 'network' || error.kind === 'timeout') return { title: 'Tidak dapat terhubung', message: 'Periksa koneksi, lalu coba lagi.' };
    if (error.kind === 'not_found') return { title: 'Data tidak ditemukan', message: error.message };
    if (error.kind === 'server') return { title: 'Server sedang bermasalah', message: 'Coba beberapa saat lagi.' };
    return { title: 'Terjadi kesalahan', message: error.message };
  }
  return { title: 'Terjadi kesalahan', message: 'Coba lagi beberapa saat lagi.' };
}

/** Figma 15 · Gagal terhubung: beruang cemas + "Coba Lagi" navy. */
export function ErrorState({ error, title, message, onRetry, compact }: ErrorStateProps) {
  const d = describe(error);
  return (
    <View style={[styles.wrap, compact && styles.compact]} accessibilityRole="alert">
      <Mascot kind="bear" mood="worried" size={compact ? 56 : 96} />
      <AppText variant={compact ? 'title' : 'h3'} align="center">
        {title ?? d.title}
      </AppText>
      <AppText variant="small" color="textSecondary" align="center" style={styles.msg}>
        {message ?? d.message}
      </AppText>
      {onRetry ? <Button label="Coba Lagi" variant="navy" onPress={onRetry} fullWidth={false} size={compact ? 'sm' : 'md'} style={styles.btn} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', paddingVertical: spacing.xxxl, paddingHorizontal: spacing.xl, gap: spacing.sm },
  compact: { paddingVertical: spacing.lg },
  msg: { maxWidth: 280 },
  btn: { alignSelf: 'center', marginTop: spacing.sm, minWidth: 160 },
});
