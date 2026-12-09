import { Feather } from '@expo/vector-icons';
import { StyleSheet, View } from 'react-native';
import { AppText, Card, StatusBadge } from '@/components/common';
import { colors, radius, spacing } from '@/theme';
import { formatEventDate, monthShort } from '@/utils/format';
import type { PublicEvent } from '../types';

const CATEGORY_ICON: Record<string, keyof typeof Feather.glyphMap> = {
  olahraga: 'activity',
  budaya: 'music',
  literasi: 'book-open',
  komunitas: 'users',
  lingkungan: 'feather',
};

const CATEGORY_TINT: Record<string, string> = {
  olahraga: colors.decoBlue,
  budaya: colors.decoYellow,
  literasi: '#E4E0F3',
  komunitas: colors.successBg,
  lingkungan: '#DDEFD9',
};

/** [DESAIN BARU] Kartu acara carousel Beranda: blok tanggal pastel + judul + lokasi + kategori. */
export function EventCarouselCard({ event, onPress }: { event: PublicEvent; onPress: () => void }) {
  const d = event.start_at ? new Date(event.start_at) : null;
  const tint = CATEGORY_TINT[event.category] ?? colors.decoBlue;
  return (
    <Card onPress={onPress} padded={false} style={styles.carousel} accessibilityLabel={`${event.title}, ${event.start_at ? formatEventDate(event.start_at) : 'waktu belum ditentukan'}, ${event.location_name}`}>
      <View style={[styles.carouselTop, { backgroundColor: tint }]}>
        <View style={styles.dateBox}>
          <AppText variant="h2" style={styles.dateNum}>
            {d ? d.getDate() : '—'}
          </AppText>
          <AppText variant="caption" color="textSecondary">
            {d ? monthShort(d) : ''}
          </AppText>
        </View>
        <Feather name={CATEGORY_ICON[event.category] ?? 'calendar'} size={28} color={colors.secondary} />
      </View>
      <View style={styles.carouselBody}>
        <StatusBadge label={event.category_label} tone="outline" />
        <AppText variant="title" numberOfLines={2} style={styles.title}>
          {event.title}
        </AppText>
        <View style={styles.meta}>
          <Feather name="map-pin" size={12} color={colors.textMuted} />
          <AppText variant="caption" color="textMuted" numberOfLines={1} style={styles.flex}>
            {event.location_name}
          </AppText>
        </View>
      </View>
    </Card>
  );
}

/** [DESAIN BARU] Baris daftar acara (layar Daftar Acara Publik). */
export function EventListItem({ event, onPress }: { event: PublicEvent; onPress: () => void }) {
  const d = event.start_at ? new Date(event.start_at) : null;
  const tint = CATEGORY_TINT[event.category] ?? colors.decoBlue;
  return (
    <Card onPress={onPress} style={styles.row} accessibilityLabel={`${event.title}, ${event.start_at ? formatEventDate(event.start_at) : 'waktu belum ditentukan'}, ${event.location_name}`}>
      <View style={[styles.rowDate, { backgroundColor: tint }]}>
        <AppText variant="h2" style={styles.dateNum}>
          {d ? d.getDate() : '—'}
        </AppText>
        <AppText variant="caption" color="textSecondary">
          {d ? monthShort(d) : ''}
        </AppText>
      </View>
      <View style={styles.flex}>
        <AppText variant="title" numberOfLines={2}>
          {event.title}
        </AppText>
        <AppText variant="caption" color="textMuted" numberOfLines={1}>
          {event.start_at ? formatEventDate(event.start_at) : 'Waktu belum ditentukan'} · {event.location_name}
        </AppText>
        <View style={styles.badges}>
          <StatusBadge label={event.category_label} tone="outline" />
          {event.is_free ? <StatusBadge label="Gratis" tone="success" /> : null}
          {event.facility_id ? <StatusBadge label="Fasilitas CourtSlot" tone="warning" icon="map-pin" /> : null}
        </View>
      </View>
      <Feather name="chevron-right" size={20} color={colors.text} />
    </Card>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  carousel: { width: 220, overflow: 'hidden' },
  carouselTop: { height: 84, padding: spacing.md, flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' },
  dateBox: { backgroundColor: colors.surface, borderRadius: radius.sm, paddingHorizontal: spacing.sm + 2, paddingVertical: spacing.xs, alignItems: 'center' },
  dateNum: { lineHeight: 24 },
  carouselBody: { padding: spacing.md, gap: spacing.xs },
  title: { minHeight: 40 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md },
  rowDate: { width: 56, height: 60, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  badges: { flexDirection: 'row', gap: spacing.xs, marginTop: spacing.xs, flexWrap: 'wrap' },
});
