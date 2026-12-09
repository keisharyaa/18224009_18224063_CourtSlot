import { Feather } from '@expo/vector-icons';
import { StyleSheet, View } from 'react-native';
import { AppText, Card, RESERVATION_BADGE, StatusBadge } from '@/components/common';
import { colors, spacing } from '@/theme';
import { formatTimeRange, monthShort, parseISODate } from '@/utils/format';
import type { Reservation } from '../types';

/** Figma 07 · Reservasi saya: bulatan tanggal kiri, nama unit, "Fasilitas · jam", badge status, chevron. */
export function ReservationCard({ reservation, onPress, highlight }: { reservation: Reservation; onPress: () => void; highlight?: boolean }) {
  const d = parseISODate(reservation.date);
  const badge = RESERVATION_BADGE[reservation.status];
  const active = reservation.status === 'CONFIRMED' || reservation.status === 'PENDING_PAYMENT';
  return (
    <Card
      onPress={onPress}
      selected={highlight}
      accessibilityLabel={`${reservation.unit_name}, ${reservation.facility_name}, ${d.getDate()} ${monthShort(d)}, ${formatTimeRange(reservation.start_time, reservation.end_time)}, ${badge.label}`}
      style={styles.card}
    >
      <View style={[styles.date, active ? styles.dateActive : styles.dateIdle]}>
        <AppText variant="h2" style={styles.dateNum}>
          {d.getDate()}
        </AppText>
        <AppText variant="caption" color="textSecondary">
          {monthShort(d)}
        </AppText>
      </View>
      <View style={styles.body}>
        <AppText variant="title" numberOfLines={1}>
          {reservation.unit_name}
        </AppText>
        <AppText variant="caption" color="textMuted" numberOfLines={1}>
          {reservation.facility_name} · {formatTimeRange(reservation.start_time, reservation.end_time)}
        </AppText>
        <StatusBadge {...badge} />
      </View>
      <Feather name="chevron-right" size={22} color={colors.text} />
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md },
  date: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center' },
  dateActive: { backgroundColor: colors.decoYellow },
  dateIdle: { backgroundColor: colors.surfaceMuted },
  dateNum: { lineHeight: 24 },
  body: { flex: 1, gap: 3 },
});
