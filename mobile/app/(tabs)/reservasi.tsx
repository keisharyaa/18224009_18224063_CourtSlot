// [DARI FIGMA] 07 · Reservasi (setelah konfirmasi), 10 · Riwayat, 14 · Reservasi kosong — HiFi v2
import { Feather } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useRef, useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppHeader, AppText, Card, EmptyState, ErrorState, SegmentedControl, SkeletonList, useToast } from '@/components/common';
import { getMyReservations } from '@/features/reservasi/api';
import { ReservationCard } from '@/features/reservasi/components/ReservationCard';
import { ACTIVE_STATUSES, type Reservation } from '@/features/reservasi/types';
import { useResource } from '@/hooks/useResource';
import { colors, layout, spacing } from '@/theme';
import { parseISODate } from '@/utils/format';

type Tab = 'upcoming' | 'history';

function split(list: Reservation[]) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const upcoming = list
    .filter((r) => ACTIVE_STATUSES.includes(r.status) && parseISODate(r.date) >= today)
    .sort((a, b) => `${a.date}${a.start_time}`.localeCompare(`${b.date}${b.start_time}`));
  const ids = new Set(upcoming.map((r) => r.id));
  const history = list.filter((r) => !ids.has(r.id)).sort((a, b) => `${b.date}${b.start_time}`.localeCompare(`${a.date}${a.start_time}`));
  return { upcoming, history };
}

export default function ReservasiScreen() {
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const [tab, setTab] = useState<Tab>('upcoming');
  const res = useResource((s) => getMyReservations(s), []);

  const firstFocus = useRef(true);
  useFocusEffect(
    useCallback(() => {
      if (firstFocus.current) {
        firstFocus.current = false;
        return;
      }
      res.reload({ silent: true }).catch(() => {});
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []),
  );

  const { upcoming, history } = useMemo(() => split(res.data ?? []), [res.data]);
  const data = tab === 'upcoming' ? upcoming : history;

  const open = (r: Reservation) =>
    r.status === 'PENDING_PAYMENT'
      ? router.push({ pathname: '/reservation/payment/[id]', params: { id: String(r.id) } })
      : router.push({ pathname: '/reservation/[id]', params: { id: String(r.id) } });

  return (
    <View style={styles.flex}>
      <AppHeader title="Reservasi Saya" subtitle="Kelola jadwalmu" mascot="sun" />
      <FlatList
        data={res.status === 'success' ? data : []}
        keyExtractor={(r) => String(r.id)}
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + layout.tabBarHeight + spacing.xxl }]}
        ItemSeparatorComponent={() => <View style={styles.sep} />}
        refreshControl={
          <RefreshControl
            refreshing={res.refreshing}
            onRefresh={() => res.reload({ silent: true }).catch(() => toast.show({ title: 'Gagal memperbarui', tone: 'error' }))}
            tintColor={colors.secondary}
            colors={[colors.secondary]}
          />
        }
        ListHeaderComponent={
          <View style={styles.header}>
            <SegmentedControl
              options={[
                { key: 'upcoming', label: 'Mendatang' },
                { key: 'history', label: 'Riwayat' },
              ]}
              value={tab}
              onChange={setTab}
            />
            {res.status === 'success' && data.length > 0 ? (
              <AppText variant="caption" color="textMuted">
                {tab === 'upcoming' ? `${upcoming.length} reservasi aktif` : 'Riwayat terbaru'}
              </AppText>
            ) : null}
          </View>
        }
        renderItem={({ item }) => <ReservationCard reservation={item} onPress={() => open(item)} />}
        ListFooterComponent={
          res.status === 'success' && tab === 'upcoming' && upcoming.length > 0 ? (
            <Card tone="warning" style={styles.tip}>
              <Feather name="maximize" size={18} color={colors.warning} />
              <View style={styles.flex1}>
                <AppText variant="smallStrong">Check-in lewat QR di detail reservasi</AppText>
                <AppText variant="caption" color="textSecondary">
                  Tunjukkan untuk memindai di lokasi, tenggang 15 menit.
                </AppText>
              </View>
            </Card>
          ) : undefined
        }
        ListEmptyComponent={
          res.status === 'loading' ? (
            <SkeletonList count={3} />
          ) : res.status === 'error' ? (
            <ErrorState error={res.error} onRetry={() => res.reload()} />
          ) : tab === 'upcoming' ? (
            <EmptyState title="Belum ada reservasi" message="Pesan lapangan, ruang baca, atau taman." actionLabel="Jelajah Fasilitas" onAction={() => router.navigate('/(tabs)/jelajah')} />
          ) : (
            <EmptyState title="Riwayat masih kosong" message="Reservasi yang selesai atau dibatalkan akan muncul di sini." />
          )
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.background },
  flex1: { flex: 1, gap: 2 },
  content: { paddingHorizontal: layout.screenPadding, paddingTop: spacing.lg },
  header: { gap: spacing.md, marginBottom: spacing.md },
  sep: { height: spacing.md },
  tip: { flexDirection: 'row', gap: spacing.md, alignItems: 'center', marginTop: spacing.lg },
});
