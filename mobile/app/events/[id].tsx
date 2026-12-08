// [DESAIN BARU] Detail Acara (informasi saja). Tidak ada alur registrasi: tombol membuka halaman LocalLoop.
import { Feather } from '@expo/vector-icons';
import * as Linking from 'expo-linking';
import { router, useLocalSearchParams } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { AppHeader, AppText, Button, Card, ErrorState, ScreenContainer, Skeleton, SourceNotice, StatusBadge, useToast } from '@/components/common';
import { getEvent } from '@/features/acara/api';
import { useResource } from '@/hooks/useResource';
import { colors, radius, spacing } from '@/theme';
import { formatEventDate, formatRelative } from '@/utils/format';

export default function EventDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const toast = useToast();
  const res = useResource((s) => getEvent(id, s), [id]);
  const header = <AppHeader title="Detail Acara" subtitle="Info dari LocalLoop" back mascot="sun" />;

  if (res.status === 'loading') {
    return (
      <ScreenContainer header={header}>
        <Skeleton height={28} width="80%" />
        <Skeleton height={130} radius={radius.lg} />
        <Skeleton height={160} radius={radius.lg} />
      </ScreenContainer>
    );
  }
  if (res.status === 'error' || !res.data) {
    return (
      <ScreenContainer header={header}>
        <ErrorState error={res.error} onRetry={() => res.reload()} />
      </ScreenContainer>
    );
  }
  if (res.data.status !== 'available' || !res.data.data) {
    return (
      <ScreenContainer header={header}>
        <SourceNotice status={res.data.status === 'not_covered' ? 'not_covered' : 'error'} source="LocalLoop" message={res.data.message} onRetry={() => res.reload()} />
      </ScreenContainer>
    );
  }

  const e = res.data.data;
  const openExternal = async () => {
    if (!e.external_url) return;
    try {
      await Linking.openURL(e.external_url);
    } catch {
      toast.show({ title: 'Tidak bisa membuka LocalLoop', tone: 'error' });
    }
  };

  return (
    <ScreenContainer
      header={header}
      footer={
        <View style={styles.footer}>
          {e.facility_id ? (
            <Button label="Lihat fasilitas" variant="secondary" icon="map-pin" style={styles.flex} onPress={() => router.push({ pathname: '/facility/[id]', params: { id: String(e.facility_id) } })} />
          ) : null}
          {e.external_url ? <Button label="Buka di LocalLoop" icon="external-link" style={styles.flex} onPress={openExternal} /> : null}
        </View>
      }
    >
      <View style={styles.badges}>
        <StatusBadge label={e.category_label} tone="outline" />
        {e.is_free != null ? <StatusBadge label={e.is_free ? 'Gratis' : 'Berbayar'} tone={e.is_free ? 'success' : 'warning'} /> : null}
      </View>
      <AppText variant="h1" accessibilityRole="header">
        {e.title}
      </AppText>

      <Card style={styles.info}>
        <InfoRow icon="calendar" label="Waktu" value={`${e.start_at ? formatEventDate(e.start_at) : 'Belum ditentukan'}${e.end_at ? ` – ${new Date(e.end_at).getHours().toString().padStart(2, '0')}.${new Date(e.end_at).getMinutes().toString().padStart(2, '0')}` : ''}`} />
        <InfoRow icon="map-pin" label="Lokasi" value={[e.location_name, e.address].filter(Boolean).join(' · ')} />
        {e.organizer ? <InfoRow icon="users" label="Penyelenggara" value={e.organizer} /> : null}
      </Card>

      <Card style={styles.info}>
        <AppText variant="title">Tentang acara</AppText>
        <AppText variant="body" color="textSecondary">
          {e.description ?? e.summary}
        </AppText>
      </Card>

      <Card tone="muted" style={styles.notice}>
        <Feather name="info" size={18} color={colors.textSecondary} />
        <AppText variant="caption" color="textSecondary" style={styles.flex}>
          Pendaftaran dan perubahan jadwal resmi ada di LocalLoop. CourtSlot tidak memproses pendaftaran acara.
          {e.facility_id ? ' Lokasi ini adalah fasilitas publik yang juga bisa dipesan di CourtSlot.' : ''}
        </AppText>
      </Card>
      <AppText variant="caption" color="textMuted" align="center">
        Diperbarui {formatRelative(res.data.updated_at)}
      </AppText>
    </ScreenContainer>
  );
}

function InfoRow({ icon, label, value }: { icon: keyof typeof Feather.glyphMap; label: string; value: string }) {
  return (
    <View style={styles.row}>
      <View style={styles.icon}>
        <Feather name={icon} size={16} color={colors.secondary} />
      </View>
      <View style={styles.flex}>
        <AppText variant="caption" color="textMuted">
          {label}
        </AppText>
        <AppText variant="bodyStrong">{value}</AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  badges: { flexDirection: 'row', gap: spacing.xs },
  info: { gap: spacing.md },
  row: { flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start' },
  icon: { width: 32, height: 32, borderRadius: 16, backgroundColor: colors.decoBlue, alignItems: 'center', justifyContent: 'center' },
  notice: { flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start' },
  footer: { flexDirection: 'row', gap: spacing.sm },
});
