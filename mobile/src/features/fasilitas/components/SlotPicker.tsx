import { Feather } from '@expo/vector-icons';
import { StyleSheet, View } from 'react-native';
import { AppText, PressableScale, ProgressBar } from '@/components/common';
import { colors, radius, spacing } from '@/theme';
import { formatTime, formatTimeRange } from '@/utils/format';
import { haptics } from '@/utils/haptics';
import type { Slot } from '../types';

const STATUS_LABEL: Record<Slot['status'], string> = {
  available: 'Tersedia',
  limited: 'Terbatas',
  booked: 'Terisi',
  closed: 'Ditutup',
  unavailable: 'Belum dibuka',
};

/**
 * Mode "slot" — Figma 04: grid 3 kolom. Tersedia = putih border gelap, Terisi = pasir,
 * Ditutup = border putus-putus, Dipilih = butter + border gelap + ikon senyum.
 */
export function SlotGrid({ slots, selected, onToggle }: { slots: Slot[]; selected: string[]; onToggle: (slot: Slot) => void }) {
  return (
    <View style={styles.grid}>
      {slots.map((slot) => {
        const isSel = selected.includes(slot.id);
        const blocked = slot.status === 'booked' || slot.status === 'closed' || slot.status === 'unavailable' || slot.bookable === false;
        return (
          <PressableScale
            key={slot.id}
            disabled={blocked}
            onPress={() => {
              haptics.tap();
              onToggle(slot);
            }}
            accessibilityRole="button"
            accessibilityState={{ selected: isSel, disabled: blocked }}
            accessibilityLabel={`${formatTimeRange(slot.start, slot.end)}, ${isSel ? 'dipilih' : STATUS_LABEL[slot.status]}`}
            style={[
              styles.cell,
              slot.status === 'booked' && styles.booked,
              (slot.status === 'closed' || slot.status === 'unavailable') && styles.closed,
              isSel && styles.selected,
            ]}
          >
            <AppText variant="smallStrong" style={{ color: blocked ? colors.textMuted : colors.text }}>
              {formatTimeRange(slot.start, slot.end)}
            </AppText>
            <View style={styles.statusRow}>
              <AppText variant="caption" color={isSel ? 'text' : 'textMuted'}>
                {isSel ? 'Dipilih' : STATUS_LABEL[slot.status]}
              </AppText>
              {isSel ? <Feather name="smile" size={14} color={colors.text} /> : null}
            </View>
          </PressableScale>
        );
      })}
    </View>
  );
}

/**
 * Mode "kapasitas" — Figma 05 · Detail & sesi: baris sesi dengan bar sisa kursi dan "Sisa 12/40".
 * Satu sesi dipilih.
 */
export function SessionList({ slots, selected, onSelect }: { slots: Slot[]; selected: string | null; onSelect: (slot: Slot) => void }) {
  return (
    <View style={styles.sessions}>
      {slots.map((slot) => {
        const isSel = selected === slot.id;
        const cap = slot.capacity ?? 0;
        const rem = slot.remaining ?? 0;
        const blocked = slot.status === 'booked' || slot.status === 'closed' || slot.status === 'unavailable' || slot.bookable === false || rem <= 0;
        const ratio = cap > 0 ? (cap - rem) / cap : 1;
        const barColor = rem <= Math.max(1, cap * 0.15) ? colors.danger : ratio > 0.6 ? colors.warning : colors.secondary;
        const right = slot.status === 'closed' ? 'Ditutup' : slot.status === 'unavailable' ? 'Belum dibuka' : rem <= 0 ? 'Penuh' : `Sisa ${rem}/${cap}`;
        return (
          <PressableScale
            key={slot.id}
            disabled={blocked}
            onPress={() => {
              haptics.tap();
              onSelect(slot);
            }}
            accessibilityRole="radio"
            accessibilityState={{ selected: isSel, disabled: blocked }}
            accessibilityLabel={`${formatTimeRange(slot.start, slot.end)}, ${right}`}
            style={[styles.session, blocked && styles.sessionBlocked, isSel && styles.selected]}
          >
            <View style={styles.sessionTop}>
              <AppText variant="smallStrong" style={{ color: blocked ? colors.textMuted : colors.text }}>
                {formatTime(slot.start)}–{formatTime(slot.end)}
              </AppText>
              <AppText variant="captionStrong" style={{ color: rem <= 0 || slot.status === 'closed' ? colors.dangerText : colors.text }}>
                {right}
              </AppText>
            </View>
            <ProgressBar value={blocked ? 1 : ratio} color={blocked ? colors.border : barColor} height={5} />
          </PressableScale>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  cell: {
    width: '31.5%',
    paddingVertical: spacing.sm + 2,
    paddingHorizontal: spacing.sm + 2,
    borderRadius: radius.sm + 2,
    borderWidth: 1.5,
    borderColor: colors.text,
    backgroundColor: colors.surface,
    gap: 2,
  },
  booked: { backgroundColor: colors.surfaceMuted, borderColor: colors.surfaceMuted },
  closed: { backgroundColor: colors.background, borderColor: colors.border, borderStyle: 'dashed' },
  selected: { backgroundColor: colors.primary, borderColor: colors.text, borderWidth: 2 },
  statusRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  sessions: { gap: spacing.sm },
  session: {
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.borderSoft,
    backgroundColor: colors.surface,
    gap: spacing.sm,
  },
  sessionBlocked: { backgroundColor: colors.surfaceMuted, borderColor: colors.surfaceMuted },
  sessionTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
});
