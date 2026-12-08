import { Feather } from '@expo/vector-icons';
import { StyleSheet } from 'react-native';
import { colors, layout, radius, spacing } from '@/theme';
import { haptics } from '@/utils/haptics';
import { AppText } from './AppText';
import { PressableScale } from './PressableScale';

export interface ChipProps {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  icon?: keyof typeof Feather.glyphMap;
  disabled?: boolean;
}

/** Figma "Semua / Lapangan / Perpustakaan": pill putih border abu; aktif = navy teks putih. */
export function Chip({ label, selected = false, onPress, icon, disabled }: ChipProps) {
  const fg = selected ? colors.onSecondary : colors.text;
  return (
    <PressableScale
      onPress={() => {
        haptics.tap();
        onPress?.();
      }}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ selected, disabled }}
      accessibilityLabel={label}
      style={[styles.chip, selected ? styles.selected : styles.idle, disabled && styles.disabled]}
    >
      {icon ? <Feather name={icon} size={14} color={fg} /> : null}
      <AppText variant="captionStrong" style={{ color: fg }} numberOfLines={1}>
        {label}
      </AppText>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  chip: {
    height: layout.chipHeight,
    paddingHorizontal: spacing.md + 2,
    borderRadius: radius.pill,
    borderWidth: 1.5,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  idle: { backgroundColor: colors.surface, borderColor: colors.border },
  selected: { backgroundColor: colors.secondary, borderColor: colors.secondary },
  disabled: { opacity: 0.5 },
});
