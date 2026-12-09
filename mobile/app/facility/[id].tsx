// [DARI FIGMA] 04 · Detail dan slot (eksklusif), 05 · Detail dan sesi (kapasitas) — HiFi v2
// + peringatan cuaca dari 06_Pilih_Slot · Pink (hanya peringatan, tetap bisa dipesan)
import { Feather } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  AppHeader,
  AppText,
  Button,
  Card,
  ErrorState,
  PressableScale,
  ScreenContainer,
  Skeleton,
  StatusBadge,
  useToast,
} from '@/components/common';
import { getFacility, getSlots } from '@/features/fasilitas/api';
import { DateStrip } from '@/features/fasilitas/components/DateStrip';
import { SessionList, SlotGrid } from '@/features/fasilitas/components/SlotPicker';
import type { Slot, Unit } from '@/features/fasilitas/types';
import { getEnvironmentForecast } from '@/features/lingkungan/api';
import { useResource } from '@/hooks/useResource';
import { colors, radius, spacing } from '@/theme';
import { formatRupiah, formatTimeRange, toISODate } from '@/utils/format';
import { haptics } from '@/utils/haptics';

function unitMeta(u: Unit): string {
  const price = u.price > 0 ? `${formatRupiah(u.price)}/slot` : 'Gratis';
  return u.booking_mode === 'slot' ? `Maks ${u.capacity} orang · ${price}` : `Kapasitas ${u.capacity} orang · ${price}`;
}

const EMPTY_SELECTION: string[] = [];

