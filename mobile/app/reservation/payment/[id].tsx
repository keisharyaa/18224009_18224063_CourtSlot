// [DESAIN BARU] Pembayaran Simulasi (sandbox): ringkasan biaya, referensi server, countdown hold,
// konfirmasi idempoten, serta state batal/kedaluwarsa.
import { Feather } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeIn, useReducedMotion } from 'react-native-reanimated';
import {
  AppHeader,
  AppText,
  Button,
  Card,
  ErrorState,
  Mascot,
  PAYMENT_BADGE,
  ProgressBar,
  ScreenContainer,
  Skeleton,
  StatusBadge,
  useToast,
} from '@/components/common';
import { PAYMENT_WARNING_SECONDS } from '@/constants/config';
import { confirmPayment, getPayment } from '@/features/pembayaran/api';
import { getReservation } from '@/features/reservasi/api';
import { useCountdown } from '@/hooks/useCountdown';
import { useResource } from '@/hooks/useResource';
import { ApiError, toErrorMessage } from '@/services/api';
import { colors, fontFamily, radius, spacing } from '@/theme';
import { formatCountdown, formatDateMedium, formatRupiah, formatTimeRange } from '@/utils/format';
import { haptics } from '@/utils/haptics';

export default function PaymentScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const rid = id;
  const toast = useToast();
  const reduce = useReducedMotion();
  const payment = useResource((s) => getPayment(rid, s), [rid]);
  const reloadPayment = payment.reload;
  const reservation = useResource((s) => getReservation(rid, s), [rid]);
  const remaining = useCountdown(payment.data?.expires_at, payment.data?.server_time);

  const [submitting, setSubmitting] = useState(false);
  const [expiredLocal, setExpiredLocal] = useState(false);
  const warned = useRef(false);
  const inFlight = useRef(false);
  const checkedExpiry = useRef<string | null>(null);

  const hold = payment.data;
  const cancelled = hold?.status === 'CANCELLED';
  const expired = expiredLocal || hold?.status === 'EXPIRED_UNPAID' || (hold != null && hold.status === 'PENDING_PAYMENT' && remaining <= 0);
  const warning = !cancelled && !expired && remaining > 0 && remaining <= PAYMENT_WARNING_SECONDS;
  const critical = !cancelled && !expired && remaining > 0 && remaining <= 30;

  useEffect(() => {
    if (warning && !warned.current) {
      warned.current = true;
      haptics.warning();
    }
  }, [warning]);

  // Saat countdown habis, sinkronkan status ke server (server yang memutuskan EXPIRED_UNPAID).
  useEffect(() => {
    if (hold?.status === 'PENDING_PAYMENT' && remaining <= 0 && checkedExpiry.current !== hold.id) {
      checkedExpiry.current = hold.id;
      haptics.error();
      reloadPayment({ silent: true }).catch(() => {});
    }
  }, [remaining, hold?.status, hold?.id, reloadPayment]);

  // Sudah lunas (mis. dibuka ulang) -> langsung ke detail.
  useEffect(() => {
    if (hold?.status === 'PAID') router.replace({ pathname: '/reservation/[id]', params: { id: String(rid) } });
  }, [hold?.status, rid]);

  const submit = async () => {
    if (inFlight.current || !hold || expired || cancelled || hold.status !== 'PENDING_PAYMENT') return;
    inFlight.current = true;
    setSubmitting(true);
    try {
      const result = await confirmPayment(rid);
      if (result.status === 'PAID') {
        haptics.success();
        toast.show({ title: 'Pembayaran simulasi berhasil', message: 'Reservasi terkonfirmasi oleh CourtSlot.', tone: 'success' });
        router.replace({ pathname: '/reservation/[id]', params: { id: String(rid) } });
      } else if (result.status === 'EXPIRED_UNPAID') {
        haptics.error();
        setExpiredLocal(true);
      }
    } catch (e) {
      haptics.error();
      if (e instanceof ApiError && e.code === 'PAYMENT_EXPIRED') {
        setExpiredLocal(true);
        return;
      }
      toast.show({ title: 'Konfirmasi gagal', message: `${toErrorMessage(e)} Coba lagi; tidak akan tertagih dua kali.`, tone: 'error' });
    } finally {
      inFlight.current = false;
      setSubmitting(false);
    }
  };

  const header = <AppHeader title="Pembayaran" subtitle="Mode simulasi (sandbox)" back mascot="bear" mascotMood={expired || cancelled ? 'worried' : 'happy'} />;

  if (payment.status === 'loading') {
    return (
      <ScreenContainer header={header}>
        <Skeleton height={44} radius={radius.md} />
        <Skeleton height={150} radius={radius.lg} />
        <Skeleton height={160} radius={radius.lg} />
        <Skeleton height={120} radius={radius.lg} />
      </ScreenContainer>
    );
  }
  if (payment.status === 'error' || !hold) {
    return (
      <ScreenContainer header={header}>
        <ErrorState error={payment.error} onRetry={() => payment.reload()} />
      </ScreenContainer>
    );
  }

  const r = reservation.data;
  const ratio = hold.hold_seconds > 0 ? remaining / hold.hold_seconds : 0;
  const barColor = critical ? colors.danger : warning ? '#D9A93A' : colors.secondary;

  return (
    <ScreenContainer
      header={header}
      footer={
        cancelled ? (
          <View style={styles.footerRow}>
            <Button label="Ke Reservasi Saya" variant="secondary" style={styles.flex} onPress={() => router.navigate('/(tabs)/reservasi')} />
            {r?.facility_id ? <Button label="Pesan Ulang" style={styles.flex} onPress={() => router.replace({ pathname: '/facility/[id]', params: { id: String(r.facility_id) } })} /> : null}
          </View>
        ) : expired ? (
          <View style={styles.footerRow}>
            <Button label="Ke Reservasi Saya" variant="secondary" style={styles.flex} onPress={() => router.navigate('/(tabs)/reservasi')} />
            {r?.facility_id ? <Button label="Pesan Ulang" style={styles.flex} onPress={() => router.replace({ pathname: '/facility/[id]', params: { id: String(r.facility_id) } })} /> : null}
          </View>
        ) : (
          <Button label={`Konfirmasi Simulasi ${formatRupiah(hold.amount)}`} onPress={submit} loading={submitting} disabled={hold.status !== 'PENDING_PAYMENT'} />
        )
      }
    >
      {/* Selalu terlihat: pengguna tidak boleh mengira ini pembayaran sungguhan. */}
      <View style={styles.simBanner} accessibilityRole="text">
        <Feather name="shield" size={16} color={colors.onSecondary} />
        <AppText variant="smallStrong" color="textInverse" style={styles.flex}>
          Mode simulasi, tidak ada uang yang diproses
        </AppText>
      </View>

      {cancelled ? (
        <Card tone="muted" style={styles.expired}>
          <Mascot kind="bear" mood="worried" size={80} />
          <StatusBadge {...PAYMENT_BADGE.CANCELLED} size="md" />
          <AppText variant="h3" align="center">
            Reservasi dibatalkan
          </AppText>
          <AppText variant="small" color="textSecondary" align="center">
            Pembayaran simulasi dibatalkan oleh CourtSlot. Tidak ada uang yang diproses.
          </AppText>
        </Card>
      ) : expired ? (
        <Animated.View entering={reduce ? undefined : FadeIn.duration(220)}>
          <Card tone="muted" style={styles.expired}>
            <Mascot kind="bear" mood="worried" size={80} />
            <StatusBadge {...PAYMENT_BADGE.EXPIRED_UNPAID} size="md" />
            <AppText variant="h3" align="center">
              Waktu pembayaran habis
            </AppText>
            <AppText variant="small" color="textSecondary" align="center">
              Masa penahanan berakhir sebelum konfirmasi. Slot sudah dilepas dan reservasi berstatus Kedaluwarsa. Tidak ada biaya yang ditagihkan.
            </AppText>
          </Card>
        </Animated.View>
      ) : (
        <Card tone={critical ? 'danger' : warning ? 'warning' : 'surface'} style={styles.timer}>
          <View style={styles.timerTop}>
            <View style={styles.flex}>
              <AppText variant="caption" color="textSecondary">
                Selesaikan dalam
              </AppText>
              <AppText
                style={[styles.clock, critical && { color: colors.dangerText }]}
                accessibilityLabel={`Sisa waktu ${Math.floor(remaining / 60)} menit ${remaining % 60} detik`}
                accessibilityLiveRegion={warning ? 'polite' : 'none'}
              >
                {formatCountdown(remaining)}
              </AppText>
            </View>
            <StatusBadge {...PAYMENT_BADGE.PENDING_PAYMENT} />
          </View>
          <ProgressBar value={ratio} color={barColor} height={8} track={colors.surface} />
          {warning ? (
            <View style={styles.warnRow}>
              <Feather name="alert-triangle" size={14} color={critical ? colors.dangerText : colors.warning} />
              <AppText variant="captionStrong" style={{ color: critical ? colors.dangerText : colors.warning }}>
                {critical ? 'Hampir habis! Konfirmasi sekarang.' : 'Waktu hampir habis, segera konfirmasi.'}
              </AppText>
            </View>
          ) : (
            <AppText variant="caption" color="textMuted">
              Slot ditahan untukmu selama waktu ini. Bisa dilanjutkan dari Reservasi Saya.
            </AppText>
          )}
        </Card>
      )}

      <Card style={styles.summary}>
        <AppText variant="title">Ringkasan biaya</AppText>
        {r ? (
          <AppText variant="small" color="textSecondary">
            {r.facility_name}{r.unit_name ? ` · ${r.unit_name}` : ''}
            {'\n'}
            {formatDateMedium(r.date)} · {formatTimeRange(r.start_time, r.end_time)}
          </AppText>
        ) : (
          <Skeleton height={32} />
        )}
        <View style={styles.divider} />
        {hold.lines.map((l) => (
          <View key={l.label} style={styles.kv}>
            <AppText variant="small" color="textSecondary">
              {l.label}
            </AppText>
            <AppText variant="smallStrong">{formatRupiah(l.amount)}</AppText>
          </View>
        ))}
        <View style={styles.divider} />
        <View style={styles.kv}>
          <AppText variant="title">Total</AppText>
          <AppText variant="h3">{formatRupiah(hold.amount)}</AppText>
        </View>
      </Card>

      {!expired && !cancelled && hold.status === 'PENDING_PAYMENT' ? (
        <Card style={styles.codeCard}>
          <AppText variant="title">Referensi simulasi</AppText>
          <AppText variant="caption" color="textMuted">
            CourtSlot mengonfirmasi status simulasi melalui endpoint pembayaran. Tidak ada uang yang diproses.
          </AppText>
          <View style={styles.codeBox} accessibilityLabel={`Referensi simulasi ${hold.simulation_code.split('').join(' ')}`}>
            <AppText style={styles.codeText} selectable>
              {hold.simulation_code}
            </AppText>
          </View>
        </Card>
      ) : null}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  simBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.secondary,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderRadius: radius.md,
  },
  timer: { gap: spacing.sm },
  timerTop: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' },
  clock: { fontFamily: fontFamily.display, fontSize: 40, lineHeight: 46, color: colors.text, fontVariant: ['tabular-nums'] },
  warnRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  expired: { alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.xl },
  summary: { gap: spacing.sm },
  divider: { height: 1, backgroundColor: colors.divider },
  kv: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.md },
  codeCard: { gap: spacing.sm },
  codeBox: {
    alignItems: 'center',
    paddingVertical: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: colors.secondary,
    backgroundColor: colors.backgroundAlt,
  },
  codeText: { fontFamily: fontFamily.display, fontSize: 22, letterSpacing: 2, color: colors.secondary },
  footerRow: { flexDirection: 'row', gap: spacing.sm },
});
