import { ScrollView, StyleSheet, Text, Pressable, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { AppBadge } from '@/components/AppBadge';
import { AppCard } from '@/components/AppCard';
import { AppHeader } from '@/components/AppHeader';
import { EmptyView } from '@/components/EmptyView';
import { ErrorView } from '@/components/ErrorView';
import { LoadingView } from '@/components/LoadingView';
import { useFacility } from '@/features/facilities/facilityQueries';
import { colors } from '@/theme/colors';
import { radius } from '@/theme/radius';
import { spacing } from '@/theme/spacing';
import { fontFamilies, typography } from '@/theme/typography';

export default function FacilityDetailScreen() {
  const { facilityId } = useLocalSearchParams<{ facilityId: string }>();
  const router = useRouter();
  const query = useFacility(facilityId);

  if (query.isLoading) return <View style={styles.page}><LoadingView title="Memuat fasilitas…" /></View>;
  if (query.isError || !query.data) return <View style={styles.page}><AppHeader title="Detail fasilitas" onBack={() => router.back()} /><View style={styles.state}><ErrorView description="Detail fasilitas tidak dapat dimuat." onRetry={() => { void query.refetch(); }} /></View></View>;

  const facility = query.data;
  return (
    <View style={styles.page}>
      <AppHeader title={facility.name} subtitle={facility.type.replaceAll('_', ' ')} onBack={() => router.back()} />
      <ScrollView contentContainerStyle={styles.content}>
        <AppCard style={styles.locationCard}>
          <View style={styles.locationIcon}><Feather name="map-pin" size={20} color={colors.navy} /></View>
          <View style={styles.locationCopy}>
            <Text style={styles.sectionTitle}>{facility.address}</Text>
            {facility.location ? <Text style={styles.body}>Lokasi tersedia</Text> : null}
          </View>
          <AppBadge label={facility.status === 'open' ? 'Buka' : 'Ditutup'} variant={facility.status === 'open' ? 'available' : 'occupied'} />
        </AppCard>

        <Text style={styles.sectionTitle}>Pilih unit</Text>
        {facility.units.length === 0 ? <EmptyView title="Belum ada unit tersedia" description="Fasilitas ini belum memiliki unit yang dapat dipilih." /> : facility.units.map((unit) => (
          <Pressable key={unit.id} accessibilityRole="button" disabled={facility.status !== 'open'} onPress={() => router.push({ pathname: '/facilities/[facilityId]/units/[unitId]', params: { facilityId: facility.id, unitId: unit.id } })}>
            <AppCard style={[styles.unitCard, facility.status !== 'open' && styles.unitDisabled]}>
              <View style={styles.unitIcon}><Feather name="grid" size={20} color={colors.navy} /></View>
              <View style={styles.unitCopy}>
                <Text style={styles.unitTitle}>{unit.name}</Text>
                <Text style={styles.body}>Slot {unit.slot_minutes} menit</Text>
                <Text style={styles.body}>{unit.booking_model === 'CAPACITY_BASED' ? `Berbasis kapasitas · maks. ${unit.capacity} per slot` : 'Satu pemesan per slot'}</Text>
              </View>
              <Feather name="chevron-right" size={20} color={colors.text2} />
            </AppCard>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.cream },
  content: { padding: spacing.screen, paddingTop: spacing.lg, paddingBottom: spacing.xl, gap: spacing.md },
  locationCard: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, borderRadius: radius.card },
  locationIcon: { width: 42, height: 42, borderRadius: radius.control, backgroundColor: colors.tintBlue, alignItems: 'center', justifyContent: 'center' },
  locationCopy: { flex: 1, gap: 2 },
  sectionTitle: { ...typography.titleCard, fontFamily: fontFamilies.bold, color: colors.ink },
  body: { ...typography.labelCaption, color: colors.text2 },
  unitCard: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, padding: spacing.sm, borderRadius: radius.card },
  unitDisabled: { backgroundColor: colors.disabled, opacity: 0.8 },
  unitIcon: { width: 42, height: 42, borderRadius: radius.control, backgroundColor: colors.tintSun, alignItems: 'center', justifyContent: 'center' },
  unitCopy: { flex: 1, gap: 2 },
  unitTitle: { ...typography.bodySmall, fontFamily: fontFamilies.bold, color: colors.ink },
  state: { flex: 1, justifyContent: 'center', paddingHorizontal: spacing.screen },
});
