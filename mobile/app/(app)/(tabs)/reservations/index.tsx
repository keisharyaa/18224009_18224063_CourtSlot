import { useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { AppBadge } from '@/components/AppBadge';
import { AppCard } from '@/components/AppCard';
import { AppHeader } from '@/components/AppHeader';
import { EmptyView } from '@/components/EmptyView';
import { ErrorView } from '@/components/ErrorView';
import { LoadingView } from '@/components/LoadingView';
import { ReservationCard } from '@/features/reservations/ReservationCard';
import { useMyReservations } from '@/features/reservations/reservationQueries';
import type { Reservation } from '@/features/reservations/types';
import { colors } from '@/theme/colors';
import { radius } from '@/theme/radius';
import { spacing } from '@/theme/spacing';
import { fontFamilies, typography } from '@/theme/typography';

type Tab = 'upcoming' | 'history';

export default function ReservationsScreen() {
  const router = useRouter();
  const { data, isLoading, isError, refetch, isRefetching } = useMyReservations();
  const [tab, setTab] = useState<Tab>('upcoming');

  const items = useMemo(() => (data ?? []).filter((reservation) => {
    const inPast = new Date(reservation.start).getTime() <= Date.now();
    return tab === 'upcoming'
      ? (reservation.status === 'CONFIRMED' || reservation.status === 'PENDING_PAYMENT') && !inPast
      : !((reservation.status === 'CONFIRMED' || reservation.status === 'PENDING_PAYMENT') && !inPast);
  }).sort((a, b) => tab === 'upcoming' ? a.start.localeCompare(b.start) : b.start.localeCompare(a.start)), [data, tab]);

  const openReservation = (reservation: Reservation) => router.push({ pathname: '/reservations/[reservationId]', params: { reservationId: reservation.id } });

  return (
    <View style={styles.page}>
      <AppHeader title="Reservasi Saya" subtitle="Kelola jadwalmu" />
      <View style={styles.segment}>
        <Pressable accessibilityRole="tab" accessibilityState={{ selected: tab === 'upcoming' }} onPress={() => setTab('upcoming')} style={[styles.segmentTab, tab === 'upcoming' && styles.segmentActive]}><Text style={[styles.segmentText, tab === 'upcoming' && styles.segmentTextActive]}>Mendatang</Text></Pressable>
        <Pressable accessibilityRole="tab" accessibilityState={{ selected: tab === 'history' }} onPress={() => setTab('history')} style={[styles.segmentTab, tab === 'history' && styles.segmentActive]}><Text style={[styles.segmentText, tab === 'history' && styles.segmentTextActive]}>Riwayat</Text></Pressable>
      </View>
      {isLoading ? <View style={styles.state}><LoadingView title="Memuat reservasi…" skeleton /></View> : isError ? <View style={styles.state}><ErrorView description="Daftar reservasi tidak dapat dimuat." onRetry={() => { void refetch(); }} /></View> : items.length === 0 ? (
        <View style={styles.state}>
          {tab === 'upcoming' ? <EmptyView title="Belum ada reservasi" description="Pesan lapangan, ruang baca, atau fasilitas publik." actionLabel="Jelajah Fasilitas" onAction={() => router.replace('/facilities')} /> : <EmptyView title="Belum ada riwayat" description="Reservasi yang dibatalkan akan muncul di sini." />}
        </View>
      ) : (
        <FlatList
          data={items}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => <ReservationCard reservation={item} onPress={() => openReservation(item)} />}
          contentContainerStyle={styles.list}
          ItemSeparatorComponent={() => <View style={styles.separator} />}
          ListHeaderComponent={tab === 'upcoming' && items[0]?.status === 'CONFIRMED' ? <AppCard style={styles.notice}><AppBadge label="Terkonfirmasi" variant="confirmed" /><Text style={styles.noticeText}>Pemesanan tercatat untuk fasilitas ini.</Text></AppCard> : <Text style={styles.count}>{items.length} reservasi</Text>}
          refreshing={isRefetching}
          onRefresh={() => { void refetch(); }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.cream },
  segment: { marginHorizontal: spacing.screen, marginTop: spacing.lg, padding: spacing.xxs, borderRadius: radius.chip, backgroundColor: colors.disabled, flexDirection: 'row' },
  segmentTab: { flex: 1, minHeight: 36, alignItems: 'center', justifyContent: 'center', borderRadius: radius.chip },
  segmentActive: { backgroundColor: colors.navy },
  segmentText: { ...typography.labelCaption, color: colors.text2 },
  segmentTextActive: { color: colors.surface, fontFamily: fontFamilies.bold },
  state: { flex: 1, justifyContent: 'center', paddingHorizontal: spacing.screen },
  list: { padding: spacing.screen, paddingBottom: spacing.xl },
  separator: { height: spacing.sm },
  count: { ...typography.labelCaption, color: colors.text2, marginBottom: spacing.sm },
  notice: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.sm, padding: spacing.sm },
  noticeText: { ...typography.labelCaption, color: colors.text2, flex: 1 },
});
