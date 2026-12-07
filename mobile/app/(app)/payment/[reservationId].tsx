import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { AppBadge } from '@/components/AppBadge';
import { AppButton } from '@/components/AppButton';
import { AppCard } from '@/components/AppCard';
import { AppHeader } from '@/components/AppHeader';
import { ErrorView } from '@/components/ErrorView';
import { LoadingView } from '@/components/LoadingView';
import { reservationKeys, useConfirmSandboxPayment, useReservationPayment } from '@/features/reservations/reservationQueries';
import { getApiErrorMessage } from '@/services/errors';
import { colors } from '@/theme/colors';
import { spacing } from '@/theme/spacing';
import { fontFamilies, typography } from '@/theme/typography';

const SIMULATION_LABEL = 'Mode simulasi, tidak ada uang yang diproses';

function rupiah(amount: number) {
  return `Rp${amount.toLocaleString('id-ID')}`;
}

export default function SandboxPaymentScreen() {
  const { reservationId } = useLocalSearchParams<{ reservationId: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();
  const paymentQuery = useReservationPayment(reservationId);
  const confirmation = useConfirmSandboxPayment();
  const [now, setNow] = useState(Date.now());
  const [error, setError] = useState('');
  const payment = paymentQuery.data;
  const expiredAt = payment ? Date.parse(payment.expires_at) : 0;
  const secondsLeft = payment?.status === 'PENDING' ? Math.max(0, Math.ceil((expiredAt - now) / 1000)) : 0;
  const paid = payment?.status === 'PAID' || confirmation.data?.status === 'PAID';
  const expired = payment?.status === 'EXPIRED' || (payment?.status === 'PENDING' && secondsLeft === 0);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (expired && payment?.status === 'PENDING') void paymentQuery.refetch();
  }, [expired, payment?.status, paymentQuery]);

  const confirm = async () => {
    if (!payment) return;
    setError('');
    try {
      await confirmation.mutateAsync(payment.id);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: [...reservationKeys.mine, 'payment', reservationId] }),
        queryClient.invalidateQueries({ queryKey: reservationKeys.mine }),
      ]);
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'Konfirmasi simulasi gagal. Periksa status pembayaran lalu coba lagi.'));
      await paymentQuery.refetch();
    }
  };

  if (paymentQuery.isLoading) return <View style={styles.page}><LoadingView title="Memuat pembayaran simulasi…" /></View>;
  if (paymentQuery.isError || !payment) return <View style={styles.page}><AppHeader title="Pembayaran" onBack={() => router.back()} /><View style={styles.state}><ErrorView title="Pembayaran tidak tersedia" description="Periksa koneksi dan status reservasi, lalu coba kembali." onRetry={() => { void paymentQuery.refetch(); }} /></View></View>;

  return (
    <View style={styles.page}>
      <AppHeader title="Pembayaran" subtitle="Kanal sandbox CourtSlot" onBack={() => router.back()} />
      <ScrollView contentContainerStyle={styles.content}>
        <AppCard style={styles.banner}>
          <View style={styles.icon}><Feather name={paid ? 'check-circle' : 'shield'} size={24} color={paid ? colors.successInk : colors.navy} /></View>
          <Text style={styles.bannerTitle}>{SIMULATION_LABEL}</Text>
          <Text style={styles.body}>CourtSlot hanya mencatat status untuk demonstrasi. Tidak ada kartu, rekening, atau uang yang diproses.</Text>
        </AppCard>

        <AppCard style={styles.details}>
          <View style={styles.statusRow}>
            <Text style={styles.section}>{paid ? 'Bukti konfirmasi' : 'Ringkasan biaya'}</Text>
            <AppBadge label={paid ? 'Tercatat' : expired ? 'Kedaluwarsa' : 'Menunggu'} variant={paid ? 'available' : expired ? 'occupied' : 'warning'} />
          </View>
          <View style={styles.line}><Text style={styles.label}>Total tarif instansi</Text><Text style={styles.amount}>{rupiah(payment.amount)}</Text></View>
          <View style={styles.line}><Text style={styles.label}>Kode simulasi</Text><Text selectable style={styles.value}>{payment.reference_code}</Text></View>
          <View style={styles.line}><Text style={styles.label}>Reservasi</Text><Text selectable style={styles.value}>{payment.reservation_id}</Text></View>
          {paid ? <View style={styles.line}><Text style={styles.label}>Waktu konfirmasi</Text><Text style={styles.value}>{payment.paid_at ? new Date(payment.paid_at).toLocaleString('id-ID') : 'Terkonfirmasi'}</Text></View> : null}
          {!paid && !expired ? <View style={styles.line}><Text style={styles.label}>Sisa waktu tahan slot</Text><Text style={[styles.value, secondsLeft <= 60 && styles.urgent]}>{Math.floor(secondsLeft / 60)}:{String(secondsLeft % 60).padStart(2, '0')}</Text></View> : null}
        </AppCard>

        {expired ? <AppCard style={styles.notice}><Text style={styles.body}>Waktu tahan slot telah berakhir. Slot dilepas dan reservasi tidak dapat dikonfirmasi. Silakan buat reservasi baru.</Text></AppCard> : null}
        {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
      </ScrollView>
      <View style={styles.bottom}>
        {paid ? <AppButton label="Lihat Reservasi" variant="dark" onPress={() => router.replace('/reservations')} /> : expired ? <AppButton label="Kembali ke Jelajah" variant="outline" onPress={() => router.replace('/facilities')} /> : <AppButton label="Konfirmasi Pembayaran" loading={confirmation.isPending} disabled={secondsLeft === 0} onPress={() => { void confirm(); }} />}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.cream },
  content: { padding: spacing.screen, gap: spacing.md, paddingBottom: spacing.xl },
  state: { flex: 1, justifyContent: 'center', paddingHorizontal: spacing.screen },
  banner: { alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.lg },
  icon: { width: 56, height: 56, borderRadius: 20, backgroundColor: colors.tintBlue, alignItems: 'center', justifyContent: 'center' },
  bannerTitle: { ...typography.titleCard, fontFamily: fontFamilies.bold, color: colors.ink, textAlign: 'center' },
  body: { ...typography.bodySmall, color: colors.text2, textAlign: 'center' },
  details: { gap: spacing.md },
  statusRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.xs },
  section: { ...typography.titleCard, color: colors.ink },
  line: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.sm, alignItems: 'center' },
  label: { ...typography.bodySmall, color: colors.text2, flexShrink: 1 },
  value: { ...typography.bodySmall, fontFamily: fontFamilies.bold, color: colors.ink, textAlign: 'right' },
  amount: { ...typography.titleSection, fontFamily: fontFamilies.bold, color: colors.navy },
  urgent: { color: colors.error },
  notice: { backgroundColor: colors.tintSun },
  error: { ...typography.bodySmall, color: colors.error },
  bottom: { padding: spacing.screen, paddingTop: spacing.sm, borderTopWidth: 1, borderTopColor: colors.border },
});
