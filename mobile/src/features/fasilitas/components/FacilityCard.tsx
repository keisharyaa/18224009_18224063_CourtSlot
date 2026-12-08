import { StyleSheet, View } from 'react-native';
import { AppText, Card, FacilityAvatar, StatusBadge, facilityBadge } from '@/components/common';
import { spacing } from '@/theme';
import { FACILITY_TYPE_LABEL } from '../api';
import type { Facility } from '../types';

/** Figma 03 · Jelajah: thumbnail pastel, nama tebal, "Taman · 1,2 km", badge mode + ketersediaan. */
export function FacilityCard({ facility, onPress }: { facility: Facility; onPress: () => void }) {
  const badge = facilityBadge(facility.is_open, facility.availability_hint);
  const distance = facility.distance_km != null ? ` · ${facility.distance_km.toFixed(1).replace('.', ',')} km` : '';
  return (
    <Card onPress={onPress} accessibilityLabel={`${facility.name}, ${FACILITY_TYPE_LABEL[facility.type]}, ${badge.label}`} style={styles.card}>
      <FacilityAvatar type={facility.type} size={60} />
      <View style={styles.body}>
        <AppText variant="title" numberOfLines={1}>
          {facility.name}
        </AppText>
        <AppText variant="caption" color="textMuted" numberOfLines={1}>
          {FACILITY_TYPE_LABEL[facility.type]}
          {distance}
        </AppText>
        <View style={styles.badges}>
          {facility.booking_mode ? <StatusBadge label={facility.booking_mode === 'slot' ? 'Slot' : 'Kapasitas'} tone="outline" /> : null}
          <StatusBadge {...badge} />
        </View>
      </View>
    </Card>
  );
}

/** Varian ringkas untuk carousel Beranda. */
export function FacilityMiniCard({ facility, onPress }: { facility: Facility; onPress: () => void }) {
  const badge = facilityBadge(facility.is_open, facility.availability_hint);
  return (
    <Card onPress={onPress} accessibilityLabel={`${facility.name}, ${badge.label}`} style={styles.mini}>
      <FacilityAvatar type={facility.type} size={52} />
      <AppText variant="title" numberOfLines={2} style={styles.miniTitle}>
        {facility.name}
      </AppText>
      <AppText variant="caption" color="textMuted" numberOfLines={1}>
        {FACILITY_TYPE_LABEL[facility.type]}
        {facility.open_hours ? ` · ${facility.open_hours}` : ''}
      </AppText>
      <StatusBadge label={facility.is_open ? 'Buka' : 'Tutup'} tone={facility.is_open ? 'success' : 'danger'} />
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md },
  body: { flex: 1, gap: 3 },
  badges: { flexDirection: 'row', gap: spacing.xs, marginTop: spacing.xs, flexWrap: 'wrap' },
  mini: { width: 168, gap: spacing.xs, padding: spacing.md },
  miniTitle: { minHeight: 40, marginTop: spacing.xs },
});
