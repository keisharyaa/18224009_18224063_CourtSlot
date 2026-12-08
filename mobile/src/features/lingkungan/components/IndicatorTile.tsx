import { Feather } from '@expo/vector-icons';
import { StyleSheet, View } from 'react-native';
import { AppText } from '@/components/common';
import { colors, radius, spacing } from '@/theme';

/** [DESAIN BARU] Petak indikator (udara/suhu/UV/cuaca). Nilai kosong ditampilkan "—", bukan 0. */
export function IndicatorTile({ icon, label, value, caption }: { icon: keyof typeof Feather.glyphMap; label: string; value?: string | null; caption?: string | null }) {
  return (
    <View style={styles.tile} accessibilityLabel={`${label}: ${value ?? 'tidak tersedia'}${caption ? `, ${caption}` : ''}`}>
      <View style={styles.icon}>
        <Feather name={icon} size={16} color={colors.secondary} />
      </View>
      <AppText variant="caption" color="textMuted">
        {label}
      </AppText>
      <AppText variant="h3">{value ?? '—'}</AppText>
      {caption ? (
        <AppText variant="caption" color="textSecondary" numberOfLines={1}>
          {caption}
        </AppText>
      ) : null}
    </View>
  );
}

export function uvLabel(uv?: number | null): string | null {
  if (uv == null) return null;
  if (uv < 3) return 'Rendah';
  if (uv < 6) return 'Sedang';
  if (uv < 8) return 'Tinggi';
  if (uv < 11) return 'Sangat tinggi';
  return 'Ekstrem';
}

const styles = StyleSheet.create({
  tile: {
    flexBasis: '47%',
    flexGrow: 1,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    padding: spacing.md,
    gap: 2,
  },
  icon: { width: 28, height: 28, borderRadius: 14, backgroundColor: colors.decoBlue, alignItems: 'center', justifyContent: 'center', marginBottom: spacing.xs },
});
