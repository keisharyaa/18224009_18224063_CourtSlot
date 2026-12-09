// [DESAIN BARU] Beranda hub — mengikuti struktur 03_Beranda · Pink, digaya ulang dengan token HiFi v2.
import { Feather } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useRef } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import {
  ALERT_BADGE,
  AppHeader,
  AppText,
  Button,
  Card,
  EmptyState,
  ErrorState,
  FadeInView,
  PressableScale,
  RESERVATION_BADGE,
  ScreenContainer,
  SectionHeader,
  Skeleton,
  SourceNotice,
  StatusBadge,
  useToast,
} from '@/components/common';
import { EventCarouselCard } from '@/features/acara/components/EventCard';
import { useAuth } from '@/features/auth/AuthContext';
import { getHomeSummary } from '@/features/beranda/api';
import { getFacilities } from '@/features/fasilitas/api';
import { FacilityMiniCard } from '@/features/fasilitas/components/FacilityCard';
import { ALERT_ADVICE } from '@/features/lingkungan/api';
import { getMyReservations } from '@/features/reservasi/api';
import type { Reservation } from '@/features/reservasi/types';
import { useResource } from '@/hooks/useResource';
import { colors, layout, radius, spacing } from '@/theme';
import { firstName, formatDateLong, formatDateMedium, formatRelative, formatTimeRange, greeting, parseISODate } from '@/utils/format';

function nextReservation(list: Reservation[] | null): Reservation | null {
  if (!list) return null;
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  return (
    list
      .filter((r) => (r.status === 'CONFIRMED' || r.status === 'PENDING_PAYMENT') && parseISODate(r.date) >= now)
      .sort((a, b) => `${a.date}${a.start_time}`.localeCompare(`${b.date}${b.start_time}`))[0] ?? null
  );
}

