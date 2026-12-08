// [DARI FIGMA] 08 · Detail reservasi, 09 · Pembatalan (sheet) — HiFi v2
// + tombol "Rencana Kunjungan" dari 10_Detail_Reservasi · Pink
import { Feather } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  AppHeader,
  AppText,
  BottomSheet,
  Button,
  Card,
  Chip,
  ErrorState,
  RESERVATION_BADGE,
  ScreenContainer,
  Skeleton,
  StatusBadge,
  useToast,
} from '@/components/common';
import { cancelReservation, getReservation } from '@/features/reservasi/api';
import { useResource } from '@/hooks/useResource';
import { toErrorMessage } from '@/services/api';
import { colors, radius, spacing } from '@/theme';
import { formatDateMedium, formatTime, formatTimeRange } from '@/utils/format';
import { haptics } from '@/utils/haptics';

const REASONS = ['Jadwal berubah', 'Cuaca', 'Lainnya'] as const;

export default function ReservationDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const rid = id;
  const toast = useToast();
  const res = useResource((s) => getReservation(rid, s), [rid]);
  const [sheet, setSheet] = useState(false);
  const [reason, setReason] = useState<(typeof REASONS)[number] | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const inFlight = useRef(false);

  const doCancel = async () => {
    if (inFlight.current || !res.data) return;
    inFlight.current = true;
    setCancelling(true);
    try {
      const result = await cancelReservation(rid, { reason });
      haptics.success();
      setSheet(false);
      toast.show({
        title: 'Reservasi dibatalkan',
        message: result.refund_required
          ? result.refund_note ?? 'Pengembalian diproses instansi melalui kanal resmi di luar aplikasi.'
          : 'Slot reservasi dilepas kembali.',
        tone: 'success',
      });
      router.navigate('/(tabs)/reservasi');
    } catch (e) {
      haptics.error();
      toast.show({ title: 'Gagal membatalkan', message: toErrorMessage(e), tone: 'error' });
    } finally {
      inFlight.current = false;
      setCancelling(false);
    }
  };

  if (res.status === 'loading') {
    return (
      <ScreenContainer header={<AppHeader title="Detail Reservasi" back mascot="bear" />}>
        <Skeleton width={120} height={24} radius={radius.pill} />
        <Skeleton height={260} radius={radius.lg} />
        <Skeleton height={160} radius={radius.lg} />
      </ScreenContainer>
    );
  }
  if (res.status === 'error' || !res.data) {
    return (
      <ScreenContainer header={<AppHeader title="Detail Reservasi" back mascot="bear" mascotMood="worried" />}>
        <ErrorState error={res.error} onRetry={() => res.reload()} />
      </ScreenContainer>
    );
  }

  const r = res.data;
  const confirmed = r.status === 'CONFIRMED';
  const cancellable = r.status === 'CONFIRMED' || r.status === 'PENDING_PAYMENT';

  return (
    <ScreenContainer
      header={<AppHeader title="Detail Reservasi" subtitle={r.code} back mascot="bear" />}
      refreshing={res.refreshing}
      onRefresh={() => res.reload({ silent: true }).catch(() => {})}
    >
      <StatusBadge {...RESERVATION_BADGE[r.status]} size="md" />

      {r.status === 'PENDING_PAYMENT' ? (
        <Card tone="warning" style={styles.notice}>
          <Feather name="clock" size={20} color={colors.warning} />
          <View style={styles.flex}>
            <AppText variant="smallStrong">Menunggu pembayaran simulasi</AppText>
            <AppText variant="caption" color="textSecondary">
              Reservasi akan terkonfirmasi setelah CourtSlot menyelesaikan simulasi pembayaran.
            </AppText>
          </View>
        </Card>
      ) : null}
      {r.status === 'EXPIRED_UNPAID' ? (
        <Card tone="muted" style={styles.notice}>
          <Feather name="x-circle" size={20} color={colors.textSecondary} />
          <View style={styles.flex}>
            <AppText variant="smallStrong">Waktu pembayaran habis</AppText>
            <AppText variant="caption" color="textSecondary">
              Slot sudah dilepas. Pesan ulang bila masih tersedia.
            </AppText>
          </View>
        </Card>
      ) : null}
      {r.status === 'CANCELLED' ? (
        <Card tone="muted" style={styles.notice}>
          <Feather name="x-circle" size={20} color={colors.textSecondary} />
          <View style={styles.flex}>
            <AppText variant="smallStrong">Reservasi dibatalkan</AppText>
            <AppText variant="caption" color="textSecondary">
              {r.refund_required
                ? 'Pengembalian diproses instansi melalui kanal resmi di luar aplikasi.'
                : 'Slot reservasi telah dilepas.'}
            </AppText>
          </View>
        </Card>
      ) : null}

      <Card style={styles.info}>
        <Row label="Fasilitas" value={r.facility_name} />
        {r.unit_name ? <Row label="Unit" value={r.unit_name} /> : null}
        <Row label="Tanggal" value={formatDateMedium(r.date)} />
        <Row label="Waktu" value={formatTimeRange(r.start_time, r.end_time)} />
        <Row label="Peserta" value={`${r.participants} orang`} />
        {r.total_price > 0 ? <Row label="Biaya" value={`Rp${r.total_price.toLocaleString('id-ID')}`} /> : null}
      </Card>

      {r.status === 'PENDING_PAYMENT' ? (
        <Button label="Lanjutkan Pembayaran" icon="credit-card" onPress={() => router.push({ pathname: '/reservation/payment/[id]', params: { id: String(r.id) } })} />
      ) : null}
      {r.status === 'EXPIRED_UNPAID' && r.facility_id ? (
        <Button label="Pesan Ulang" onPress={() => router.push({ pathname: '/facility/[id]', params: { id: String(r.facility_id) } })} />
      ) : null}
      {confirmed ? (
        <Button label="Rencana Kunjungan" variant="navy" icon="cloud" onPress={() => router.push({ pathname: '/reservation/plan/[id]', params: { id: String(r.id) } })} />
      ) : null}
      {cancellable ? (
        <>
          <Button
            label="Batalkan Reservasi"
            variant="dangerOutline"
            onPress={() => {
              haptics.light();
              setSheet(true);
            }}
          />
          <AppText variant="caption" color="textMuted" align="center">
            Pembatalan tersedia sebelum waktu mulai; keputusan akhir mengikuti status di CourtSlot.
          </AppText>
        </>
      ) : null}

      <BottomSheet visible={sheet} onClose={() => setSheet(false)} dismissable={!cancelling}>
        <AppText variant="h2">Batalkan reservasi?</AppText>
        <AppText variant="small" color="textSecondary">
          {r.unit_name ? `${r.unit_name} · ` : ''}{formatDateMedium(r.date)} · {formatTime(r.start_time)}
        </AppText>
        <AppText variant="label">Alasan (opsional)</AppText>
        <View style={styles.reasons}>
          {REASONS.map((x) => (
            <Chip key={x} label={x} selected={reason === x} onPress={() => setReason(reason === x ? null : x)} />
          ))}
        </View>
        <Card tone="warning" style={styles.penalty}>
          <AppText variant="smallStrong">Ketentuan pembatalan</AppText>
          <AppText variant="caption" color="textSecondary">
            Pembatalan hanya dapat dilakukan sebelum waktu mulai. Pengembalian untuk pembayaran yang sudah dikonfirmasi diproses instansi melalui kanal resmi.
          </AppText>
        </Card>
        <View style={styles.sheetActions}>
          <Button label="Kembali" variant="secondary" onPress={() => setSheet(false)} disabled={cancelling} style={styles.flex} />
          <Button label="Ya, Batalkan" variant="danger" onPress={doCancel} loading={cancelling} style={styles.flex} />
        </View>
      </BottomSheet>
    </ScreenContainer>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.kv}>
      <AppText variant="small" color="textSecondary">
        {label}
      </AppText>
      <AppText variant="smallStrong" style={styles.kvValue}>
        {value}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, gap: 2 },
  notice: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  info: { gap: spacing.sm },
  kv: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.md },
  kvValue: { flexShrink: 1, textAlign: 'right' },
  reasons: { flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' },
  penalty: { gap: 2, paddingVertical: spacing.md },
  sheetActions: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.xs },
});
