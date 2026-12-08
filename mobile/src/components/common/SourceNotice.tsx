import { Feather } from '@expo/vector-icons';
import { StyleSheet, View } from 'react-native';
import type { SourceStatus } from '@/services/types';
import { colors, radius, spacing } from '@/theme';
import { AppText } from './AppText';
import { Button } from './Button';

/**
 * Panel untuk sumber eksternal yang tidak "available".
 * Prinsip: data tidak tersedia ≠ aman. Teks selalu menyuruh pengguna tetap waspada.
 */
export function SourceNotice({
  status,
  source,
  message,
  onRetry,
}: {
  status: Exclude<SourceStatus, 'available'>;
  source: string;
  message?: string | null;
  onRetry?: () => void;
}) {
  const notCovered = status === 'not_covered';
  return (
    <View style={[styles.box, notCovered ? styles.neutral : styles.error]} accessibilityRole="alert">
      <Feather name={notCovered ? 'map' : 'cloud-off'} size={20} color={notCovered ? colors.neutralText : colors.dangerText} />
      <View style={styles.texts}>
        <AppText variant="label">{notCovered ? `${source} belum mencakup area ini` : `Data ${source} gagal dimuat`}</AppText>
        <AppText variant="caption" color="textSecondary">
          {message ? `${message} ` : ''}
          {notCovered
            ? 'Belum ada data bukan berarti kondisi aman. Cek kondisi langsung sebelum beraktivitas.'
            : 'Kondisi belum diketahui, jangan anggap aman.'}
        </AppText>
        {onRetry && !notCovered ? <Button label="Coba lagi" variant="ghost" size="sm" fullWidth={false} onPress={onRetry} icon="refresh-cw" style={styles.retry} /> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { flexDirection: 'row', gap: spacing.md, padding: spacing.lg, borderRadius: radius.lg, borderWidth: 1 },
  neutral: { backgroundColor: colors.backgroundAlt, borderColor: colors.borderSoft },
  error: { backgroundColor: colors.dangerBg, borderColor: colors.dangerBorder },
  texts: { flex: 1, gap: spacing.xs },
  retry: { paddingHorizontal: 0, marginTop: -4, minHeight: 32 },
});
