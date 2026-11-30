import { useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { AppBadge } from '@/components/AppBadge';
import { AppHeader } from '@/components/AppHeader';
import { AppInput } from '@/components/AppInput';
import { EmptyView } from '@/components/EmptyView';
import { ErrorView } from '@/components/ErrorView';
import { LoadingView } from '@/components/LoadingView';
import { FacilityCard } from '@/features/facilities/FacilityCard';
import { useFacilities } from '@/features/facilities/facilityQueries';
import type { Facility } from '@/features/facilities/types';
import { colors } from '@/theme/colors';
import { spacing } from '@/theme/spacing';
import { fontFamilies, typography } from '@/theme/typography';

const filters = [
  { label: 'Semua', type: null },
  { label: 'Lapangan', type: 'sports_field' },
  { label: 'Perpustakaan', type: 'library' },
  { label: 'Taman', type: 'park' },
] as const;

export default function FacilitiesScreen() {
  const router = useRouter();
  const { data, isLoading, isError, refetch, isRefetching } = useFacilities();
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<string | null>(null);

  const items = useMemo(() => (data ?? []).filter((facility) => {
    const matchesType = filter === null || facility.type === filter;
    const needle = search.trim().toLocaleLowerCase();
    const matchesSearch = !needle || `${facility.name} ${facility.type} ${facility.address}`.toLocaleLowerCase().includes(needle);
    return matchesType && matchesSearch;
  }), [data, filter, search]);

  const openFacility = (facility: Facility) => router.push({ pathname: '/facilities/[facilityId]', params: { facilityId: facility.id } });

  return (
    <View style={styles.page}>
      <AppHeader title="Jelajah" subtitle="Fasilitas publik kota" />
      <View style={styles.controls}>
        <AppInput accessibilityLabel="Cari fasilitas" placeholder="Cari fasilitas…" value={search} onChangeText={setSearch} leading={<Feather name="search" size={18} color={colors.text2} />} returnKeyType="search" />
        <View style={styles.filters}>
          {filters.map((item) => {
            const active = item.type === filter;
            return <Pressable key={item.label} accessibilityRole="button" accessibilityState={{ selected: active }} onPress={() => setFilter(item.type)}><AppBadge label={item.label} variant={active ? 'active' : 'outline'} /></Pressable>;
          })}
        </View>
      </View>
      {isLoading ? <View style={styles.state}><LoadingView title="Memuat fasilitas…" skeleton /></View> : isError ? <View style={styles.state}><ErrorView description="Periksa koneksi, lalu coba lagi." onRetry={() => { void refetch(); }} /></View> : items.length === 0 ? (
        <View style={styles.state}>
          <EmptyView title={data?.length ? 'Fasilitas tidak ditemukan' : 'Belum ada fasilitas'} description={data?.length ? 'Coba kata kunci atau kategori lain.' : 'Daftar fasilitas belum tersedia.'} actionLabel={data?.length && (search || filter) ? 'Hapus filter' : undefined} onAction={data?.length && (search || filter) ? () => { setSearch(''); setFilter(null); } : undefined} />
          {isRefetching ? <Text style={styles.refreshText}>Memperbarui…</Text> : null}
        </View>
      ) : (
        <FlatList
          data={items}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => <FacilityCard facility={item} onPress={() => openFacility(item)} />}
          contentContainerStyle={styles.list}
          ItemSeparatorComponent={() => <View style={styles.separator} />}
          ListHeaderComponent={<Text style={styles.resultCount}>{items.length} fasilitas</Text>}
          refreshing={isRefetching}
          onRefresh={() => { void refetch(); }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.cream },
  controls: { paddingHorizontal: spacing.screen, paddingTop: spacing.md, gap: spacing.sm },
  filters: { flexDirection: 'row', gap: spacing.xs, flexWrap: 'wrap' },
  state: { flex: 1, justifyContent: 'center', paddingHorizontal: spacing.screen },
  list: { paddingHorizontal: spacing.screen, paddingTop: spacing.md, paddingBottom: spacing.xl },
  separator: { height: spacing.sm },
  resultCount: { ...typography.labelCaption, fontFamily: fontFamilies.regular, color: colors.text2, marginBottom: spacing.xs },
  refreshText: { ...typography.labelCaption, color: colors.text2, textAlign: 'center' },
});
