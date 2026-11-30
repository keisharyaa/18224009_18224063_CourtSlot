import { useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { AppButton } from '@/components/AppButton';
import { AppHeader } from '@/components/AppHeader';
import { AppCard } from '@/components/AppCard';
import { EmptyView } from '@/components/EmptyView';
import { ErrorView } from '@/components/ErrorView';
import { LoadingView } from '@/components/LoadingView';
import { useFacility, useUnitSlots } from '@/features/facilities/facilityQueries';
import type { FacilitySlot } from '@/features/facilities/types';
import { colors } from '@/theme/colors';
import { radius } from '@/theme/radius';
import { spacing } from '@/theme/spacing';
import { fontFamilies, typography } from '@/theme/typography';

function localDateKey(date: Date) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${values.year}-${values.month}-${values.day}`;
}

function formatTime(iso: string) {
  return new Intl.DateTimeFormat('id-ID', { timeZone: 'Asia/Jakarta', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(iso));
}

function formatDate(date: Date) {
  return new Intl.DateTimeFormat('id-ID', { timeZone: 'Asia/Jakarta', weekday: 'short', day: 'numeric' }).format(date);
}

export default function UnitSlotsScreen() {
  const { facilityId, unitId } = useLocalSearchParams<{ facilityId: string; unitId: string }>();
  const router = useRouter();
  const [selectedDate, setSelectedDate] = useState(() => new Date());
  const [selectedSlot, setSelectedSlot] = useState<FacilitySlot | null>(null);
  const dateKey = localDateKey(selectedDate);
  const facilityQuery = useFacility(facilityId);
  const slotsQuery = useUnitSlots(unitId, dateKey);
  const unit = facilityQuery.data?.units.find((item) => item.id === unitId);
  const dates = useMemo(() => {
    const today = localDateKey(new Date()).split('-').map(Number);
    return Array.from({ length: 6 }, (_, index) => new Date(Date.UTC(today[0], today[1] - 1, today[2] + index, 12)));
  }, []);
  const selectable = (slot: FacilitySlot) => slot.status === 'available' && new Date(slot.start).getTime() > Date.now();

  const continueToConfirmation = () => {
    if (!selectedSlot) return;
    router.push({ pathname: '/confirm', params: { facilityId, unitId, start: selectedSlot.start } });
  };

  return (
    <View style={styles.page}>
      <AppHeader title={facilityQuery.data?.name ?? 'Pilih waktu'} subtitle={unit?.name} onBack={() => router.back()} />
      {facilityQuery.isLoading ? <LoadingView title="Memuat unit…" /> : facilityQuery.isError || !unit ? <View style={styles.state}><ErrorView description="Informasi unit tidak dapat dimuat." onRetry={() => { void facilityQuery.refetch(); }} /></View> : (
        <>
          <ScrollView contentContainerStyle={styles.content}>
            <Text style={styles.sectionTitle}>Pilih tanggal</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.dates}>
              {dates.map((date) => {
                const active = localDateKey(date) === dateKey;
                return <Pressable key={localDateKey(date)} accessibilityRole="button" accessibilityState={{ selected: active }} onPress={() => { setSelectedDate(date); setSelectedSlot(null); }} style={[styles.date, active && styles.dateActive]}><Text style={[styles.dateLabel, active && styles.dateLabelActive]}>{formatDate(date)}</Text><Text style={[styles.dateDay, active && styles.dateLabelActive]}>{date.getDate()}</Text></Pressable>;
              })}
            </ScrollView>

            <View style={styles.sectionHeading}><Text style={styles.sectionTitle}>Pilih slot</Text>{unit.slot_minutes ? <Text style={styles.caption}>{unit.slot_minutes} menit</Text> : null}</View>
            {slotsQuery.isLoading ? <LoadingView title="Memuat slot…" /> : slotsQuery.isError ? <ErrorView description="Ketersediaan slot tidak dapat dimuat." onRetry={() => { void slotsQuery.refetch(); }} /> : slotsQuery.data?.length === 0 ? <EmptyView title="Tidak ada slot" description="Tidak ada slot operasional pada tanggal ini." /> : (
              <View style={styles.slotGrid}>
                {(slotsQuery.data ?? []).map((slot) => {
                  const active = selectedSlot?.start === slot.start;
                  const available = selectable(slot);
                  const statusText = available ? 'Tersedia' : slot.status === 'full' ? 'Terisi' : slot.status === 'closed' ? 'Ditutup' : 'Lewat';
                  return (
                    <Pressable key={slot.start} accessibilityRole="button" accessibilityState={{ selected: active, disabled: !available }} disabled={!available} onPress={() => setSelectedSlot(slot)} style={[styles.slot, active && styles.slotSelected, !available && styles.slotUnavailable]}>
                      <Text style={[styles.slotTime, !available && styles.muted]}>{formatTime(slot.start)}–{formatTime(slot.end)}</Text>
                      <Text style={[styles.slotStatus, !available && styles.muted]}>{statusText}</Text>
                    </Pressable>
                  );
                })}
              </View>
            )}
            {selectedSlot ? <AppCard style={styles.selection}><Text style={styles.selectionLabel}>Dipilih</Text><Text style={styles.selectionValue}>{formatTime(selectedSlot.start)}–{formatTime(selectedSlot.end)}</Text></AppCard> : null}
          </ScrollView>
          <View style={styles.bottomAction}><AppButton label="Lanjut ke Konfirmasi" disabled={!selectedSlot || facilityQuery.data?.status !== 'open'} onPress={continueToConfirmation} /></View>
        </>
      )}
      {slotsQuery.isFetching && !slotsQuery.isLoading ? <ActivityIndicator style={styles.refreshIndicator} color={colors.navy} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.cream },
  content: { paddingHorizontal: spacing.screen, paddingTop: spacing.lg, paddingBottom: 104, gap: spacing.md },
  state: { flex: 1, justifyContent: 'center', paddingHorizontal: spacing.screen },
  sectionTitle: { ...typography.bodySmall, fontFamily: fontFamilies.bold, color: colors.ink },
  sectionHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  caption: { ...typography.labelCaption, color: colors.text2 },
  dates: { gap: spacing.xs, paddingVertical: 2 },
  date: { width: 52, minHeight: 64, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.border, borderRadius: radius.control, backgroundColor: colors.surface, gap: 2 },
  dateActive: { backgroundColor: colors.navy, borderColor: colors.navy },
  dateLabel: { ...typography.labelCaption, color: colors.text2 },
  dateDay: { ...typography.bodySmall, fontFamily: fontFamilies.bold, color: colors.ink },
  dateLabelActive: { color: colors.surface },
  slotGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  slot: { width: '31.5%', minHeight: 62, justifyContent: 'center', padding: spacing.xs, borderWidth: 1, borderColor: colors.inputLine, borderRadius: radius.control, backgroundColor: colors.surface, gap: 2 },
  slotSelected: { backgroundColor: colors.sun, borderColor: colors.ink, borderWidth: 1.5 },
  slotUnavailable: { backgroundColor: colors.disabled, borderColor: colors.disabled },
  slotTime: { ...typography.labelCaption, fontFamily: fontFamilies.bold, color: colors.ink },
  slotStatus: { ...typography.labelCaption, fontSize: 10, lineHeight: 13, color: colors.text2 },
  muted: { color: colors.text2 },
  selection: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: spacing.sm },
  selectionLabel: { ...typography.bodySmall, color: colors.text2 },
  selectionValue: { ...typography.bodySmall, fontFamily: fontFamilies.bold, color: colors.ink },
  bottomAction: { paddingHorizontal: spacing.screen, paddingTop: spacing.sm, paddingBottom: spacing.md, borderTopWidth: 1, borderTopColor: colors.border, backgroundColor: colors.cream },
  refreshIndicator: { position: 'absolute', top: spacing.sm, right: spacing.screen },
});
