import { StyleSheet, View } from 'react-native';
import { colors } from '@/theme/colors';

export type SlottyMood = 'happy' | 'sleepy' | 'anxious' | 'thinking';

type Props = { size?: number; mood?: SlottyMood };

export function SlottyMark({ size = 64, mood = 'happy' }: Props) {
  const eyeSize = Math.max(3, size * 0.07);
  return (
    <View accessibilityLabel={`Slotty ${mood}`} accessible style={[styles.frame, { width: size, height: size * 1.04 }]}>
      <View style={[styles.shadow, { width: size * 0.6, height: size * 0.055, borderRadius: size }]} />
      <View style={[styles.body, { borderBottomLeftRadius: size * 0.25, borderBottomRightRadius: size * 0.25 }]}>
        <View style={[styles.eyes, { top: '43%' }]}>
          <View style={[styles.eye, { width: eyeSize * 1.6, height: eyeSize * 1.5 }, styles[`${mood}Eye`]]} />
          <View style={[styles.eye, { width: eyeSize * 1.6, height: eyeSize * 1.5 }, styles[`${mood}Eye`]]} />
        </View>
        <View style={[styles.mouth, { width: size * (mood === 'happy' ? 0.58 : 0.3), height: size * 0.13, top: '54%' }, styles[mood]]} />
      </View>
      <View style={[styles.bump, styles.bumpLeft, { width: size * 0.34, height: size * 0.34, borderRadius: size }]} />
      <View style={[styles.bump, styles.bumpCenter, { width: size * 0.34, height: size * 0.34, borderRadius: size }]} />
      <View style={[styles.bump, styles.bumpRight, { width: size * 0.34, height: size * 0.34, borderRadius: size }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { position: 'relative', alignItems: 'center', justifyContent: 'flex-end' },
  shadow: { position: 'absolute', bottom: 0, backgroundColor: 'rgba(21, 16, 26, 0.08)' },
  body: { position: 'absolute', bottom: '3%', width: '100%', height: '78%', backgroundColor: colors.brand },
  bump: { position: 'absolute', top: 0, backgroundColor: colors.brand },
  bumpLeft: { left: '4%', top: '1%' },
  bumpCenter: { left: '33%', top: '1%' },
  bumpRight: { right: '4%', top: '1%' },
  eyes: { position: 'absolute', left: '22%', width: '56%', flexDirection: 'row', justifyContent: 'space-between' },
  eye: { borderBottomWidth: 2.5, borderColor: colors.ink, borderBottomLeftRadius: 99, borderBottomRightRadius: 99 },
  happyEye: { borderBottomWidth: 2.5 },
  sleepyEye: { borderBottomWidth: 2.5, transform: [{ rotate: '180deg' }] },
  anxiousEye: { height: 3, borderBottomWidth: 0, backgroundColor: colors.ink, borderRadius: 99 },
  thinkingEye: { borderBottomWidth: 2.5 },
  mouth: { position: 'absolute', alignSelf: 'center', borderBottomWidth: 3, borderColor: colors.ink, borderBottomLeftRadius: 99, borderBottomRightRadius: 99 },
  happy: { borderBottomWidth: 3 },
  sleepy: { borderBottomWidth: 2 },
  anxious: { borderBottomWidth: 2, transform: [{ rotate: '180deg' }] },
  thinking: { height: 3, borderBottomWidth: 0, backgroundColor: colors.ink, borderRadius: 99 },
});
