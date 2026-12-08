// [DARI FIGMA] 06 · Konfirmasi (Buat Reservasi) + 13 · Konflik slot (dialog) — HiFi v2
import { Feather } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import {
  AppHeader,
  AppText,
  Button,
  Card,
  ConfirmDialog,
  ErrorState,
  FacilityAvatar,
  PressableScale,
  ProgressBar,
  ScreenContainer,
  Skeleton,
  useToast,
} from '@/components/common';
import { DEFAULT_MAX_PARTICIPANTS } from '@/constants/config';
import { getFacility } from '@/features/fasilitas/api';
import { getMyQuota, createReservation } from '@/features/reservasi/api';
import { quotaGroupFor } from '@/features/reservasi/quota';
import { useResource } from '@/hooks/useResource';
import { ApiError, toErrorMessage } from '@/services/api';
import { colors, radius, spacing } from '@/theme';
import { formatDateMedium, formatRupiah, formatTimeRange } from '@/utils/format';
import { haptics } from '@/utils/haptics';

export default function ConfirmReservationScreen() {
  const p = useLocalSearchParams<{ facilityId: string; unitId: string; date: string; slotIds: string; start: string; end: string }>();
  const toast = useToast();
  const facility = useResource((s) => getFacility(p.facilityId, s), [p.facilityId]);
  const myQuota = useResource((s) => getMyQuota(s), []);
  const unit = facility.data?.units.find((u) => String(u.id) === p.unitId);
  const slotIds = useMemo(() => (p.slotIds ?? '').split(',').filter(Boolean), [p.slotIds]);
  const maxPeople = unit?.max_participants ?? unit?.capacity ?? DEFAULT_MAX_PARTICIPANTS;

  const [people, setPeople] = useState(1);
  const [agree, setAgree] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [conflict, setConflict] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inFlight = useRef(false);

  const total = (unit?.price ?? 0) * slotIds.length * (unit?.fee_basis === 'PER_PERSON' ? people : 1);
  const quota = useMemo(() => {
    if (!myQuota.data || !facility.data) return null;
    const group = quotaGroupFor(facility.data.type);
    const category = group.key === 'olahraga' ? 'OLAHRAGA' : group.key === 'baca' ? 'RUANG_BACA' : 'TAMAN_GEDUNG';
    const q = myQuota.data.categories.find((row) => row.category === category);
    return q ? { label: group.label, used: q.used, max: q.limit } : null;
  }, [myQuota.data, facility.data]);

  const submit = async () => {
    if (inFlight.current || !unit) return; // cegah double-submit
    if (!agree) {
      haptics.warning();
      setError('Centang "Saya memahami aturan" untuk melanjutkan.');
      return;
    }
    inFlight.current = true;
    setSubmitting(true);
    setError(null);
    try {
      const r = await createReservation({
        unit_id: unit.id,
        start: p.start,
        slot_count: slotIds.length,
        party_size: people,
        date: p.date,
        facility_id: facility.data?.id,
        facility_name: facility.data?.name,
        unit_name: unit.name,
      });
      haptics.success();
      if (r.status === 'PENDING_PAYMENT') {
        router.replace({ pathname: '/reservation/payment/[id]', params: { id: String(r.id) } });
      } else {
        toast.show({ title: 'Reservasi terkonfirmasi', message: `${r.unit_name} · ${formatTimeRange(r.start_time, r.end_time)}`, tone: 'success' });
        router.replace({ pathname: '/reservation/[id]', params: { id: String(r.id), fresh: '1' } });
      }
    } catch (e) {
      haptics.error();
      if (e instanceof ApiError && e.kind === 'conflict' && (e.code === 'SLOT_TAKEN' || e.code === 'SLOT_UNAVAILABLE' || /slot/i.test(e.message))) setConflict(true);
      else setError(toErrorMessage(e));
    } finally {
      inFlight.current = false;
      setSubmitting(false);
    }
  };

  if (facility.status === 'loading') {
    return (
      <ScreenContainer header={<AppHeader title="Konfirmasi" subtitle="Periksa sebelum memesan" back mascot="bear" />}>
        <Skeleton height={200} radius={radius.lg} />
        <Skeleton height={72} radius={radius.lg} />
        <Skeleton height={120} radius={radius.lg} />
      </ScreenContainer>
    );
  }
  if (facility.status === 'error' || !facility.data || !unit) {
    return (
      <ScreenContainer header={<AppHeader title="Konfirmasi" back mascot="bear" mascotMood="worried" />}>
        <ErrorState error={facility.error} message={!unit ? 'Unit tidak ditemukan.' : undefined} onRetry={() => facility.reload()} />
      </ScreenContainer>
    );
  }

  const f = facility.data;
  return (
    <ScreenContainer
      header={<AppHeader title="Konfirmasi" subtitle="Periksa sebelum memesan" back mascot="bear" />}
      footer={<Button label={total > 0 ? `Pesan & Bayar ${formatRupiah(total)}` : 'Konfirmasi Reservasi'} onPress={submit} loading={submitting} disabled={!agree} />}
    >
      <Card style={styles.summary}>
        <View style={styles.head}>
          <FacilityAvatar type={f.type} size={52} />
          <View style={styles.flex}>
            <AppText variant="title">{f.name}</AppText>
            <AppText variant="caption" color="textMuted">
              {unit.name} · {unit.booking_mode === 'slot' ? 'Slot eksklusif' : 'Kapasitas bersama'}
            </AppText>
          </View>
        </View>
        <View style={styles.divider} />
        <Row label="Tanggal" value={formatDateMedium(p.date)} />
        <Row label="Waktu" value={`${formatTimeRange(p.start, p.end)}${slotIds.length > 1 ? ` (${slotIds.length} slot)` : ''}`} />
        <Row label="Tarif" value={total > 0 ? formatRupiah(total) : 'Rp0 (ditetapkan Dinas)'} />
      </Card>

      <Card style={styles.stepperCard}>
        <View style={styles.flex}>
          <AppText variant="title">Jumlah peserta</AppText>
          <AppText variant="caption" color="textMuted">
            Maks {maxPeople} orang
          </AppText>
        </View>
        <View style={styles.stepper}>
          <StepBtn icon="minus" disabled={people <= 1} onPress={() => setPeople((n) => Math.max(1, n - 1))} label="Kurangi peserta" />
          <AppText variant="h3" style={styles.count} accessibilityLiveRegion="polite">
            {people}
          </AppText>
          <StepBtn icon="plus" disabled={people >= maxPeople} onPress={() => setPeople((n) => Math.min(maxPeople, n + 1))} label="Tambah peserta" primary />
        </View>
      </Card>

      <Card style={styles.rules}>
        <AppText variant="title">Aturan penting</AppText>
        {f.rules.map((r) => (
          <AppText key={r} variant="small">
            • {r}
          </AppText>
        ))}
        {quota ? (
          <View style={styles.quota}>
            <View style={styles.quotaHead}>
              <AppText variant="smallStrong">Kuota pekan ini · {quota.label}</AppText>
              <AppText variant="smallStrong">
                {quota.used}/{quota.max ?? '∞'}
              </AppText>
            </View>
            <ProgressBar value={quota.max ? quota.used / quota.max : 0} color={quota.max !== null && quota.used >= quota.max ? colors.danger : colors.secondary} />
            <AppText variant="caption" color="textMuted">
              {quota.max !== null && quota.used >= quota.max ? 'Kuota penuh: server mungkin menolak reservasi ini.' : 'Pemesanan ini memakai 1 kuota'}
            </AppText>
          </View>
        ) : null}
      </Card>

      {total > 0 ? (
        <Card tone="warning" style={styles.row}>
          <Feather name="credit-card" size={18} color={colors.warning} />
          <AppText variant="small" style={styles.flex}>
            Reservasi berbayar ditahan 15 menit. Selesaikan pembayaran simulasi sebelum waktu habis.
          </AppText>
        </Card>
      ) : null}

      <Pressable
        onPress={() => {
          haptics.tap();
          setAgree((a) => !a);
          setError(null);
        }}
        style={styles.row}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: agree }}
      >
        <View style={[styles.checkbox, agree && styles.checkboxOn]}>{agree ? <Feather name="check" size={16} color={colors.onSecondary} /> : null}</View>
        <AppText variant="small" style={styles.flex}>
          Saya memahami aturan di atas
        </AppText>
      </Pressable>

      {error ? (
        <AppText variant="smallStrong" color="dangerText" accessibilityRole="alert">
          {error}
        </AppText>
      ) : null}

      <ConfirmDialog
        visible={conflict}
        mood="worried"
        title="Slot sudah terisi"
        message={`Pengguna lain lebih dulu memesan ${formatTimeRange(p.start, p.end)}. Pilihan sudah diperbarui, pilih slot lain.`}
        confirmLabel="Lihat Slot Lain"
        cancelLabel="Tutup"
        tone="primary"
        onCancel={() => setConflict(false)}
        onConfirm={() => {
          setConflict(false);
          router.back();
        }}
      />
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

