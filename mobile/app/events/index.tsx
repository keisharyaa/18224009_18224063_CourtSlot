// [DESAIN BARU] Daftar Acara Publik (LocalLoop): pull-to-refresh, paginasi infinite scroll,
// filter ringan kategori + rentang tanggal. Hanya informasi.
import { router } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppHeader, AppText, Chip, EmptyState, ErrorState, SkeletonList, SourceNotice, useToast } from '@/components/common';
import { getEvents } from '@/features/acara/api';
import { EventListItem } from '@/features/acara/components/EventCard';
import type { DateFilter, EventCategory, PublicEvent } from '@/features/acara/types';
import type { SourceStatus } from '@/services/types';
import { colors, layout, spacing } from '@/theme';
import { formatRelative } from '@/utils/format';

const DATE_FILTERS: { key: DateFilter; label: string }[] = [
  { key: 'all', label: 'Semua tanggal' },
  { key: 'today', label: 'Hari ini' },
  { key: 'week', label: '7 hari' },
  { key: 'weekend', label: 'Akhir pekan' },
];

type LoadState = 'loading' | 'ready' | 'error';

export default function EventsScreen() {
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const [items, setItems] = useState<PublicEvent[]>([]);
  const [categories, setCategories] = useState<EventCategory[]>([]);
  const [category, setCategory] = useState<string | null>(null);
  const [dateFilter, setDateFilter] = useState<DateFilter>('all');
  const [nextPage, setNextPage] = useState<number | null>(null);
  const [state, setState] = useState<LoadState>('loading');
  const [sourceStatus, setSourceStatus] = useState<SourceStatus>('available');
  const [sourceMessage, setSourceMessage] = useState<string | null>(null);
  const [sourceLabel, setSourceLabel] = useState('LocalLoop');
  const [error, setError] = useState<unknown>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const reqId = useRef(0);
  const requestController = useRef<AbortController | null>(null);

  const load = useCallback(
    async (mode: 'initial' | 'refresh' | 'more', page = 1) => {
      const id = ++reqId.current;
      requestController.current?.abort();
      const controller = new AbortController();
      requestController.current = controller;
      if (mode === 'initial') setState('loading');
      if (mode === 'refresh') setRefreshing(true);
      if (mode === 'more') setLoadingMore(true);
      try {
        const res = await getEvents({ page, page_size: 6, category, date: dateFilter }, controller.signal);
        if (id !== reqId.current) return; // abaikan respons usang setelah filter berubah
        setSourceStatus(res.status);
        setSourceLabel(res.source);
        setSourceMessage(res.stale
          ? `Data tersimpan${res.updated_at ? ` · diperbarui ${formatRelative(res.updated_at)}` : ''}${res.message ? ` · ${res.message}` : ''}`
          : res.message ?? null);
        if (res.status === 'available' && res.data) {
          const data = res.data;
          setItems((prev) => (mode === 'more' ? [...prev, ...data.items.filter((n) => !prev.some((p) => p.id === n.id))] : data.items));
          setNextPage(data.next_page);
          if (data.categories?.length) setCategories(data.categories);
        } else if (mode !== 'more') {
          setItems([]);
          setNextPage(null);
        }
        setState('ready');
        setError(null);
      } catch (e) {
        if (id !== reqId.current) return;
        if (mode === 'initial') {
          setError(e);
          setState('error');
        } else {
          toast.show({ title: mode === 'more' ? 'Gagal memuat lagi' : 'Gagal memperbarui', tone: 'error' });
        }
      } finally {
        if (id === reqId.current) {
          setRefreshing(false);
          setLoadingMore(false);
        }
      }
    },
    [category, dateFilter, toast],
  );

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (active) void load('initial');
    });
    return () => {
      active = false;
      reqId.current += 1;
      requestController.current?.abort();
    };
  }, [load]);

  const onEndReached = () => {
    if (nextPage && !loadingMore && state === 'ready') load('more', nextPage);
  };

  const filtered = category !== null || dateFilter !== 'all';

  return (
    <View style={styles.flex}>
      <AppHeader title="Acara Publik" subtitle={`Agenda kota dari ${sourceLabel}`} back mascot="sun" />
      <FlatList
        data={state === 'ready' ? items : []}
        keyExtractor={(e) => e.id}
        renderItem={({ item }) => <EventListItem event={item} onPress={() => router.push({ pathname: '/events/[id]', params: { id: item.id } })} />}
        ItemSeparatorComponent={() => <View style={styles.sep} />}
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xxl }]}
        onEndReached={onEndReached}
        onEndReachedThreshold={0.4}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load('refresh')} tintColor={colors.secondary} colors={[colors.secondary]} />}
        ListHeaderComponent={
          <View style={styles.filters}>
            {items.length > 0 && sourceMessage ? (
              <AppText variant="caption" color="textMuted">
                {sourceMessage}
              </AppText>
            ) : null}
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips} style={styles.bleed}>
              <Chip label="Semua" selected={category === null} onPress={() => setCategory(null)} />
              {categories.map((c) => (
                <Chip key={c.key} label={c.label} selected={category === c.key} onPress={() => setCategory(c.key)} />
              ))}
            </ScrollView>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips} style={styles.bleed}>
              {DATE_FILTERS.map((d) => (
                <Chip key={d.key} label={d.label} icon={d.key === 'all' ? 'calendar' : undefined} selected={dateFilter === d.key} onPress={() => setDateFilter(d.key)} />
              ))}
            </ScrollView>
            <AppText variant="caption" color="textMuted">
              Pendaftaran acara dilakukan di LocalLoop. CourtSlot hanya menampilkan informasi.
            </AppText>
          </View>
        }
        ListFooterComponent={loadingMore ? <ActivityIndicator color={colors.secondary} style={styles.more} /> : undefined}
        ListEmptyComponent={
          state === 'loading' ? (
            <SkeletonList count={4} />
          ) : state === 'error' ? (
            <ErrorState error={error} onRetry={() => load('initial')} />
          ) : sourceStatus !== 'available' ? (
            <SourceNotice status={sourceStatus} source="LocalLoop" message={sourceMessage} onRetry={() => load('initial')} />
          ) : (
            <EmptyState
              title={filtered ? 'Tidak ada acara cocok' : 'Belum ada acara'}
              message={filtered ? 'Coba kategori atau tanggal lain.' : 'Agenda kota terbaru akan muncul di sini.'}
              actionLabel={filtered ? 'Reset filter' : undefined}
              onAction={() => {
                setCategory(null);
                setDateFilter('all');
              }}
            />
          )
        }
        initialNumToRender={6}
        windowSize={7}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: layout.screenPadding, paddingTop: spacing.lg },
  filters: { gap: spacing.sm, marginBottom: spacing.md },
  bleed: { marginHorizontal: -layout.screenPadding },
  chips: { gap: spacing.sm, paddingHorizontal: layout.screenPadding },
  sep: { height: spacing.md },
  more: { marginVertical: spacing.lg },
});
