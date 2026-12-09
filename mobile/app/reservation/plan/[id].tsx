// [DARI FIGMA] 12_Rencana_Kunjungan · Pink — data mengikuti kontrak AERIVA dan LocalLoop.
// Hanya peringatan: layar ini TIDAK mengubah reservasi.
import { Feather } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import {
  AppHeader,
  AppText,
  ALERT_BADGE,
  Button,
  Card,
  EmptyState,
  ErrorState,
  SOURCE_BADGE,
  ScreenContainer,
  Skeleton,
  SourceNotice,
  StatusBadge,
} from '@/components/common';
import { EventListItem } from '@/features/acara/components/EventCard';
import { ALERT_ADVICE } from '@/features/lingkungan/api';
import { getVisitPlan } from '@/features/rencana/api';
import { useResource } from '@/hooks/useResource';
import type { SourceEnvelope } from '@/services/types';
import { colors, radius, spacing } from '@/theme';
import { formatDateMedium, formatRelative, formatTime, formatTimeRange } from '@/utils/format';

const SOURCE_LABEL: Record<string, string> = { AERIVA: 'AERIVA (lingkungan)', LocalLoop: 'LocalLoop (acara)' };

function SourceRow({ env }: { env: SourceEnvelope<unknown> }) {
  return (
    <View style={styles.sourceRow}>
      <View style={[styles.dot, { backgroundColor: env.status === 'available' ? colors.success : env.status === 'error' ? colors.danger : colors.textMuted }]} />
      <View style={styles.flex}>
        <AppText variant="small">{SOURCE_LABEL[env.source] ?? env.source}</AppText>
        {env.updated_at ? (
          <AppText variant="caption" color="textMuted">
            Diperbarui {formatRelative(env.updated_at)}
          </AppText>
        ) : null}
      </View>
      <StatusBadge {...SOURCE_BADGE[env.status]} />
    </View>
  );
}

export default function VisitPlanScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const rid = id;
  const plan = useResource((s) => getVisitPlan(rid, s), [rid]);

  if (plan.status === 'loading') {
    return (
      <ScreenContainer header={<AppHeader title="Rencana Kunjungan" back mascot="bear" />}>
        <Skeleton height={200} radius={radius.lg} />
        <Skeleton height={110} radius={radius.lg} />
        <Skeleton height={140} radius={radius.lg} />
      </ScreenContainer>
    );
  }
  if (plan.status === 'error' || !plan.data) {
    return (
      <ScreenContainer header={<AppHeader title="Rencana Kunjungan" back mascot="bear" mascotMood="worried" />}>
        <ErrorState error={plan.error} onRetry={() => plan.reload()} />
      </ScreenContainer>
    );
  }

  const p = plan.data;
  const { environment, events } = p;

  return (
    <ScreenContainer
      header={<AppHeader title="Rencana Kunjungan" subtitle={`${p.facility_name} · ${formatDateMedium(p.date)} · ${formatTime(p.start_time)} · ${p.unit_name}`} back mascot="bear" />}
      refreshing={plan.refreshing}
      onRefresh={() => plan.reload({ silent: true }).catch(() => {})}
    >
      {environment.status === 'available' && environment.data ? (
        <Card style={styles.gap}>
          <View style={styles.head}>
            <AppText variant="title">Lingkungan</AppText>
            <StatusBadge {...ALERT_BADGE[environment.data.level]} />
          </View>
          <AppText variant="small">{environment.data.headline}</AppText>
          <AppText variant="caption" color="textSecondary">
            {ALERT_ADVICE[environment.data.level]}
          </AppText>
        </Card>
      ) : (
        <SourceNotice status={environment.status === 'not_covered' ? 'not_covered' : 'error'} source="AERIVA" message={environment.message} onRetry={() => plan.reload()} />
      )}

      <Card style={styles.gap}>
        <View style={styles.head}>
          <AppText variant="title">Acara LocalLoop</AppText>
          <AppText variant="caption" color="textMuted">{formatTimeRange(p.start_time, p.end_time)}</AppText>
        </View>
        <AppText variant="caption" color="textSecondary">Lokasi tiap acara berasal dari LocalLoop. Acara pada waktu yang sama belum tentu berlangsung di fasilitas reservasi ini.</AppText>
        {events.status === 'available' && events.data ? (
          events.data.length ? events.data.map((event) => (
            <EventListItem
              key={event.id}
              event={event}
              onPress={() => router.push({ pathname: '/events/[id]', params: { id: event.id } })}
            />
          )) : (
            <EmptyState title="Belum ada acara" message="LocalLoop tidak mencatat acara pada waktu kunjungan ini." compact />
          )
        ) : (
          <SourceNotice status={events.status === 'not_covered' ? 'not_covered' : 'error'} source="LocalLoop" message={events.message} onRetry={() => plan.reload()} />
        )}
      </Card>

      <Card style={styles.gap}>
        <AppText variant="title">Status sumber data</AppText>
        <SourceRow env={environment} />
        <SourceRow env={events} />
      </Card>

      <View style={styles.note}>
        <Feather name="info" size={16} color={colors.textSecondary} />
        <AppText variant="caption" color="textSecondary" style={styles.flex}>
          Informasi lingkungan AERIVA dan acara LocalLoop bersifat referensi; perubahan ini tidak mengubah reservasi.
        </AppText>
      </View>

      <Button label="Kembali ke Detail Reservasi" variant="secondary" onPress={() => router.back()} />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, gap: 2 },
  gap: { gap: spacing.sm },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  sourceRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  dot: { width: 8, height: 8, borderRadius: 4 },
  note: { flexDirection: 'row', gap: spacing.sm, alignItems: 'flex-start' },
});
