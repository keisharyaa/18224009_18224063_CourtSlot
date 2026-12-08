import { StyleSheet, View } from 'react-native';
import { colors, radius, spacing } from '@/theme';
import { haptics } from '@/utils/haptics';
import { AppText } from './AppText';
import { PressableScale } from './PressableScale';

/** Figma 07 · "Mendatang | Riwayat": track pasir, segmen aktif navy. */
export function SegmentedControl<T extends string>({ options, value, onChange }: { options: Array<{ key: T; label: string }>; value: T; onChange: (v: T) => void }) {
  return (
    <View style={styles.track} accessibilityRole="tablist">
      {options.map((o) => {
        const active = o.key === value;
        return (
          <PressableScale
            key={o.key}
            scaleTo={0.98}
            onPress={() => {
              if (!active) haptics.tap();
              onChange(o.key);
            }}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            style={[styles.seg, active && styles.active]}
          >
            <AppText variant="label" style={{ color: active ? colors.onSecondary : colors.textSecondary }}>
              {o.label}
            </AppText>
          </PressableScale>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: { flexDirection: 'row', backgroundColor: colors.surfaceMuted, borderRadius: radius.md, padding: spacing.xs },
  seg: { flex: 1, alignItems: 'center', paddingVertical: spacing.sm, borderRadius: radius.sm },
  active: { backgroundColor: colors.secondary },
});