export default function FacilityDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const facilityId = id;
  const toast = useToast();
  const facility = useResource((s) => getFacility(facilityId, s), [facilityId]);
  const [chosenUnitId, setChosenUnitId] = useState<string | number | null>(null);
  const [date, setDate] = useState(() => toISODate(new Date()));
  const [selection, setSelection] = useState<{ key: string; ids: string[] }>({ key: '', ids: [] });
  const unitId = facility.data?.units.some((u) => u.id === chosenUnitId)
    ? chosenUnitId
    : facility.data?.units[0]?.id ?? null;
  const selectionKey = `${unitId ?? ''}:${date}`;
  const selected = selection.key === selectionKey ? selection.ids : EMPTY_SELECTION;
  const setSelected = (ids: string[]) => setSelection({ key: selectionKey, ids });

  const unit = facility.data?.units.find((u) => u.id === unitId) ?? null;
  const slots = useResource((s) => (unitId ? getSlots(unitId, date, s) : Promise.resolve({ unit_id: 0, date, slots: [] })), [unitId, date], unitId != null);
  // Peringatan cuaca opsional: kegagalan diabaikan agar tidak menghalangi pemesanan.
  const env = useResource((s) => getEnvironmentForecast(date, s, facilityId), [date, facilityId]);

  const slotList = useMemo(() => slots.data?.slots ?? [], [slots.data]);
  const chosen = useMemo(() => slotList.filter((s) => selected.includes(s.id)).sort((a, b) => a.start.localeCompare(b.start)), [slotList, selected]);
  const range = useMemo(() => chosen.length ? { start: chosen[0].start, end: chosen[chosen.length - 1].end } : null, [chosen]);

  const weatherWarning = useMemo(() => {
    if (!range || env.data?.status !== 'available' || !env.data.data) return null;
    const hit = env.data.data.periods.find((p) => p.start < range.end && p.end > range.start && ((p.indicators.rain_probability ?? 0) >= 60 || p.level === 'CAUTION' || p.level === 'HIGH_CAUTION'));
    if (!hit) return null;
    const rain = hit.indicators.rain_probability;
    return rain != null && rain >= 60 ? `Hujan ${rain}% pada ${formatTimeRange(hit.start, hit.end)}` : `${hit.label}: ${hit.note ?? 'kondisi lingkungan perlu diwaspadai'}`;
  }, [range, env.data]);

  const toggleSlot = (slot: Slot) => {
    if (!unit) return;
    if (unit.booking_mode === 'capacity') {
      setSelected([slot.id]);
      return;
    }
    const max = unit.max_consecutive_slots ?? 1;
    const idx = slotList.findIndex((s) => s.id === slot.id);
    if (selected.includes(slot.id)) {
      // Lepas slot di ujung saja agar tetap berurutan.
      const sel = slotList.map((s, i) => (selected.includes(s.id) ? i : -1)).filter((i) => i >= 0);
      if (idx === sel[0] || idx === sel[sel.length - 1]) setSelected(selected.filter((s) => s !== slot.id));
      else setSelected([slot.id]);
      return;
    }
    const sel = slotList.map((s, i) => (selected.includes(s.id) ? i : -1)).filter((i) => i >= 0);
    const adjacent = sel.length > 0 && (idx === sel[0] - 1 || idx === sel[sel.length - 1] + 1);
    if (!adjacent) {
      setSelected([slot.id]);
      return;
    }
    if (sel.length >= max) {
      haptics.warning();
      toast.show({ title: `Maksimal ${max} slot berurutan`, message: 'Lepas slot lain dulu untuk memilih ini.' });
      return;
    }
    setSelected([...selected, slot.id]);
  };

  const next = () => {
    if (!unit || !range || !facility.data) return;
    haptics.light();
    router.push({
      pathname: '/reservation/confirm',
      params: {
        facilityId: String(facility.data.id),
        unitId: String(unit.id),
        date,
        slotIds: selected.join(','),
        start: range.start,
        end: range.end,
      },
    });
  };

  if (facility.status === 'loading') {
    return (
      <ScreenContainer header={<AppHeader title="Memuat..." back mascot="bear" />}>
        <Skeleton height={16} width="60%" />
        <Skeleton height={64} radius={radius.lg} />
        <Skeleton height={64} radius={radius.lg} />
        <Skeleton height={72} radius={radius.lg} />
        <Skeleton height={180} radius={radius.lg} />
      </ScreenContainer>
    );
  }
  if (facility.status === 'error' || !facility.data) {
    return (
      <ScreenContainer header={<AppHeader title="Fasilitas" back mascot="bear" mascotMood="worried" />}>
        <ErrorState error={facility.error} onRetry={() => facility.reload()} />
      </ScreenContainer>
    );
  }

  const f = facility.data;
  const isCapacity = unit?.booking_mode === 'capacity';

  return (
    <ScreenContainer
      header={<AppHeader title={f.name} subtitle={f.agency} back mascot="bear" />}
      footer={
        <View style={styles.footer}>
          <AppText variant="smallStrong" numberOfLines={1}>
            {range
              ? `Dipilih: ${formatTimeRange(range.start, range.end)}${!isCapacity && chosen.length > 1 ? ` (${chosen.length} slot berurutan)` : ''}`
              : isCapacity
                ? 'Pilih satu sesi'
                : 'Pilih slot (boleh beberapa berurutan)'}
          </AppText>
          <Button label="Lanjut ke Konfirmasi" onPress={next} disabled={!range || !f.is_open} />
        </View>
      }
    >
      <View style={styles.address}>
        <Feather name="map-pin" size={16} color={colors.textSecondary} />
        <AppText variant="small" color="textSecondary" style={styles.flex}>
          {f.address}
          {f.distance_km != null ? ` · ${f.distance_km.toFixed(1).replace('.', ',')} km` : ''}
          {f.open_hours ? ` · ${f.open_hours}` : ''}
        </AppText>
      </View>

      {!f.is_open ? (
        <Card tone="danger" style={styles.row}>
          <Feather name="slash" size={18} color={colors.dangerText} />
          <AppText variant="smallStrong" color="dangerText" style={styles.flex}>
            Fasilitas tutup sementara. Reservasi belum bisa dibuat.
          </AppText>
        </Card>
      ) : null}

      <View style={styles.section}>
        <AppText variant="h3">Pilih unit</AppText>
        {f.units.map((u) => {
          const sel = u.id === unitId;
          return (
            <Card
              key={u.id}
              selected={sel}
              onPress={() => {
                haptics.tap();
                setChosenUnitId(u.id);
              }}
              accessibilityLabel={`${u.name}, ${unitMeta(u)}`}
              style={styles.unit}
            >
              <View style={styles.flex}>
                <AppText variant="title">{u.name}</AppText>
                <AppText variant="caption" color="textMuted">
                  {unitMeta(u)}
                </AppText>
              </View>
              <StatusBadge label={u.booking_mode === 'slot' ? 'Slot' : 'Kapasitas'} tone={sel ? 'warning' : 'outline'} />
            </Card>
          );
        })}
      </View>

      <View style={styles.section}>
        <AppText variant="h3">Pilih tanggal</AppText>
        <DateStrip value={date} onChange={setDate} />
      </View>

      <View style={styles.section}>
        <AppText variant="h3">{isCapacity ? 'Pilih sesi' : 'Pilih slot'}</AppText>
        {slots.status === 'loading' ? (
          <View style={styles.skelGrid}>
            {Array.from({ length: 6 }, (_, i) => (
              <Skeleton key={i} width="31.5%" height={52} radius={radius.sm} />
            ))}
          </View>
        ) : slots.status === 'error' ? (
          <Card tone="muted">
            <ErrorState compact error={slots.error} onRetry={() => slots.reload()} />
          </Card>
        ) : slotList.length === 0 ? (
          <Card tone="muted">
            <AppText variant="small" color="textSecondary" align="center">
              Tidak ada slot pada tanggal ini.
            </AppText>
          </Card>
        ) : isCapacity ? (
          <SessionList slots={slotList} selected={selected[0] ?? null} onSelect={toggleSlot} />
        ) : (
          <SlotGrid slots={slotList} selected={selected} onToggle={toggleSlot} />
        )}
      </View>

      {weatherWarning ? (
        <Card tone="warning" style={styles.row}>
          <Feather name="cloud-rain" size={18} color={colors.warning} />
          <View style={styles.flex}>
            <AppText variant="smallStrong">{weatherWarning} (AERIVA)</AppText>
            <AppText variant="caption" color="textSecondary">
              Hanya peringatan, tetap bisa dipesan.
            </AppText>
          </View>
        </Card>
      ) : null}

      {f.rules.length > 0 ? (
        <Card style={styles.rules}>
          <AppText variant="title">Aturan pemesanan</AppText>
          {f.rules.map((r) => (
            <View key={r} style={styles.ruleRow}>
              <AppText variant="small">•</AppText>
              <AppText variant="small" style={styles.flex}>
                {r}
              </AppText>
            </View>
          ))}
        </Card>
      ) : null}

      <PressableScale onPress={() => router.push('/environment')} style={styles.envLink} accessibilityRole="link">
        <Feather name="sun" size={16} color={colors.secondary} />
        <AppText variant="smallStrong" style={styles.envText}>
          Lihat prakiraan lingkungan hari ini
        </AppText>
      </PressableScale>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, gap: 2 },
  address: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  section: { gap: spacing.sm },
  unit: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  skelGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  rules: { gap: spacing.xs },
  ruleRow: { flexDirection: 'row', gap: spacing.sm },
  footer: { gap: spacing.sm },
  envLink: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, alignSelf: 'center', padding: spacing.sm },
  envText: { color: colors.secondary },
});
