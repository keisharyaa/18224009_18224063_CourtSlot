import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { AppBadge } from '@/components/AppBadge';
import { AppCard } from '@/components/AppCard';
import { colors } from '@/theme/colors';
import { radius } from '@/theme/radius';
import { spacing } from '@/theme/spacing';
import { fontFamilies, typography } from '@/theme/typography';
import type { Facility } from './types';

function typeLabel(type: string) {
  const labels: Record<string, string> = { sports_field: 'Lapangan', library: 'Perpustakaan', park: 'Taman' };
  return labels[type] ?? type.replaceAll('_', ' ');
}

type Props = { facility: Facility; onPress: () => void };

export function FacilityCard({ facility, onPress }: Props) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`Detail ${facility.name}`} onPress={onPress}>
      <AppCard style={styles.card}>
        <View style={[styles.characterTile, { backgroundColor: facility.status === 'open' ? colors.tintBlue : colors.disabled }]}><Feather name={facility.type === 'sports_field' ? 'target' : facility.type === 'library' ? 'book-open' : facility.type === 'park' ? 'sun' : 'map-pin'} size={22} color={colors.navy} /></View>
        <View style={styles.info}>
          <Text style={styles.name} numberOfLines={1}>{facility.name}</Text>
          <Text style={styles.meta} numberOfLines={2}>{typeLabel(facility.type)} · {facility.address}</Text>
          <View style={styles.badges}>
            <AppBadge label="Slot" variant="outline" />
            <AppBadge label={facility.status === 'open' ? 'Buka' : 'Ditutup'} variant={facility.status === 'open' ? 'available' : 'occupied'} />
          </View>
        </View>
        <Feather name="chevron-right" size={20} color={colors.text2} />
      </AppCard>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, padding: spacing.sm, borderRadius: radius.card },
  characterTile: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center', borderRadius: radius.control },
  info: { flex: 1, gap: 3 },
  name: { ...typography.titleCard, fontFamily: fontFamilies.bold, color: colors.ink },
  meta: { ...typography.labelCaption, color: colors.text2 },
  badges: { flexDirection: 'row', gap: spacing.xs, marginTop: spacing.xxs },
});