export default function HomeScreen() {
  const { user } = useAuth();
  const toast = useToast();
  const summary = useResource((s) => getHomeSummary(s), []);
  const facilities = useResource((s) => getFacilities({}, s), []);
  const reservations = useResource((s) => getMyReservations(s), []);
  const refreshing = summary.refreshing || facilities.refreshing || reservations.refreshing;

  // Perbarui reservasi diam-diam saat kembali ke tab (mis. setelah membuat/membatalkan).
  const firstFocus = useRef(true);
  useFocusEffect(
    useCallback(() => {
      if (firstFocus.current) {
        firstFocus.current = false;
        return;
      }
      reservations.reload({ silent: true }).catch(() => {});
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []),
  );

  const onRefresh = async () => {
    const results = await Promise.allSettled([summary.reload({ silent: true }), facilities.reload({ silent: true }), reservations.reload({ silent: true })]);
    if (results.some((r) => r.status === 'rejected')) toast.show({ title: 'Sebagian data gagal diperbarui', message: 'Bagian lain tetap ditampilkan.', tone: 'error' });
  };

  const upcoming = useMemo(() => nextReservation(reservations.data), [reservations.data]);
  const aeriva = summary.data?.aeriva;
  const events = summary.data?.localloop;

  return (
    <ScreenContainer
      withTabBar
      refreshing={refreshing}
      onRefresh={onRefresh}
      header={
        <AppHeader
          title={`Halo, ${firstName(user?.name)}`}
          subtitle={`${greeting()} · ${formatDateLong(new Date())}`}
          mascot={null}
          right={
            <PressableScale
              onPress={() => router.navigate('/(tabs)/reservasi')}
              style={styles.quick}
              accessibilityRole="button"
              accessibilityLabel="Buka Reservasi Saya"
            >
              <Feather name="file-text" size={18} color={colors.onPrimary} />
              <AppText variant="captionStrong">Reservasi</AppText>
            </PressableScale>
          }
        />
      }
    >
      {/* 1. Reservasi mendatang / Rencana Kunjungan */}
      <FadeInView index={0}>
        {reservations.status === 'loading' ? (
          <Skeleton height={120} radius={radius.lg} />
        ) : upcoming ? (
          <UpcomingCard reservation={upcoming} />
        ) : null}
      </FadeInView>

      {/* 2. Ringkasan AERIVA */}
      <FadeInView index={1}>
        <SectionHeader title="Kondisi lingkungan hari ini" subtitle={`Sumber: ${aeriva?.source ?? 'AERIVA'}`} />
        {summary.status === 'loading' ? (
          <Skeleton height={132} radius={radius.lg} />
        ) : summary.status === 'error' ? (
          <SourceNotice status="error" source="AERIVA" message="Integrator tidak merespons." onRetry={() => summary.reload()} />
        ) : aeriva?.status === 'available' && aeriva.data ? (
          <Card onPress={() => router.push('/environment')} accessibilityLabel="Buka Prakiraan Lingkungan" accessibilityHint="Lihat detail per periode" style={styles.aeriva}>
            <View style={styles.aerivaTop}>
              <StatusBadge {...ALERT_BADGE[aeriva.data.level]} size="md" />
              <AppText variant="caption" color="textMuted">
                {aeriva.data.area_name} · {formatRelative(aeriva.updated_at)}
              </AppText>
            </View>
            <AppText variant="title">{aeriva.data.headline}</AppText>
            <AppText variant="small" color="textSecondary">
              {ALERT_ADVICE[aeriva.data.level]}
            </AppText>
            <View style={styles.aerivaRow}>
              <View style={styles.metric}>
                <AppText variant="caption" color="textMuted">
                  {aeriva.data.main_indicator.label}
                </AppText>
                <AppText variant="label">{aeriva.data.main_indicator.value}</AppText>
              </View>
              {aeriva.data.recommended_time ? (
                <View style={[styles.metric, styles.metricHighlight]}>
                  <AppText variant="caption" color="textMuted">
                    Waktu disarankan
                  </AppText>
                  <AppText variant="label">{formatTimeRange(aeriva.data.recommended_time.start, aeriva.data.recommended_time.end)}</AppText>
                </View>
              ) : null}
              <Feather name="chevron-right" size={20} color={colors.text} />
            </View>
          </Card>
        ) : (
          <SourceNotice status={aeriva?.status === 'not_covered' ? 'not_covered' : 'error'} source="AERIVA" message={aeriva?.message} onRetry={() => summary.reload()} />
        )}
      </FadeInView>

      {/* 3. Acara publik LocalLoop */}
      <FadeInView index={2}>
        <SectionHeader title="Acara publik" subtitle={`Sumber: ${events?.source ?? 'LocalLoop'}`} onAction={() => router.push('/events')} />
        {summary.status === 'loading' ? (
          <View style={styles.row}>
            <Skeleton width={220} height={190} radius={radius.lg} />
            <Skeleton width={220} height={190} radius={radius.lg} />
          </View>
        ) : summary.status === 'error' ? (
          <SourceNotice status="error" source="LocalLoop" message="Integrator tidak merespons." onRetry={() => summary.reload()} />
        ) : events?.status === 'available' ? (
          events.data && events.data.items.length > 0 ? (
            <FlatList
              horizontal
              data={events.data.items.slice(0, 5)}
              keyExtractor={(e) => e.id}
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.carousel}
              style={styles.bleed}
              renderItem={({ item }) => <EventCarouselCard event={item} onPress={() => router.push({ pathname: '/events/[id]', params: { id: item.id } })} />}
            />
          ) : (
            <Card tone="muted">
              <EmptyState compact title="Belum ada acara terdekat" message="Cek lagi nanti untuk agenda kota terbaru." />
            </Card>
          )
        ) : (
          <SourceNotice status={events?.status === 'not_covered' ? 'not_covered' : 'error'} source="LocalLoop" message={events?.message} onRetry={() => summary.reload()} />
        )}
      </FadeInView>

      {/* 4. Fasilitas CourtSlot */}
      <FadeInView index={3}>
        <SectionHeader title="Fasilitas publik" subtitle="Pesan lapangan, ruang baca, atau taman" onAction={() => router.navigate('/(tabs)/jelajah')} />
        {facilities.status === 'loading' ? (
          <View style={styles.row}>
            <Skeleton width={168} height={168} radius={radius.lg} />
            <Skeleton width={168} height={168} radius={radius.lg} />
          </View>
        ) : facilities.status === 'error' ? (
          <Card tone="muted">
            <ErrorState compact error={facilities.error} onRetry={() => facilities.reload()} />
          </Card>
        ) : facilities.data && facilities.data.length > 0 ? (
          <FlatList
            horizontal
            data={facilities.data.slice(0, 8)}
            keyExtractor={(f) => String(f.id)}
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.carousel}
            style={styles.bleed}
            renderItem={({ item }) => <FacilityMiniCard facility={item} onPress={() => router.push({ pathname: '/facility/[id]', params: { id: String(item.id) } })} />}
          />
        ) : (
          <Card tone="muted">
            <EmptyState compact title="Belum ada fasilitas" message="Katalog fasilitas kosong." />
          </Card>
        )}
      </FadeInView>

      {/* 5. Jelajah cepat (dari 03_Beranda · Pink) */}
      <FadeInView index={4}>
        <SectionHeader title="Jelajah cepat" />
        <View style={styles.quickGrid}>
          {(
            [
              { label: 'Lapangan', icon: 'calendar' },
              { label: 'Perpus', icon: 'book-open' },
              { label: 'Taman', icon: 'map-pin' },
              { label: 'Gedung', icon: 'home' },
            ] as const
          ).map((q) => (
            <PressableScale
              key={q.label}
              style={styles.quickItem}
              onPress={() => router.navigate({ pathname: '/(tabs)/jelajah', params: { type: q.label === 'Perpus' ? 'perpustakaan' : q.label.toLowerCase() } })}
              accessibilityRole="button"
              accessibilityLabel={`Jelajah ${q.label}`}
            >
              <Feather name={q.icon} size={20} color={colors.secondary} />
              <AppText variant="caption">{q.label}</AppText>
            </PressableScale>
          ))}
        </View>
      </FadeInView>
    </ScreenContainer>
  );
}

