import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { Feather } from '@expo/vector-icons';
import { AppBadge } from '@/components/AppBadge';
import { AppButton } from '@/components/AppButton';
import { AppCard } from '@/components/AppCard';
import { AppHeader } from '@/components/AppHeader';
import { AppModal } from '@/components/AppModal';
import { ErrorView } from '@/components/ErrorView';
import { LoadingView } from '@/components/LoadingView';
import { useMyReservations, useCancelReservation, reservationKeys } from '@/features/reservations/reservationQueries';
import { getApiErrorMessage } from '@/services/errors';
import { colors } from '@/theme/colors';
import { spacing } from '@/theme/spacing';
import { typography } from '@/theme/typography';

function formatDate(iso: string) {
  const [year, month, day] = iso.slice(0, 10).split('-').map(Number);
  return new Intl.DateTimeFormat('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(year, month - 1, day));
}

export default function ReservationDetailScreen() {
  const { reservationId } = useLocalSearchParams<{ reservationId: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();
  const query = useMyReservations();
  const cancel = useCancelReservation();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [error, setError] = useState('');
  const reservation = query.data?.find((item) => item.id === reservationId);
  const canCancel = (reservation?.status === 'CONFIRMED' || reservation?.status === 'PENDING_PAYMENT') && new Date(reservation.start).getTime() > Date.now();

  const confirmCancel = async () => {
    if (!reservation) return;
    setError('');
    try {
      await cancel.mutateAsync(reservation.id);
      await queryClient.invalidateQueries({ queryKey: reservationKeys.mine });
      setDialogOpen(false);
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'Reservasi tidak dapat dibatalkan.'));
    }
  };

  if (query.isLoading) return <View style={styles.page}><LoadingView title="Memuat detail reservasi…" /></View>;
  if (query.isError || !reservation) return <View style={styles.page}><AppHeader title="Detail reservasi" onBack={() => router.back()} /><View style={styles.state}><ErrorView title="Reservasi tidak ditemukan" description="Daftar reservasi tidak dapat dimuat atau reservasi ini sudah tidak tersedia." onRetry={() => { void query.refetch(); }} /></View></View>;

  const cancelled = reservation.status.startsWith('CANCELLED_') || reservation.status === 'EXPIRED_UNPAID';
  const pendingPayment = reservation.status === 'PENDING_PAYMENT';
  return (
    <View style={styles.page}>
      <AppHeader title="Detail Reservasi" subtitle={reservation.id} onBack={() => router.back()} />
      <ScrollView contentContainerStyle={styles.content}>
        <AppBadge label={pendingPayment ? 'Menunggu pembayaran' : cancelled ? 'Dibatalkan / kedaluwarsa' : reservation.status === 'NO_SHOW' ? 'Tidak hadir' : 'Terkonfirmasi'} variant={pendingPayment ? 'warning' : cancelled ? 'occupied' : 'confirmed'} />
        <AppCard style={styles.details}>
          <View style={styles.row}><Text style={styles.label}>Fasilitas</Text><Text style={styles.value}>{reservation.facility_name}</Text></View>
          <View style={styles.row}><Text style={styles.label}>Unit</Text><Text style={styles.value}>{reservation.unit_id}</Text></View>
          <View style={styles.row}><Text style={styles.label}>Tanggal</Text><Text style={styles.value}>{formatDate(reservation.start)}</Text></View>
          <View style={styles.row}><Text style={styles.label}>Waktu</Text><Text style={styles.value}>{reservation.start.slice(11, 16)}–{reservation.end.slice(11, 16)}</Text></View>
          <View style={styles.rule} />
          <Text style={styles.note}>{reservation.slot_count ?? 1} slot · {reservation.party_size ?? 1} peserta · sumber {reservation.source ?? 'APP'}</Text>
          {reservation.total_fee ? <Text style={styles.note}>Tarif tercatat: Rp{reservation.total_fee.toLocaleString('id-ID')}</Text> : null}
          {reservation.refund_required ? <Text style={styles.note}>Pengembalian diproses instansi melalui kanal resmi di luar aplikasi.</Text> : null}
        </AppCard>
        {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
        {pendingPayment ? <AppButton label="Lanjutkan pembayaran simulasi" onPress={() => router.push({ pathname: '/payment/[reservationId]', params: { reservationId: reservation.id } })} /> : null}
        {canCancel ? <>
          <AppButton label="Batalkan Reservasi" variant="outline" onPress={() => setDialogOpen(true)} style={styles.cancelButton} />
          <Text style={styles.cancelNote}>Pembatalan hanya tersedia sebelum waktu mulai.</Text>
        </> : null}
      </ScrollView>
      <AppModal visible={dialogOpen} onClose={() => setDialogOpen(false)} placement="bottom">
        <View style={styles.dialog}>
          <View style={styles.dialogIcon}><Feather name="alert-triangle" size={24} color={colors.errorInk} /></View>
          <Text style={styles.dialogTitle}>Batalkan reservasi?</Text>
          <Text style={styles.note}>{reservation.facility_name} · {reservation.start.slice(11, 16)}</Text>
          <Text style={styles.note}>Pembatalan akan mengubah status reservasi dan membebaskan slot.</Text>
          <View style={styles.actions}>
            <AppButton label="Kembali" variant="outline" disabled={cancel.isPending} onPress={() => setDialogOpen(false)} style={styles.action} />
            <AppButton label="Ya, Batalkan" variant="danger" loading={cancel.isPending} onPress={() => { void confirmCancel(); }} style={styles.action} />
          </View>
        </View>
      </AppModal>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.cream },
  content: { padding: spacing.screen, paddingTop: spacing.lg, paddingBottom: spacing.xl, gap: spacing.md },
  state: { flex: 1, justifyContent: 'center', paddingHorizontal: spacing.screen },
  details: { gap: spacing.md },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.sm },
  label: { ...typography.bodySmall, color: colors.text2 },
  value: { ...typography.bodySmall, color: colors.ink, textAlign: 'right', flexShrink: 1 },
  rule: { height: 1, backgroundColor: colors.border },
  note: { ...typography.labelCaption, color: colors.text2, textAlign: 'center' },
  error: { ...typography.bodySmall, color: colors.error },
  cancelButton: { borderColor: colors.error },
  cancelNote: { ...typography.labelCaption, color: colors.text2, textAlign: 'center' },
  dialog: { gap: spacing.md, alignItems: 'center' },
  dialogIcon: { width: 56, height: 56, borderRadius: 18, backgroundColor: colors.errorTint, alignItems: 'center', justifyContent: 'center' },
  dialogTitle: { ...typography.titleSection, color: colors.ink },
  actions: { width: '100%', flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm },
  action: { flex: 1 },
});
