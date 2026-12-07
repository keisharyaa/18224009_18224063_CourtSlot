import { useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { AppButton } from '@/components/AppButton';
import { AppHeader } from '@/components/AppHeader';
import { AppCard } from '@/components/AppCard';
import { EmptyView } from '@/components/EmptyView';
import { ErrorView } from '@/components/ErrorView';
import { LoadingView } from '@/components/LoadingView';
import { useFacility, useUnitCalendar, useUnitSlots } from '@/features/facilities/facilityQueries';
import type { CalendarDay, FacilitySlot } from '@/features/facilities/types';
import { colors } from '@/theme/colors';
import { radius } from '@/theme/radius';
import { spacing } from '@/theme/spacing';
import { fontFamilies, typography } from '@/theme/typography';

function dateKeyInJakarta(date: Date) {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(date);
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${values.year}-${values.month}-${values.day}`;
}

function dateFromKey(key: string) {
  return new Date(`${key}T12:00:00+07:00`);
}

function formatTime(iso: string) {
  return new Intl.DateTimeFormat('id-ID', { timeZone: 'Asia/Jakarta', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(iso));
}

function formatDay(date: Date) {
  return new Intl.DateTimeFormat('id-ID', { timeZone: 'Asia/Jakarta', weekday: 'short', day: 'numeric' }).format(date);
}

function formatMonth(month: string) {
  return new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric', timeZone: 'Asia/Jakarta' }).format(dateFromKey(`${month}-01`));
}

function shiftMonth(month: string, offset: number) {
  const [year, number] = month.split('-').map(Number);
  const value = new Date(Date.UTC(year, number - 1 + offset, 1, 12));
  return `${value.getUTCFullYear()}-${String(value.getUTCMonth() + 1).padStart(2, '0')}`;
}

function dayStatus(day?: CalendarDay) {
  if (!day) return 'closed';
  return day.status;
}

export default function UnitSlotsScreen() {
  const { facilityId, unitId } = useLocalSearchParams<{ facilityId: string; unitId: string }>();
  const router = useRouter();
  const [selectedDateKey, setSelectedDateKey] = useState(() => dateKeyInJakarta(new Date()));
  const [selection, setSelection] = useState<FacilitySlot[]>([]);
  const [selectionMessage, setSelectionMessage] = useState('');
  const [partySize, setPartySize] = useState(1);
  const [monthOverride, setMonthOverride] = useState<string | null>(null);
  const month = monthOverride ?? selectedDateKey.slice(0, 7);
  const facilityQuery = useFacility(facilityId);
  const calendarQuery = useUnitCalendar(unitId, month);
  const slotsQuery = useUnitSlots(unitId, selectedDateKey);
  const unit = facilityQuery.data?.units.find((item) => item.id === unitId);
  const calendarDays = calendarQuery.data ?? [];
  const dayMap = useMemo(() => new Map(calendarDays.map((day) => [day.date, day])), [calendarDays]);
  const selectedDay = dayMap.get(selectedDateKey);
  const maxPartySize = unit?.max_participants ?? 1;
  const isCapacityBased = unit?.booking_model === 'CAPACITY_BASED';

  const monthCells = useMemo(() => {
    const [year, monthNumber] = month.split('-').map(Number);
    const count = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
    const leading = (new Date(Date.UTC(year, monthNumber - 1, 1)).getUTCDay() + 6) % 7;
    return [...Array.from({ length: leading }, () => null), ...Array.from({ length: count }, (_, index) => index + 1)];
  }, [month]);

  const weekDates = useMemo(() => {
    const selected = dateFromKey(selectedDateKey);
    const day = selected.getUTCDay();
    const monday = new Date(selected.getTime() - ((day + 6) % 7) * 86_400_000);
    return Array.from({ length: 7 }, (_, index) => new Date(monday.getTime() + index * 86_400_000));
  }, [selectedDateKey]);

  const selectDate = (key: string) => {
    setSelectedDateKey(key);
    setMonthOverride(key.slice(0, 7));
    setSelection([]);
    setSelectionMessage('');
  };

  const chooseSlot = (slot: FacilitySlot) => {
    if (slot.bookable === false || slot.status !== 'available') {
      setSelectionMessage(slot.reason ?? 'Slot ini tidak dapat dipesan.');
      return;
    }
    const slots = slotsQuery.data ?? [];
    const index = slots.findIndex((item) => item.start === slot.start);
    if (selection.length !== 1) {
      setSelection([slot]);
      setSelectionMessage('Pilih slot akhir yang berurutan untuk membuat rentang.');
      return;
    }
    const firstIndex = slots.findIndex((item) => item.start === selection[0].start);
    if (index <= firstIndex) {
      setSelection([slot]);
      setSelectionMessage('Slot awal diperbarui. Pilih slot akhir setelah waktu mulai.');
      return;
    }
    const range = slots.slice(firstIndex, index + 1);
    if (range.some((item) => item.status !== 'available' || item.bookable === false)) {
      setSelectionMessage('Rentang harus berurutan dan semua slot harus tersedia.');
      return;
    }
    if (unit && range.length > (unit.max_slots_per_reservation ?? 1)) {
      setSelectionMessage(`Maksimal ${unit.max_slots_per_reservation ?? 1} slot per reservasi.`);
      return;
    }
    setSelection(range);
    setSelectionMessage('Rentang slot siap dikonfirmasi.');
  };

  const continueToConfirmation = () => {
    if (!selection.length) return;
    router.push({ pathname: '/confirm', params: {
      facilityId, unitId, start: selection[0].start, slot_count: String(selection.length), party_size: String(partySize),
    } });
  };

  return (
    <View style={styles.page}>
      <AppHeader title={facilityQuery.data?.name ?? 'Pilih waktu'} subtitle={unit?.name} onBack={() => router.back()} />
      {facilityQuery.isLoading ? <LoadingView title="Memuat unit…" /> : facilityQuery.isError || !unit ? <View style={styles.state}><ErrorView description="Informasi unit tidak dapat dimuat." onRetry={() => { void facilityQuery.refetch(); }} /></View> : (
        <>
          <ScrollView contentContainerStyle={styles.content}>
            <AppCard style={styles.policyCard}>
              <Text style={styles.sectionTitle}>Kebijakan unit</Text>
              <Text style={styles.meta}>{unit.booking_model === 'EXCLUSIVE_SLOT' ? 'Satu pemesan per slot' : `Kapasitas ${unit.capacity} orang`}</Text>
              <Text style={styles.meta}>Maks. {unit.max_slots_per_reservation ?? 1} slot · {unit.max_duration_minutes ?? unit.slot_minutes} menit</Text>
              <Text style={styles.meta}>{unit.fee_amount ? `Tarif Rp${unit.fee_amount.toLocaleString('id-ID')} · ${unit.fee_basis === 'PER_PERSON' ? 'per orang' : 'per slot'}` : 'Gratis'}</Text>
            </AppCard>

            <View style={styles.sectionHeading}>
              <Text style={styles.sectionTitle}>Pilih tanggal</Text>
              <Pressable accessibilityRole="button" onPress={() => selectDate(dateKeyInJakarta(new Date()))} style={styles.todayButton}><Text style={styles.todayText}>Hari ini</Text></Pressable>
            </View>
            <View style={styles.monthHeader}>
              <Pressable accessibilityLabel="Bulan sebelumnya" onPress={() => setMonthOverride(shiftMonth(month, -1))} style={styles.monthArrow}><Feather name="chevron-left" size={20} color={colors.navy} /></Pressable>
              <Text style={styles.monthTitle}>{formatMonth(month)}</Text>
              <Pressable accessibilityLabel="Bulan berikutnya" onPress={() => setMonthOverride(shiftMonth(month, 1))} style={styles.monthArrow}><Feather name="chevron-right" size={20} color={colors.navy} /></Pressable>
            </View>
            {calendarQuery.isLoading ? <ActivityIndicator color={colors.navy} /> : calendarQuery.isError ? <ErrorView description="Kalender tidak dapat dimuat." onRetry={() => { void calendarQuery.refetch(); }} /> : (
              <View style={styles.monthGrid}>
                {['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'].map((label) => <Text key={label} style={styles.weekday}>{label}</Text>)}
                {monthCells.map((day, index) => {
                  if (day === null) return <View key={`blank-${index}`} style={styles.dayCell} />;
                  const key = `${month}-${String(day).padStart(2, '0')}`;
                  const data = dayMap.get(key);
                  const status = dayStatus(data);
                  const active = key === selectedDateKey;
                  return <Pressable key={key} accessibilityRole="button" accessibilityLabel={`${day}, ${data?.reason ?? data?.status ?? 'memuat'}`} accessibilityState={{ selected: active }} onPress={() => selectDate(key)} style={[styles.dayCell, styles[status], active && styles.dayActive]}>
                    <Text style={[styles.dayNumber, active && styles.dayNumberActive]}>{day}</Text>
                    {data?.available_slots ? <Text style={[styles.dayCount, active && styles.dayNumberActive]}>{data.available_slots}</Text> : null}
                  </Pressable>;
                })}
              </View>
            )}
            <View style={styles.legend}>
              <LegendDot color={colors.success} label="Tersedia" />
              <LegendDot color={colors.warning} label="Terbatas" />
              <LegendDot color={colors.error} label="Penuh" />
              <LegendDot color={colors.inputLine} label="Tutup / di luar jendela" />
            </View>

            <Text style={styles.sectionTitle}>Pekan terpilih</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.dates}>
              {weekDates.map((date) => {
                const key = dateKeyInJakarta(date);
                const active = key === selectedDateKey;
                const status = dayStatus(dayMap.get(key));
                return <Pressable key={key} accessibilityRole="button" accessibilityState={{ selected: active }} onPress={() => selectDate(key)} style={[styles.date, styles[`date_${status}`], active && styles.dateActive]}>
                  <Text style={[styles.dateLabel, active && styles.dateLabelActive]}>{formatDay(date)}</Text>
                </Pressable>;
              })}
            </ScrollView>
            {selectedDay?.reason ? <AppCard style={styles.reasonCard}><Text style={styles.reasonText}>{selectedDay.reason}</Text></AppCard> : null}

            <View style={styles.sectionHeading}><Text style={styles.sectionTitle}>Pilih slot berurutan</Text><Text style={styles.caption}>{unit.slot_minutes} menit / slot</Text></View>
            {slotsQuery.isLoading ? <LoadingView title="Memuat slot…" /> : slotsQuery.isError ? <ErrorView description="Ketersediaan slot tidak dapat dimuat." onRetry={() => { void slotsQuery.refetch(); }} /> : slotsQuery.data?.length === 0 ? <EmptyView title="Tidak ada slot" description="Unit tidak beroperasi pada tanggal ini." /> : (
              <View style={styles.slotGrid}>
                {(slotsQuery.data ?? []).map((slot) => {
                  const active = selection.some((item) => item.start === slot.start);
                  const available = slot.status === 'available' && slot.bookable !== false;
                  const statusText = available ? `Tersedia${slot.remaining_capacity && slot.remaining_capacity > 1 ? ` · sisa ${slot.remaining_capacity}` : ''}` : slot.reason ?? (slot.status === 'full' ? 'Penuh' : 'Ditutup');
                  return <Pressable key={slot.start} accessibilityRole="button" accessibilityState={{ selected: active, disabled: !available }} onPress={() => chooseSlot(slot)} style={[styles.slot, active && styles.slotSelected, !available && styles.slotUnavailable]}>
                    <Text style={[styles.slotTime, !available && styles.muted]}>{formatTime(slot.start)}–{formatTime(slot.end)}</Text>
                    <Text numberOfLines={1} style={[styles.slotStatus, !available && styles.muted]}>{statusText}</Text>
                  </Pressable>;
                })}
              </View>
            )}
            {isCapacityBased ? <View style={styles.partyRow}><Text style={styles.sectionTitle}>Jumlah peserta</Text><View style={styles.stepper}>
              <Pressable accessibilityLabel="Kurangi peserta" disabled={partySize <= 1} onPress={() => setPartySize((value) => Math.max(1, value - 1))} style={styles.stepButton}><Feather name="minus" size={16} color={colors.navy} /></Pressable>
              <Text style={styles.partyNumber}>{partySize}</Text>
              <Pressable accessibilityLabel="Tambah peserta" disabled={partySize >= maxPartySize} onPress={() => setPartySize((value) => Math.min(maxPartySize, value + 1))} style={styles.stepButton}><Feather name="plus" size={16} color={colors.navy} /></Pressable>
            </View></View> : null}
            {selectionMessage ? <Text accessibilityRole="alert" style={styles.selectionMessage}>{selectionMessage}</Text> : null}
          </ScrollView>
          <View style={styles.bottomAction}>
            {selection.length ? <View style={styles.summary}><Text style={styles.selectionLabel}>Dipilih</Text><Text style={styles.selectionValue}>{formatDay(dateFromKey(selectedDateKey))} · {formatTime(selection[0].start)}–{formatTime(selection[selection.length - 1].end)} · {selection.length * unit.slot_minutes} menit</Text><Text style={styles.meta}>{partySize} peserta · tarif mengikuti kebijakan unit</Text></View> : null}
            <AppButton label="Lanjut ke Konfirmasi" disabled={!selection.length || facilityQuery.data?.status !== 'open'} onPress={continueToConfirmation} />
          </View>
        </>
      )}
      {slotsQuery.isFetching && !slotsQuery.isLoading ? <ActivityIndicator style={styles.refreshIndicator} color={colors.navy} /> : null}
    </View>
  );
}

function LegendDot({ color, label }: { color: string; label: string }) {
  return <View style={styles.legendItem}><View style={[styles.legendDot, { backgroundColor: color }]} /><Text style={styles.legendText}>{label}</Text></View>;
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.cream },
  content: { paddingHorizontal: spacing.screen, paddingTop: spacing.lg, paddingBottom: 130, gap: spacing.md },
  state: { flex: 1, justifyContent: 'center', paddingHorizontal: spacing.screen },
  policyCard: { gap: spacing.xs },
  sectionTitle: { ...typography.bodySmall, fontFamily: fontFamilies.bold, color: colors.ink },
  meta: { ...typography.labelCaption, color: colors.text2 },
  sectionHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  todayButton: { minHeight: 36, justifyContent: 'center', paddingHorizontal: spacing.sm, borderRadius: radius.chip, backgroundColor: colors.tintBlue },
  todayText: { ...typography.labelCaption, fontFamily: fontFamilies.bold, color: colors.navy },
  monthHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  monthArrow: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.border, borderRadius: radius.control, backgroundColor: colors.surface },
  monthTitle: { ...typography.titleCard, fontFamily: fontFamilies.bold, color: colors.ink, textTransform: 'capitalize' },
  monthGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  weekday: { width: '13.5%', textAlign: 'center', ...typography.labelCaption, fontFamily: fontFamilies.bold, color: colors.text2, paddingVertical: 4 },
  dayCell: { width: '13.5%', minHeight: 42, alignItems: 'center', justifyContent: 'center', borderRadius: radius.control, backgroundColor: colors.surface },
  available: { backgroundColor: colors.successTint },
  limited: { backgroundColor: colors.warningTint },
  full: { backgroundColor: colors.errorTint },
  closed: { backgroundColor: colors.disabled },
  out_of_window: { backgroundColor: colors.disabled },
  dayActive: { borderWidth: 2, borderColor: colors.navy },
  dayNumber: { ...typography.labelCaption, fontFamily: fontFamilies.bold, color: colors.ink },
  dayNumberActive: { color: colors.navy },
  dayCount: { fontSize: 9, lineHeight: 11, color: colors.text2 },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  legendDot: { width: 8, height: 8, borderRadius: 4 },
  legendText: { ...typography.labelCaption, fontSize: 10, color: colors.text2 },
  dates: { gap: spacing.xs, paddingVertical: 2 },
  date: { minWidth: 60, minHeight: 42, alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.xs, borderWidth: 1, borderColor: colors.border, borderRadius: radius.control, backgroundColor: colors.surface },
  date_available: { backgroundColor: colors.successTint },
  date_limited: { backgroundColor: colors.warningTint },
  date_full: { backgroundColor: colors.errorTint },
  date_closed: { backgroundColor: colors.disabled },
  date_out_of_window: { backgroundColor: colors.disabled },
  dateActive: { backgroundColor: colors.navy, borderColor: colors.navy },
  dateLabel: { ...typography.labelCaption, color: colors.text2 },
  dateLabelActive: { color: colors.surface },
  reasonCard: { padding: spacing.sm },
  reasonText: { ...typography.bodySmall, color: colors.text2 },
  caption: { ...typography.labelCaption, color: colors.text2 },
  slotGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  slot: { width: '31.5%', minHeight: 62, justifyContent: 'center', padding: spacing.xs, borderWidth: 1, borderColor: colors.inputLine, borderRadius: radius.control, backgroundColor: colors.surface, gap: 2 },
  slotSelected: { backgroundColor: colors.sun, borderColor: colors.ink, borderWidth: 1.5 },
  slotUnavailable: { backgroundColor: colors.disabled, borderColor: colors.disabled },
  slotTime: { ...typography.labelCaption, fontFamily: fontFamilies.bold, color: colors.ink },
  slotStatus: { ...typography.labelCaption, fontSize: 10, lineHeight: 13, color: colors.text2 },
  muted: { color: colors.text2 },
  partyRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  stepButton: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.border, borderRadius: radius.control, backgroundColor: colors.surface },
  partyNumber: { ...typography.bodySmall, fontFamily: fontFamilies.bold, color: colors.ink, minWidth: 20, textAlign: 'center' },
  selectionMessage: { ...typography.labelCaption, color: colors.text2 },
  summary: { gap: 2, marginBottom: spacing.sm },
  selectionLabel: { ...typography.labelCaption, color: colors.text2 },
  selectionValue: { ...typography.bodySmall, fontFamily: fontFamilies.bold, color: colors.ink },
  bottomAction: { paddingHorizontal: spacing.screen, paddingTop: spacing.sm, paddingBottom: spacing.md, borderTopWidth: 1, borderTopColor: colors.border, backgroundColor: colors.cream },
  refreshIndicator: { position: 'absolute', top: spacing.sm, right: spacing.screen },
});
