// [DARI FIGMA] 16_Status_Server · Pink — digaya ulang ke token HiFi v2. Memakai GET /api/v1/health.
import { Feather } from '@expo/vector-icons';
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { AppHeader, AppText, Button, Card, ErrorState, ScreenContainer, Skeleton, StatusBadge, type BadgeTone } from '@/components/common';
import { getHealth } from '@/features/rencana/api';
import { useResource } from '@/hooks/useResource';
import { colors, radius, spacing } from '@/theme';

const TONE: Record<'ok' | 'degraded' | 'down', { label: string; tone: BadgeTone }> = {
  ok: { label: 'Tersedia', tone: 'success' },
  degraded: { label: 'Terlambat', tone: 'warning' },
  down: { label: 'Terputus', tone: 'danger' },
};

export default function StatusScreen() {
  const res = useResource((s) => getHealth(s), []);
  const header = <AppHeader title="Status Layanan" subtitle="Pemantauan kondisi" back mascot="bear" />;

  return (
    <ScreenContainer header={header} refreshing={res.refreshing} onRefresh={() => res.reload({ silent: true }).catch(() => {})}>
      {res.status === 'loading' ? (
        <>
          <Skeleton height={60} radius={radius.lg} />
          <Skeleton height={220} radius={radius.lg} />
        </>
      ) : res.status === 'error' ? (
        <>
          <Card tone="danger" style={styles.row}>
            <Feather name="wifi-off" size={18} color={colors.dangerText} />
            <View style={styles.flex}>
              <AppText variant="smallStrong" color="dangerText">
                Tidak dapat terhubung ke server
              </AppText>
              <AppText variant="caption" color="textSecondary">
                Periksa koneksi, lalu coba lagi.
              </AppText>
            </View>
          </Card>
          <ErrorState compact error={res.error} onRetry={() => res.reload()} />
        </>
      ) : res.data ? (
        <>
          <Card tone={res.data.status === 'ok' ? 'success' : 'warning'} style={styles.row}>
            <Feather name={res.data.status === 'ok' ? 'check-circle' : 'alert-triangle'} size={18} color={res.data.status === 'ok' ? colors.success : colors.warning} />
            <AppText variant="smallStrong" style={styles.flex}>
              {res.data.status === 'ok' ? 'Semua layanan berjalan normal' : 'Sebagian layanan terganggu'}
            </AppText>
          </Card>
          <Card style={styles.list}>
            <AppText variant="title">Status layanan</AppText>
            {Object.entries(res.data.services ?? { 'Core API (reservasi)': 'ok' as const }).map(([name, st]) => (
              <View key={name} style={styles.item}>
                <AppText variant="small" style={styles.flex}>
                  {name}
                </AppText>
                <StatusBadge {...TONE[st]} />
              </View>
            ))}
          </Card>
          <Card style={styles.list}>
            <AppText variant="title">Yang masih bisa dilakukan</AppText>
            <AppText variant="small">• Melihat reservasi tersimpan</AppText>
            <AppText variant="small">• Pesan baru menunggu koneksi</AppText>
          </Card>
        </>
      ) : null}
      <Button label="Coba Lagi" variant="navy" onPress={() => res.reload()} />
      <Button label="Lihat Reservasi Tersimpan" variant="secondary" onPress={() => router.navigate('/(tabs)/reservasi')} />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, gap: 2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  list: { gap: spacing.sm },
  item: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
});
