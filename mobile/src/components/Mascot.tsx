import { StyleSheet, View } from 'react-native';
import { colors } from '@/theme/colors';
import type { SlottyMood } from '@/components/SlottyMark';

export type MascotKind = 'slotty' | 'sunny' | 'rainy' | 'courty' | 'bookie' | 'parky';

type Props = {
  kind: MascotKind;
  size?: number;
  mood?: SlottyMood;
};

const mascotColors: Record<MascotKind, string> = {
  slotty: colors.brand,
  sunny: colors.sun,
  rainy: colors.sky,
  courty: colors.success,
  bookie: '#D8B5E5',
  parky: '#9BC78C',
};

/** Shape-based mascot that scales with its parent and needs no image asset. */
export function Mascot({ kind, size = 64, mood = 'happy' }: Props) {
  const color = mascotColors[kind];
  const eyeWidth = Math.max(2, size * 0.075);
  const faceStyle = mood === 'anxious' ? styles.anxious : mood === 'thinking' ? styles.thinking : mood === 'sleepy' ? styles.sleepy : styles.happy;

  return (
    <View
      accessible
      accessibilityLabel={`${kind} ${mood}`}
      style={[styles.frame, { width: size, height: size * 1.04 }]}
    >
      <View style={[styles.shadow, { width: size * 0.6, height: size * 0.055, borderRadius: size }]} />
      <View style={[styles.body, { backgroundColor: color, borderBottomLeftRadius: size * 0.25, borderBottomRightRadius: size * 0.25 }]}>
        {kind === 'courty' && <View style={[styles.courtLine, { backgroundColor: colors.navy }]} />}
        {kind === 'bookie' && <View style={[styles.bookLine, { backgroundColor: colors.surface }]} />}
        {kind === 'parky' && <View style={[styles.leaf, { backgroundColor: colors.success }]} />}
        {kind === 'rainy' && <View style={[styles.raindrop, { borderBottomColor: colors.brand }]} />}
        <View style={styles.eyes}>
          <View style={[styles.eye, { width: eyeWidth, height: eyeWidth * 1.5 }, faceStyle]} />
          <View style={[styles.eye, { width: eyeWidth, height: eyeWidth * 1.5 }, faceStyle]} />
        </View>
        <View style={[styles.mouth, mood === 'thinking' ? styles.thinkingMouth : null, mood === 'anxious' ? styles.anxiousMouth : null, { borderColor: colors.ink }]} />
      </View>
      <View style={[styles.bump, styles.bumpLeft, { backgroundColor: color, width: size * 0.34, height: size * 0.34, borderRadius: size }]} />
      <View style={[styles.bump, styles.bumpCenter, { backgroundColor: color, width: size * 0.34, height: size * 0.34, borderRadius: size }]} />
      <View style={[styles.bump, styles.bumpRight, { backgroundColor: color, width: size * 0.34, height: size * 0.34, borderRadius: size }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { position: 'relative', alignItems: 'center', justifyContent: 'flex-end' },
  shadow: { position: 'absolute', bottom: 0, backgroundColor: 'rgba(21, 16, 26, 0.08)' },
  body: { position: 'absolute', bottom: '3%', width: '100%', height: '78%', overflow: 'hidden' },
  bump: { position: 'absolute', top: 0 },
  bumpLeft: { left: '4%', top: '1%' },
  bumpCenter: { left: '33%', top: '1%' },
  bumpRight: { right: '4%', top: '1%' },
  eyes: { position: 'absolute', top: '43%', left: '34%', width: '32%', flexDirection: 'row', justifyContent: 'space-between' },
  eye: { borderBottomWidth: 2, borderColor: colors.ink, borderBottomLeftRadius: 99, borderBottomRightRadius: 99 },
  happy: {},
  sleepy: { transform: [{ rotate: '180deg' }] },
  anxious: { height: 3, borderBottomWidth: 0, backgroundColor: colors.ink, borderRadius: 99 },
  thinking: {},
  mouth: { position: 'absolute', alignSelf: 'center', width: '30%', height: '13%', top: '56%', borderBottomWidth: 2.5, borderBottomLeftRadius: 99, borderBottomRightRadius: 99 },
  anxiousMouth: { top: '63%', borderBottomWidth: 0, borderTopWidth: 2.5, borderTopLeftRadius: 99, borderTopRightRadius: 99 },
  thinkingMouth: { top: '57%', width: '7%', height: '7%', borderRadius: 99, borderWidth: 0, backgroundColor: colors.ink },
  courtLine: { position: 'absolute', top: '71%', left: '16%', width: '68%', height: 1.5, opacity: 0.45 },
  bookLine: { position: 'absolute', top: '26%', bottom: '12%', left: '17%', width: 2, opacity: 0.85 },
  leaf: { position: 'absolute', top: '19%', right: '17%', width: '13%', height: '15%', borderTopLeftRadius: 99, borderBottomRightRadius: 99 },
  raindrop: { position: 'absolute', top: '12%', left: '46%', width: 0, height: 0, borderLeftWidth: 3, borderRightWidth: 3, borderBottomWidth: 7, borderLeftColor: 'transparent', borderRightColor: 'transparent' },
});
