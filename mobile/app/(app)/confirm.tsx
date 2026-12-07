import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import axios from 'axios';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { Feather } from '@expo/vector-icons';
import { AppButton } from '@/components/AppButton';
import { AppCard } from '@/components/AppCard';
import { AppHeader } from '@/components/AppHeader';
import { AppModal } from '@/components/AppModal';
import { ErrorView } from '@/components/ErrorView';
import { LoadingView } from '@/components/LoadingView';
import { useFacility, useUnitSlots, facilityKeys } from '@/features/facilities/facilityQueries';
import { useCreateReservation, reservationKeys } from '@/features/reservations/reservationQueries';
import { getApiErrorMessage } from '@/services/errors';
import { colors } from '@/theme/colors';
import { spacing } from '@/theme/spacing';
import { fontFamilies, typography } from '@/theme/typography';

function formatDate(iso: string) {
  return new Intl.DateTimeFormat('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(iso));
}
function formatTime(iso: string) {
  return new Intl.DateTimeFormat('id-ID', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(iso));
}

export default function BookingConfirmationScreen() {
  const { facilityId, unitId, start, slot_count, party_size } = useLocalSearchParams<{ facilityId: string; unitId: string; start: string; slot_count?: string; party_size?: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [conflictVisible, setConflictVisible] = useState(false);
  const [error, setError] = useState('');
  const facilityQuery = useFacility(facilityId);
  const date = start?.slice(0, 10) ?? '';
  const slotCount = Math.max(1, Number(slot_count ?? 1));
  const partySize = Math.max(1, Number(party_size ?? 1));
  const slotsQuery = useUnitSlots(unitId, date);
  const booking = useCreateReservation();
  const unit = facilityQuery.data?.units.find((item) => item.id === unitId);
  const selectedSlots = useMemo(() => {
    const items = slotsQuery.data ?? [];
    const first = items.findIndex((item) => item.start === start);
    return first < 0 ? [] : items.slice(first, first + slotCount);
  }, [slotsQuery.data, start, slotCount]);
  const slot = selectedSlots[0];
  const lastSlot = selectedSlots[selectedSlots.length - 1];
  const estimatedTotal = unit?.fee_basis === 'PER_PERSON'
    ? (unit.fee_amount ?? 0) * partySize * slotCount
    : unit?.fee_basis === 'PER_SLOT' ? (unit.fee_amount ?? 0) * slotCount : 0;

  const confirm = async () => {
    setError('');
    const live = await slotsQuery.refetch();
    if (live.isError) {
      setError(getApiErrorMessage(live.error, 'Ketersediaan slot tidak dapat diperiksa.'));
      return;
    }
    const items = live.data ?? [];
    const first = items.findIndex((item) => item.start === start);
    const range = first < 0 ? [] : items.slice(first, first + slotCount);
    if (range.length !== slotCount || range.some((item) => item.status !== 'available' || item.bookable === false || new Date(item.start).getTime() <= Date.now()) || facilityQuery.data?.status !== 'open') {
      setConflictVisible(true);
      return;
    }
    try {
      const created = await booking.mutateAsync({ unit_id: unitId, start, slot_count: slotCount, party_size: partySize });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: facilityKeys.slots(unitId, date) }),
        queryClient.invalidateQueries({ queryKey: reservationKeys.mine }),
      ]);
      if (created.status === 'PENDING_PAYMENT') {
        router.replace({ pathname: '/payment/[reservationId]', params: { reservationId: created.id } });
      } else {
        router.replace('/reservations');
      }
    } catch (requestError) {
      const code = axios.isAxiosError(requestError) ? (requestError.response?.data as { error?: { code?: string } } | undefined)?.error?.code : undefined;
      if (code === 'SLOT_UNAVAILABLE') setConflictVisible(true);
      else setError(getApiErrorMessage(requestError, 'Reservasi tidak dapat dibuat. Coba lagi.'));
    }
  };

  if (facilityQuery.isLoading || slotsQuery.isLoading) return <View style={styles.page}><LoadingView title="Menyiapkan konfirmasi…" /></View>;
  if (facilityQuery.isError || !facilityQuery.data || slotsQuery.isError || !unit || !slot || !lastSlot || selectedSlots.length !== slotCount) return <View style={styles.page}><AppHeader title="Konfirmasi" onBack={() => router.back()} /><View style={styles.state}><ErrorView title="Pilihan slot tidak tersedia" description="Kembali ke jadwal dan pilih slot yang tersedia." onRetry={() => { void Promise.all([facilityQuery.refetch(), slotsQuery.refetch()]); }} /></View></View>;

  return (
    <View style={styles.page}>
      <AppHeader title="Konfirmasi" subtitle="Periksa detail reservasi" onBack={() => router.back()} />
      <ScrollView contentContainerStyle={styles.content}>
        <AppCard style={styles.facilityCard}>
          <View style={styles.mark}><Feather name="calendar" size={22} color={colors.navy} /></View>
          <View style={styles.facilityCopy}>
            <Text style={styles.cardTitle}>{facilityQuery.data.name}</Text>
            <Text style={styles.body}>{unit.name}</Text>
          </View>
        </AppCard>
        <AppCard style={styles.summary}>
          <Text style={styles.section}>Jadwal reservasi</Text>
          <View style={styles.line}><Text style={styles.label}>Tanggal</Text><Text style={styles.value}>{formatDate(slot.start)}</Text></View>
          <View style={styles.line}><Text style={styles.label}>Waktu</Text><Text style={styles.value}>{formatTime(slot.start)}–{formatTime(lastSlot.end)}</Text></View>
          <View style={styles.line}><Text style={styles.label}>Durasi</Text><Text style={styles.value}>{slotCount * unit.slot_minutes} menit ({slotCount} slot)</Text></View>
          <View style={styles.line}><Text style={styles.label}>Peserta</Text><Text style={styles.value}>{partySize} orang</Text></View>
          <View style={styles.line}><Text style={styles.label}>Estimasi tarif</Text><Text style={styles.value}>{estimatedTotal ? `Rp${estimatedTotal.toLocaleString('id-ID')}` : 'Gratis'}</Text></View>
          <View style={styles.rule} />
          <Text style={styles.note}>Total final dihitung dan dikembalikan oleh Core. Jika berbayar, slot ditahan sementara dan konfirmasi hanya mencatat status simulasi.</Text>
        </AppCard>
        {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
      </ScrollView>
      <View style={styles.bottom}><AppButton label="Konfirmasi Reservasi" loading={booking.isPending || slotsQuery.isFetching} disabled={selectedSlots.some((item) => item.status !== 'available' || item.bookable === false) || new Date(slot.start).getTime() <= Date.now() || facilityQuery.data.status !== 'open'} onPress={() => { void confirm(); }} /></View>
      <AppModal visible={conflictVisible} onClose={() => setConflictVisible(false)}>
        <View style={styles.dialog}>
          <View style={styles.dialogIcon}><Feather name="alert-circle" size={26} color={colors.errorInk} /></View>
          <Text style={styles.dialogTitle}>Slot sudah terisi</Text>
          <Text style={styles.body}>Slot ini sudah tidak tersedia. Pilih waktu lain untuk melanjutkan reservasi.</Text>
          <AppButton label="Lihat Slot Lain" onPress={() => { setConflictVisible(false); router.back(); }} style={styles.dialogAction} />
          <AppButton label="Tutup" variant="text" onPress={() => setConflictVisible(false)} />
        </View>
      </AppModal>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.cream },
  content: { padding: spacing.screen, gap: spacing.md, paddingBottom: spacing.lg },
  state: { flex: 1, justifyContent: 'center', paddingHorizontal: spacing.screen },
  facilityCard: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  mark: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center', borderRadius: 16, backgroundColor: colors.tintBlue },
  facilityCopy: { flex: 1 },
  cardTitle: { ...typography.titleCard, fontFamily: fontFamilies.bold, color: colors.ink },
  body: { ...typography.bodySmall, color: colors.text2 },
  summary: { gap: spacing.sm },
  section: { ...typography.titleCard, color: colors.ink, marginBottom: spacing.xs },
  line: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.sm },
  label: { ...typography.bodySmall, color: colors.text2 },
  value: { ...typography.bodySmall, fontFamily: fontFamilies.bold, color: colors.ink, flexShrink: 1, textAlign: 'right' },
  rule: { height: 1, backgroundColor: colors.border, marginVertical: spacing.xs },
  note: { ...typography.labelCaption, color: colors.text2 },
  error: { ...typography.bodySmall, color: colors.error },
  bottom: { padding: spacing.screen, paddingTop: spacing.sm, borderTopWidth: 1, borderTopColor: colors.border },
  dialog: { alignItems: 'center', gap: spacing.sm },
  dialogIcon: { width: 60, height: 60, borderRadius: 20, backgroundColor: colors.errorTint, alignItems: 'center', justifyContent: 'center' },
  dialogTitle: { ...typography.titleSection, color: colors.ink },
  dialogAction: { width: '100%', marginTop: spacing.xs },
});
