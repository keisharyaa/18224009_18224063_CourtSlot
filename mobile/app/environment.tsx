// [DESAIN BARU] Prakiraan Lingkungan (AERIVA)
// Keputusan desain: ringkasan hari ini di kartu besar (warna = tingkat kewaspadaan), lalu periode
// sebagai baris yang bisa dibandingkan cepat, lalu rekomendasi waktu beserta alasan.
// not_covered / error tidak pernah ditampilkan sebagai "aman".
import { Feather } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  ALERT_BADGE,
  AppHeader,
  AppText,
  Button,
  Card,
  EmptyState,
  ErrorState,
  FadeInView,
  ScreenContainer,
  SectionHeader,
  Skeleton,
  SourceNotice,
  StatusBadge,
  useToast,
} from '@/components/common';
import { ALERT_ADVICE, getEnvironmentForecast } from '@/features/lingkungan/api';
import { IndicatorTile, uvLabel } from '@/features/lingkungan/components/IndicatorTile';
import type { AlertLevel, EnvPeriod } from '@/features/lingkungan/types';
import { useResource } from '@/hooks/useResource';
import { colors, radius, spacing } from '@/theme';
import { formatDateLong, formatRelative, formatTimeRange } from '@/utils/format';

const LEVEL_TONE: Record<AlertLevel, 'success' | 'warning' | 'muted' | 'danger'> = {
  GOOD: 'success',
  MODERATE: 'warning',
  CAUTION: 'warning',
  HIGH_CAUTION: 'danger',
};

const WEATHER_ICON: Record<string, keyof typeof Feather.glyphMap> = { sun: 'sun', cloud: 'cloud', 'cloud-rain': 'cloud-rain', 'cloud-lightning': 'cloud-lightning', wind: 'wind' };

function PeriodRow({ p }: { p: EnvPeriod }) {
  const i = p.indicators;
  return (
    <Card style={styles.period} accessibilityLabel={`${p.label} ${formatTimeRange(p.start, p.end)}, ${ALERT_BADGE[p.level].label}`}>
      <View style={styles.periodHead}>
        <View style={styles.flex}>
          <AppText variant="title">{p.label}</AppText>
          <AppText variant="caption" color="textMuted">
            {formatTimeRange(p.start, p.end)}
          </AppText>
        </View>
        <StatusBadge {...ALERT_BADGE[p.level]} />
      </View>
      <View style={styles.periodStats}>
        <Stat icon={(i.weather_icon && WEATHER_ICON[i.weather_icon]) || 'cloud'} value={i.weather_label ?? '—'} />
        <Stat icon="thermometer" value={i.temperature_c != null ? `${i.temperature_c}°` : '—'} />
        <Stat icon="wind" value={i.aqi != null ? `AQI ${i.aqi}` : '—'} />
        <Stat icon="sun" value={i.uv_index != null ? `UV ${i.uv_index}` : '—'} />
        <Stat icon="umbrella" value={i.rain_probability != null ? `${i.rain_probability}%` : '—'} />
      </View>
      {p.note ? (
        <AppText variant="caption" color="caution">
          {p.note}
        </AppText>
      ) : null}
    </Card>
  );
}

function Stat({ icon, value }: { icon: keyof typeof Feather.glyphMap; value: string }) {
  return (
    <View style={styles.stat}>
      <Feather name={icon} size={14} color={colors.secondary} />
      <AppText variant="caption" numberOfLines={1}>
        {value}
      </AppText>
    </View>
  );
}

