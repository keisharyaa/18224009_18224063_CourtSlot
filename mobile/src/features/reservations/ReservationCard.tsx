import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { AppBadge } from '@/components/AppBadge';
import { AppCard } from '@/components/AppCard';
import { colors } from '@/theme/colors';
import { spacing } from '@/theme/spacing';
import { fontFamilies, typography } from '@/theme/typography';
import type { Reservation } from './types';

function dateParts(iso: string) {
  const [year, month, day] = iso.slice(0, 10).split('-').map(Number);
  const date = new Date(year, month - 1, day);
  return {
    day: new Intl.DateTimeFormat('id-ID', { day: 'numeric' }).format(date),
    month: new Intl.DateTimeFormat('id-ID', { month: 'short' }).format(date),
    weekday: new Intl.DateTimeFormat('id-ID', { weekday: 'short' }).format(date),
  };
}

type Props = { reservation: Reservation; onPress: () => void };

export function ReservationCard({ reservation, onPress }: Props) {
  const date = dateParts(reservation.start);
  const cancelled = reservation.status.startsWith('CANCELLED_') || reservation.status === 'EXPIRED_UNPAID';
  const pendingPayment = reservation.status === 'PENDING_PAYMENT';
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`Detail reservasi ${reservation.facility_name}`} onPress={onPress}>
      <AppCard style={styles.card}>
        <View style={[styles.date, cancelled && styles.dateMuted]}><Text style={styles.day}>{date.day}</Text><Text style={styles.month}>{date.month}</Text></View>
        <View style={styles.info}>
          <Text style={styles.name} numberOfLines={1}>{reservation.facility_name}</Text>
          <Text style={styles.meta} numberOfLines={1}>{reservation.unit_id}</Text>
          <Text style={styles.meta}>{date.weekday}, {reservation.start.slice(11, 16)}–{reservation.end.slice(11, 16)}</Text>
          <AppBadge label={pendingPayment ? 'Menunggu pembayaran' : cancelled ? 'Dibatalkan / kedaluwarsa' : reservation.status === 'NO_SHOW' ? 'Tidak hadir' : 'Terkonfirmasi'} variant={pendingPayment ? 'warning' : cancelled ? 'occupied' : 'confirmed'} style={styles.badge} />
        </View>
        <Feather name="chevron-right" size={20} color={colors.text2} />
      </AppCard>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, padding: spacing.sm },
  date: { width: 48, height: 52, borderRadius: 24, backgroundColor: colors.sun, alignItems: 'center', justifyContent: 'center' },
  dateMuted: { backgroundColor: colors.disabled },
  day: { ...typography.titleCard, fontFamily: fontFamilies.bold, lineHeight: 20, color: colors.ink },
  month: { ...typography.labelCaption, color: colors.ink },
  info: { flex: 1, gap: 2 },
  name: { ...typography.bodySmall, fontFamily: fontFamilies.bold, color: colors.ink },
  meta: { ...typography.labelCaption, color: colors.text2 },
  badge: { minHeight: 24, paddingHorizontal: spacing.xs, marginTop: 2 },
});