function StepBtn({ icon, onPress, disabled, label, primary }: { icon: 'plus' | 'minus'; onPress: () => void; disabled?: boolean; label: string; primary?: boolean }) {
  return (
    <PressableScale
      onPress={() => {
        haptics.tap();
        onPress();
      }}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={[styles.stepBtn, primary && !disabled && styles.stepPrimary, disabled && styles.stepDisabled]}
    >
      <Feather name={icon} size={18} color={disabled ? colors.textMuted : colors.text} />
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, gap: 2 },
  summary: { gap: spacing.sm },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  divider: { height: 1, backgroundColor: colors.divider, marginVertical: spacing.xs },
  kv: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.md },
  kvValue: { flexShrink: 1, textAlign: 'right' },
  stepperCard: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  count: { minWidth: 28, textAlign: 'center' },
  stepBtn: { width: 36, height: 36, borderRadius: 18, borderWidth: 1.5, borderColor: colors.text, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface },
  stepPrimary: { backgroundColor: colors.primary },
  stepDisabled: { borderColor: colors.border },
  rules: { gap: spacing.xs },
  quota: { marginTop: spacing.md, gap: spacing.xs, paddingTop: spacing.md, borderTopWidth: 1, borderTopColor: colors.divider },
  quotaHead: { flexDirection: 'row', justifyContent: 'space-between' },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  checkbox: { width: 24, height: 24, borderRadius: 7, borderWidth: 2, borderColor: colors.secondary, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface },
  checkboxOn: { backgroundColor: colors.secondary },
});