export default function EnvironmentScreen() {
  const toast = useToast();
  const [date] = useState<string | undefined>(undefined);
  const res = useResource((s) => getEnvironmentForecast(date, s), [date]);

  const header = <AppHeader title="Prakiraan Lingkungan" subtitle="Udara, suhu, UV, cuaca" back mascot="sun" />;

  if (res.status === 'loading') {
    return (
      <ScreenContainer header={header}>
        <Skeleton height={150} radius={radius.lg} />
        <View style={styles.tiles}>
          <Skeleton width="47%" height={96} radius={radius.lg} />
          <Skeleton width="47%" height={96} radius={radius.lg} />
          <Skeleton width="47%" height={96} radius={radius.lg} />
          <Skeleton width="47%" height={96} radius={radius.lg} />
        </View>
        <Skeleton height={110} radius={radius.lg} />
      </ScreenContainer>
    );
  }
  if (res.status === 'error' || !res.data) {
    return (
      <ScreenContainer header={header}>
        <ErrorState error={res.error} title="Prakiraan belum bisa dimuat" message="Kondisi belum diketahui, jangan anggap aman. Coba lagi sebentar." onRetry={() => res.reload()} />
      </ScreenContainer>
    );
  }

  const env = res.data;
  if (env.status !== 'available' || !env.data) {
    return (
      <ScreenContainer header={header} refreshing={res.refreshing} onRefresh={() => res.reload({ silent: true }).catch(() => {})}>
        {env.status === 'not_covered' ? (
          <EmptyState
            mood="sleepy"
            title="Area ini belum tercakup AERIVA"
            message="Belum ada data bukan berarti aman. Perhatikan cuaca dan kondisi udara langsung di lokasi."
          />
        ) : null}
        <SourceNotice status={env.status === 'not_covered' ? 'not_covered' : 'error'} source="AERIVA" message={env.message} onRetry={() => res.reload()} />
        <Button label="Cari fasilitas dalam ruang" variant="secondary" icon="search" onPress={() => router.navigate({ pathname: '/(tabs)/jelajah', params: { type: 'perpustakaan' } })} />
      </ScreenContainer>
    );
  }

  const f = env.data;
  const i = f.indicators;
  return (
    <ScreenContainer
      header={header}
      refreshing={res.refreshing}
      onRefresh={() => res.reload({ silent: true }).catch(() => toast.show({ title: 'Gagal memperbarui', tone: 'error' }))}
      footer={<Button label="Cari fasilitas yang cocok" icon="search" onPress={() => router.navigate({ pathname: '/(tabs)/jelajah', params: { type: f.level === 'HIGH_CAUTION' || f.level === 'CAUTION' ? 'perpustakaan' : 'all' } })} />}
    >
      <FadeInView index={0}>
        <Card tone={LEVEL_TONE[f.level]} style={styles.hero}>
          <View style={styles.heroTop}>
            <StatusBadge {...ALERT_BADGE[f.level]} size="md" />
            <AppText variant="caption" color="textSecondary">
              {f.area_name}
            </AppText>
          </View>
          <AppText variant="h2">{f.headline}</AppText>
          <AppText variant="small" color="textSecondary">
            {ALERT_ADVICE[f.level]}
          </AppText>
          <AppText variant="caption" color="textMuted">
            {formatDateLong(new Date(`${f.date}T00:00:00`))}
          </AppText>
        </Card>
      </FadeInView>

      <FadeInView index={1} style={styles.tiles}>
        <IndicatorTile icon="wind" label="Kualitas udara" value={i.aqi != null ? `AQI ${i.aqi}` : null} caption={i.aqi_label} />
        <IndicatorTile icon="thermometer" label="Suhu" value={i.temperature_c != null ? `${i.temperature_c}°C` : null} />
        <IndicatorTile icon="sun" label="Indeks UV" value={i.uv_index != null ? String(i.uv_index) : null} caption={uvLabel(i.uv_index)} />
        <IndicatorTile
          icon={(i.weather_icon && WEATHER_ICON[i.weather_icon]) || 'cloud'}
          label="Cuaca"
          value={i.weather_label}
          caption={i.rain_probability != null ? `Peluang hujan ${i.rain_probability}%` : null}
        />
      </FadeInView>

      {f.recommendations.length > 0 ? (
        <FadeInView index={2}>
          <SectionHeader title="Waktu yang disarankan" />
          <View style={styles.gap}>
            {f.recommendations.map((r) => (
              <Card key={`${r.start}-${r.end}`} tone={r.level === 'GOOD' ? 'success' : 'muted'} style={styles.rec}>
                <Feather name="clock" size={18} color={colors.success} />
                <View style={styles.flex}>
                  <AppText variant="title">{formatTimeRange(r.start, r.end)}</AppText>
                  <AppText variant="small" color="textSecondary">
                    {r.reason}
                  </AppText>
                </View>
              </Card>
            ))}
          </View>
        </FadeInView>
      ) : null}

      <FadeInView index={3}>
        <SectionHeader title="Per periode" />
        <View style={styles.gap}>
          {f.periods.map((p) => (
            <PeriodRow key={p.key} p={p} />
          ))}
        </View>
      </FadeInView>

      <View style={styles.source}>
        <Feather name="database" size={14} color={colors.textMuted} />
        <AppText variant="caption" color="textMuted" style={styles.flex}>
          Sumber: {env.source} via integrator CourtSlot · Diperbarui {formatRelative(env.updated_at)}
        </AppText>
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, gap: 2 },
  gap: { gap: spacing.sm },
  hero: { gap: spacing.sm },
  heroTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  rec: { flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start' },
  period: { gap: spacing.sm },
  periodHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  periodStats: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  stat: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  source: { flexDirection: 'row', gap: spacing.sm, alignItems: 'center' },
});
