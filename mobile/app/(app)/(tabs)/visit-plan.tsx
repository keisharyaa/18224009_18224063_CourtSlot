import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { AppBadge } from '@/components/AppBadge';
import { AppButton } from '@/components/AppButton';
import { AppCard } from '@/components/AppCard';
import { AppHeader } from '@/components/AppHeader';
import { AppInput } from '@/components/AppInput';
import { EmptyView } from '@/components/EmptyView';
import { ErrorView } from '@/components/ErrorView';
import { LoadingView } from '@/components/LoadingView';
import { getVisitPlan, getVisitPlanError } from '@/features/visitPlan/service';
import type { VisitPlanQuery, SourceState, VisitSlot } from '@/features/visitPlan/types';
import { colors } from '@/theme/colors';
import { radius } from '@/theme/radius';
import { spacing } from '@/theme/spacing';
import { fontFamilies, typography } from '@/theme/typography';

function todayJakarta() {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(new Date());
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${values.year}-${values.month}-${values.day}`;
}

function isDateKey(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

function formatDateTime(value?: string | null) {
  if (!value) return 'Waktu belum tersedia';
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  return new Intl.DateTimeFormat('id-ID', { timeZone: 'Asia/Jakarta', dateStyle: 'medium', timeStyle: 'short' }).format(parsed);
}

function sourceLabel(status: SourceState['status']) {
  switch (status) {
    case 'ok': return 'OK';
    case 'stale': return 'Data tersimpan';
    case 'not_covered': return 'Di luar cakupan';
    default: return 'Tidak tersedia';
  }
}

function SourceStatus({ name, source }: { name: string; source: SourceState }) {
  const variant = source.status === 'ok' ? 'available' : source.status === 'not_covered' ? 'warning' : source.status === 'stale' ? 'outline' : 'occupied';
  const details = [
    source.message,
    source.updated_at ? `${source.stale ? 'Cache lama, fetch terakhir' : 'Diperbarui'} ${formatDateTime(source.updated_at)}${source.cached ? ' · cache' : ''}` : null,
  ].filter(Boolean).join(' · ') || 'Belum ada pembaruan sumber.';
  return (
    <AppCard style={styles.sourceRow} padding={spacing.sm}>
      <View style={styles.sourceCopy}>
        <Text style={styles.sourceName}>{name}</Text>
        <Text style={styles.muted}>{details}</Text>
      </View>
      <AppBadge label={sourceLabel(source.status)} variant={variant} />
    </AppCard>
  );
}

export default function VisitPlanScreen() {
  const router = useRouter();
  const [date, setDate] = useState(todayJakarta());
  const [city, setCity] = useState('Bandung');
  const [eventLocation, setEventLocation] = useState('');
  const [appliedFilters, setAppliedFilters] = useState({ date: todayJakarta(), city: 'Bandung', eventLocation: '' });
  const [filterError, setFilterError] = useState('');
  const [latInput, setLatInput] = useState('');
  const [lonInput, setLonInput] = useState('');
  const [confirmedCoordinates, setConfirmedCoordinates] = useState<{ lat: string; lon: string } | undefined>();
  const [facilityId, setFacilityId] = useState<string | undefined>();
  const [eventId, setEventId] = useState<number | undefined>();
  const [coordinateError, setCoordinateError] = useState('');

  const query = useMemo<VisitPlanQuery>(() => ({
    date: appliedFilters.date,
    city: appliedFilters.city,
    eventLocation: appliedFilters.eventLocation,
    facilityId,
    eventId,
    lat: confirmedCoordinates?.lat,
    lon: confirmedCoordinates?.lon,
  }), [appliedFilters, facilityId, eventId, confirmedCoordinates]);
  const result = useQuery({
    queryKey: ['visit-plan', query],
    queryFn: () => getVisitPlan(query),
    staleTime: 30_000,
  });

  const applySearch = () => {
    const next = { date: date.trim(), city: city.trim(), eventLocation: eventLocation.trim() };
    if (!isDateKey(next.date)) {
      setFilterError('Tanggal harus valid dengan format YYYY-MM-DD.');
      return;
    }
    setFilterError('');
    setFacilityId(undefined);
    setEventId(undefined);
    setConfirmedCoordinates(undefined);
    const unchanged = next.date === appliedFilters.date && next.city === appliedFilters.city && next.eventLocation === appliedFilters.eventLocation;
    setAppliedFilters(next);
    if (unchanged) void result.refetch();
  };

  const confirmCoordinates = () => {
    const lat = Number(latInput);
    const lon = Number(lonInput);
    if (!latInput.trim() || !lonInput.trim() || !Number.isFinite(lat) || !Number.isFinite(lon) || lat < -90 || lat > 90 || lon < -180 || lon > 180) {
      setCoordinateError('Masukkan pasangan koordinat WGS84 yang valid dan sudah dikonfirmasi.');
      return;
    }
    setCoordinateError('');
    setFacilityId(undefined);
    setConfirmedCoordinates({ lat: String(lat), lon: String(lon) });
  };

  const selectFacility = (id: string) => {
    setFacilityId((current) => current === id ? undefined : id);
    setConfirmedCoordinates(undefined);
    setEventId(undefined);
  };

  const selectEvent = (id: number) => {
    setEventId((current) => current === id ? undefined : id);
    setFacilityId(undefined);
    setConfirmedCoordinates(undefined);
  };

  const selectedSlot = (slot: VisitSlot) => {
    if (slot.status !== 'available' || new Date(slot.start).getTime() <= Date.now() || !facilityId || !result.data?.facilities.selected) return;
    router.push({ pathname: '/confirm', params: { facilityId, unitId: slot.unit_id, start: slot.start } });
  };

  return (
    <View style={styles.page}>
      <AppHeader title="Rencana Kunjungan" subtitle="Fasilitas, kondisi, dan acara publik" />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <AppCard style={styles.intro}>
          <Feather name="map" size={22} color={colors.navy} />
          <Text style={styles.introText}>Pilih tanggal dan fasilitas atau acara. Sumber eksternal bersifat informasi; booking tetap dikonfirmasi oleh CourtSlot Core.</Text>
        </AppCard>

        <Text style={styles.sectionTitle}>Ruang pencarian</Text>
        <AppInput label="Tanggal (YYYY-MM-DD)" value={date} onChangeText={setDate} placeholder="2026-12-05" autoCapitalize="none" />
        <AppInput label="Kota / area fasilitas" value={city} onChangeText={setCity} placeholder="Bandung" />
        <AppInput label="Filter lokasi teks LocalLoop (opsional)" value={eventLocation} onChangeText={setEventLocation} placeholder="Nama wilayah dari acara" />
        <View style={styles.buttonRow}>
          <AppButton label="Perbarui rencana" onPress={applySearch} variant="dark" style={styles.flexButton} loading={result.isFetching} />
        </View>
        {filterError ? <Text accessibilityRole="alert" style={styles.error}>{filterError}</Text> : null}

        {result.isLoading ? <LoadingView title="Menggabungkan sumber…" /> : result.isError ? (
          <ErrorView description={getVisitPlanError(result.error)} onRetry={() => { void result.refetch(); }} />
        ) : result.data ? (
          <>
            <Text style={styles.sectionTitle}>Status sumber</Text>
            <SourceStatus name="Slot dan fasilitas · CourtSlot" source={result.data.sources.courtslot} />
            <SourceStatus name="Kondisi dan rekomendasi · AERIVA" source={result.data.sources.aeriva} />
            <SourceStatus name="Acara publik · LocalLoop" source={result.data.sources.localloop} />

            <Text style={styles.sectionTitle}>Fasilitas CourtSlot</Text>
            <Text style={styles.muted}>Pilih fasilitas untuk melihat slot agregat dan kondisi AERIVA pada koordinat fasilitas yang disediakan CourtSlot.</Text>
            {result.data.facilities.items.length === 0 ? <Text style={styles.emptyInline}>Fasilitas tidak tersedia dari sumber saat ini.</Text> : result.data.facilities.items.map((facility) => {
              const active = facilityId === facility.id;
              return (
                <Pressable key={facility.id} accessibilityRole="button" accessibilityState={{ selected: active }} onPress={() => selectFacility(facility.id)}>
                  <AppCard style={[styles.itemCard, active && styles.selectedCard]}>
                    <View style={styles.itemCopy}>
                      <Text style={styles.itemTitle}>{facility.name}</Text>
                      <Text style={styles.muted}>{facility.address}</Text>
                      <Text style={styles.muted}>{facility.status === 'open' ? 'Status fasilitas: buka' : 'Status fasilitas: tutup'}</Text>
                    </View>
                    <Feather name={active ? 'check-circle' : 'circle'} size={20} color={active ? colors.success : colors.text2} />
                  </AppCard>
                </Pressable>
              );
            })}

            {facilityId ? (
              <View style={styles.sectionBlock}>
                <Text style={styles.sectionTitle}>Slot CourtSlot</Text>
                <Text style={styles.muted}>Snapshot agregat, bukan reservasi. Pilih slot yang tersedia untuk melanjutkan ke konfirmasi Core.</Text>
                {!result.data.availability ? <Text style={styles.emptyInline}>Ketersediaan fasilitas ini belum dapat dimuat.</Text> : result.data.availability.slots.length === 0 ? <EmptyView title="Tidak ada slot" description="Tidak ada slot pada rentang tanggal ini." /> : (
                  <View style={styles.slotList}>
                    {result.data.availability.slots.map((slot) => {
                      const future = new Date(slot.start).getTime() > Date.now();
                      const selectable = slot.status === 'available' && future;
                      return <Pressable key={`${slot.unit_id}-${slot.start}`} disabled={!selectable} onPress={() => selectedSlot(slot)} style={[styles.slotRow, !selectable && styles.slotDisabled]}>
                        <View style={styles.itemCopy}>
                          <Text style={styles.itemTitle}>{formatDateTime(slot.start)} – {formatDateTime(slot.end)}</Text>
                          <Text style={styles.muted}>Unit {slot.unit_id} · kapasitas tersisa {slot.remaining_capacity}</Text>
                        </View>
                        <AppBadge label={selectable ? 'Pilih' : slot.status === 'full' ? 'Penuh' : slot.status === 'closed' ? 'Tutup' : 'Lewat'} variant={selectable ? 'available' : 'occupied'} />
                      </Pressable>;
                    })}
                  </View>
                )}
              </View>
            ) : null}

            <Text style={styles.sectionTitle}>Kondisi lingkungan · AERIVA</Text>
            {result.data.environment ? (
              <AppCard style={styles.infoCard}>
                <Text style={styles.itemTitle}>Informasi untuk koordinat terpilih</Text>
                <Text style={styles.muted}>Koordinat bersumber dari {result.data.environment.location.selected_from === 'selected_courtslot_facility' ? 'fasilitas CourtSlot yang dipilih' : 'input lokasi yang Anda konfirmasi'}; ini bukan keputusan resmi penutupan.</Text>
                {result.data.sources.aeriva.status === 'not_covered' ? <Text style={styles.body}>Prakiraan AERIVA tidak mencakup rentang ini; tidak ada peringatan atau rekomendasi yang ditampilkan.</Text> : null}
                {result.data.environment.assessment ? <Text style={styles.body}>Assessment: {result.data.environment.assessment.data_status ?? 'status belum tersedia'}{result.data.environment.assessment.periods?.[0]?.caution_level ? ` · tingkat kewaspadaan ${result.data.environment.assessment.periods[0].caution_level}` : ''}</Text> : result.data.sources.aeriva.status !== 'not_covered' ? <Text style={styles.body}>Assessment tidak tersedia.</Text> : null}
                {result.data.environment.recommendations ? <Text style={styles.body}>Rekomendasi: {result.data.environment.recommendations.message ?? result.data.environment.recommendations.status ?? 'informasi tersedia'}</Text> : result.data.sources.aeriva.status !== 'not_covered' ? <Text style={styles.body}>Rekomendasi tidak tersedia.</Text> : null}
              </AppCard>
            ) : (
              <AppCard style={styles.infoCard}>
                <Text style={styles.itemTitle}>Lokasi perlu dikonfirmasi</Text>
                <Text style={styles.muted}>Lokasi LocalLoop hanya berupa teks. CourtSlot tidak menebak koordinat dan tidak menyatakan acara berdekatan dengan fasilitas.</Text>
                <AppInput label="Latitude terkonfirmasi" value={latInput} onChangeText={setLatInput} placeholder="Contoh format: -6.9" keyboardType="decimal-pad" />
                <AppInput label="Longitude terkonfirmasi" value={lonInput} onChangeText={setLonInput} placeholder="Contoh format: 107.6" keyboardType="decimal-pad" />
                {coordinateError ? <Text accessibilityRole="alert" style={styles.error}>{coordinateError}</Text> : null}
                <AppButton label="Konfirmasi koordinat untuk AERIVA" onPress={confirmCoordinates} variant="outline" />
              </AppCard>
            )}

            <Text style={styles.sectionTitle}>Acara publik · LocalLoop</Text>
            <Text style={styles.muted}>Acara ditampilkan sebagai informasi publik. Memilih acara tidak mendaftarkan Anda ke LocalLoop.</Text>
            {result.data.events.items.length === 0 ? <Text style={styles.emptyInline}>Belum ada acara publik untuk filter ini.</Text> : result.data.events.items.map((event) => {
              const active = eventId === event.id;
              return (
                <Pressable key={event.id} accessibilityRole="button" accessibilityState={{ selected: active }} onPress={() => selectEvent(event.id)}>
                  <AppCard style={[styles.eventCard, active && styles.selectedCard]}>
                    <View style={styles.eventHeading}>
                      <Text style={styles.itemTitle}>{event.title}</Text>
                      <AppBadge label={active ? 'Dipilih' : 'Acara'} variant={active ? 'active' : 'outline'} />
                    </View>
                    {event.starts_at ? <Text style={styles.body}>{formatDateTime(event.starts_at)}{event.ends_at ? ` – ${formatDateTime(event.ends_at)}` : ''}</Text> : null}
                    {event.location ? <Text style={styles.muted}>{event.facility_match?.label ?? event.location_context ?? 'Kegiatan di kota ini pada tanggal tersebut'}: {event.location}</Text> : <Text style={styles.muted}>Lokasi acara belum tersedia.</Text>}
                    {event.description ? <Text style={styles.body}>{event.description}</Text> : null}
                    {active ? <Text style={styles.muted}>Acara ini tidak dicocokkan otomatis dengan fasilitas CourtSlot. Konfirmasikan koordinat acara secara terpisah bila ingin meminta assessment AERIVA.</Text> : null}
                  </AppCard>
                </Pressable>
              );
            })}
            {result.isFetching ? <LoadingView title="Memperbarui sumber…" /> : null}
          </>
        ) : null}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.cream },
  content: { padding: spacing.screen, paddingBottom: spacing.xl, gap: spacing.sm },
  intro: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm, backgroundColor: colors.tintBlue },
  introText: { ...typography.bodySmall, color: colors.ink, flex: 1 },
  sectionTitle: { ...typography.titleCard, color: colors.ink, marginTop: spacing.md },
  buttonRow: { flexDirection: 'row', gap: spacing.sm },
  flexButton: { flex: 1 },
  sourceRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  sourceCopy: { flex: 1, gap: 3 },
  sourceName: { ...typography.bodySmall, fontFamily: fontFamilies.bold, color: colors.ink },
  muted: { ...typography.labelCaption, color: colors.text2 },
  body: { ...typography.bodySmall, color: colors.text2 },
  emptyInline: { ...typography.bodySmall, color: colors.text2, paddingVertical: spacing.sm },
  itemCard: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, borderRadius: radius.card, marginTop: spacing.xs },
  itemCopy: { flex: 1, gap: 3 },
  itemTitle: { ...typography.bodySmall, fontFamily: fontFamilies.bold, color: colors.ink },
  selectedCard: { borderColor: colors.success, borderWidth: 2 },
  sectionBlock: { gap: spacing.xs },
  slotList: { gap: spacing.xs, marginTop: spacing.xs },
  slotRow: { minHeight: 62, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, padding: spacing.sm, borderWidth: 1, borderColor: colors.border, borderRadius: radius.card, backgroundColor: colors.surface },
  slotDisabled: { backgroundColor: colors.disabled, opacity: 0.8 },
  infoCard: { gap: spacing.sm },
  error: { ...typography.labelCaption, color: colors.error },
  eventCard: { gap: spacing.xs, marginTop: spacing.xs },
  eventHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.xs },
});
