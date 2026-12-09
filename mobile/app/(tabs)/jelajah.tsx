// [DARI FIGMA] 03 · Jelajah / daftar fasilitas, 15 · Gagal terhubung, 16 · Memuat — HiFi v2
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { FlatList, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppHeader, AppText, Chip, EmptyState, ErrorState, Input, Mascot, SkeletonList, useToast } from '@/components/common';
import { FACILITY_TYPE_LABEL, getFacilities } from '@/features/fasilitas/api';
import { FacilityCard } from '@/features/fasilitas/components/FacilityCard';
import type { FacilityType } from '@/features/fasilitas/types';
import { useResource } from '@/hooks/useResource';
import { colors, layout, spacing } from '@/theme';

const FILTERS: { key: FacilityType | 'all'; label: string }[] = [
  { key: 'all', label: 'Semua' },
  ...(Object.keys(FACILITY_TYPE_LABEL) as FacilityType[]).map((k) => ({ key: k, label: FACILITY_TYPE_LABEL[k] })),
];

function useDebounced<T>(value: T, ms = 350): T {
  const [v, setV] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setV(value), ms);
    return () => clearTimeout(id);
  }, [value, ms]);
  return v;
}

export default function JelajahScreen() {
  const params = useLocalSearchParams<{ type?: string }>();
  const routeType = FILTERS.find((filter) => filter.key === params.type)?.key ?? 'all';
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const [query, setQuery] = useState('');
  const [selection, setSelection] = useState({ routeType, type: routeType });
  if (selection.routeType !== routeType) setSelection({ routeType, type: routeType });
  const type = selection.routeType === routeType ? selection.type : routeType;
  const setType = (next: FacilityType | 'all') => setSelection({ routeType, type: next });
  const q = useDebounced(query);

  const list = useResource((s) => getFacilities({ q, type }, s), [q, type]);

  const onRefresh = () => list.reload({ silent: true }).catch(() => toast.show({ title: 'Gagal memperbarui', tone: 'error' }));

  const header = (
    <View style={styles.controls}>
      <Input icon="search" placeholder="Cari fasilitas..." value={query} onChangeText={setQuery} returnKeyType="search" autoCorrect={false} accessibilityLabel="Cari fasilitas" />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips} style={styles.bleed}>
        {FILTERS.map((f) => (
          <Chip key={f.key} label={f.label} selected={type === f.key} onPress={() => setType(f.key)} />
        ))}
      </ScrollView>
      {list.status === 'success' && list.data && list.data.length > 0 ? (
        <AppText variant="caption" color="textMuted">
          {list.data.length} fasilitas · Terdekat
        </AppText>
      ) : null}
    </View>
  );

  return (
    <View style={styles.flex}>
      <AppHeader title="Jelajah" subtitle="Fasilitas publik kota" mascot="sun" />
      <FlatList
        data={list.status === 'success' ? (list.data ?? []) : []}
        keyExtractor={(f) => String(f.id)}
        ListHeaderComponent={header}
        renderItem={({ item }) => <FacilityCard facility={item} onPress={() => router.push({ pathname: '/facility/[id]', params: { id: String(item.id) } })} />}
        ItemSeparatorComponent={() => <View style={styles.sep} />}
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + layout.tabBarHeight + spacing.xxl }]}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        refreshControl={<RefreshControl refreshing={list.refreshing} onRefresh={onRefresh} tintColor={colors.secondary} colors={[colors.secondary]} />}
        ListEmptyComponent={
          list.status === 'loading' ? (
            <View style={styles.loading}>
              <Mascot kind="bear" mood="worried" size={56} />
              <AppText variant="smallStrong" align="center">
                Memuat fasilitas...
              </AppText>
              <SkeletonList count={4} />
            </View>
          ) : list.status === 'error' ? (
            <ErrorState error={list.error} onRetry={() => list.reload()} />
          ) : (
            <EmptyState
              title="Fasilitas tidak ditemukan"
              message={q ? `Tidak ada hasil untuk "${q}". Coba kata lain atau ubah filter.` : 'Belum ada fasilitas di kategori ini.'}
              actionLabel={q || type !== 'all' ? 'Hapus filter' : undefined}
              onAction={() => {
                setQuery('');
                setType('all');
              }}
            />
          )
        }
        initialNumToRender={8}
        windowSize={7}
        removeClippedSubviews
      />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: layout.screenPadding, paddingTop: spacing.lg },
  controls: { gap: spacing.md, marginBottom: spacing.md },
  bleed: { marginHorizontal: -layout.screenPadding },
  chips: { gap: spacing.sm, paddingHorizontal: layout.screenPadding },
  sep: { height: spacing.md },
  loading: { gap: spacing.md, alignItems: 'center' },
});
