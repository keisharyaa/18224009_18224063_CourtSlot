import { useMemo } from 'react';
import { FlatList, StyleSheet } from 'react-native';
import { AppText, PressableScale } from '@/components/common';
import { colors, radius, spacing } from '@/theme';
import { addDays, dayShort, monthShort, toISODate } from '@/utils/format';
import { haptics } from '@/utils/haptics';

/** Figma 04 · "Pilih tanggal": kartu putih Hari/Tanggal; aktif = navy teks putih. Default 14 hari (aturan H-14). */
export function DateStrip({ value, onChange, days = 14 }: { value: string; onChange: (iso: string) => void; days?: number }) {
  const dates = useMemo(() => {
    const today = new Date();
    return Array.from({ length: days }, (_, i) => addDays(today, i));
  }, [days]);

  return (
    <FlatList
      horizontal
      data={dates}
      keyExtractor={(d) => toISODate(d)}
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.list}
      initialNumToRender={7}
      renderItem={({ item, index }) => {
        const iso = toISODate(item);
        const active = iso === value;
        const label = index === 0 ? 'Hari ini' : dayShort(item);
        return (
          <PressableScale
            onPress={() => {
              haptics.tap();
              onChange(iso);
            }}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            accessibilityLabel={`${label} ${item.getDate()} ${monthShort(item)}`}
            style={[styles.item, active ? styles.active : styles.idle]}
          >
            <AppText variant="caption" style={{ color: active ? colors.onSecondary : colors.textSecondary }} numberOfLines={1}>
              {label}
            </AppText>
            <AppText variant="dateNumber" style={{ color: active ? colors.onSecondary : colors.text }}>
              {item.getDate()}
            </AppText>
          </PressableScale>
        );
      }}
    />
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.sm, paddingRight: spacing.lg },
  item: { width: 58, paddingVertical: spacing.sm, borderRadius: radius.sm + 2, alignItems: 'center', borderWidth: 1.5, gap: 2 },
  idle: { backgroundColor: colors.surface, borderColor: colors.borderSoft },
  active: { backgroundColor: colors.secondary, borderColor: colors.secondary },
});