function UpcomingCard({ reservation }: { reservation: Reservation }) {
  const pending = reservation.status === 'PENDING_PAYMENT';
  return (
    <Card tone={pending ? 'warning' : 'surface'} style={styles.upcoming}>
      <View style={styles.upTop}>
        <AppText variant="captionStrong" color="textSecondary">
          {pending ? 'Selesaikan pembayaran' : 'Reservasi berikutnya'}
        </AppText>
        <StatusBadge {...RESERVATION_BADGE[reservation.status]} />
      </View>
      <AppText variant="h3">
        {reservation.unit_name ? `${reservation.unit_name} · ` : ''}{reservation.facility_name}
      </AppText>
      <AppText variant="small" color="textSecondary">
        {formatDateMedium(reservation.date)} · {formatTimeRange(reservation.start_time, reservation.end_time)}
      </AppText>
      <View style={styles.upActions}>
        {pending ? (
          <Button label="Bayar sekarang" size="sm" style={styles.flex} onPress={() => router.push({ pathname: '/reservation/payment/[id]', params: { id: String(reservation.id) } })} />
        ) : (
          <>
            <Button label="Lihat QR" variant="navy" size="sm" icon="maximize" style={styles.flex} onPress={() => router.push({ pathname: '/reservation/[id]', params: { id: String(reservation.id) } })} />
            <Button label="Rencana" variant="secondary" size="sm" icon="cloud" style={styles.flex} onPress={() => router.push({ pathname: '/reservation/plan/[id]', params: { id: String(reservation.id) } })} />
          </>
        )}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  quick: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    backgroundColor: colors.primary,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderWidth: 1.5,
    borderColor: colors.text,
  },
  row: { flexDirection: 'row', gap: spacing.md },
  bleed: { marginHorizontal: -layout.screenPadding },
  carousel: { gap: spacing.md, paddingHorizontal: layout.screenPadding, paddingBottom: spacing.xs },
  aeriva: { gap: spacing.sm },
  aerivaTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  aerivaRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: spacing.xs },
  metric: { flex: 1, padding: spacing.sm + 2, borderRadius: radius.md, backgroundColor: colors.backgroundAlt, gap: 2 },
  metricHighlight: { backgroundColor: colors.successBg },
  upcoming: { gap: spacing.xs },
  upTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  upActions: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm },
  quickGrid: { flexDirection: 'row', gap: spacing.sm },
  quickItem: {
    flex: 1,
    alignItems: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.borderSoft,
  },
});
