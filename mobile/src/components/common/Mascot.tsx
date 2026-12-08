import Svg, { Circle, Ellipse, G, Path, Rect, Text as SvgText } from 'react-native-svg';
import type { FacilityType } from '@/features/fasilitas/types';
import { colors, palette } from '@/theme';

/**
 * Maskot CourtSlot digambar ulang sebagai SVG dari Figma HiFi v2:
 *  - "bear": kepala biru periwinkle bermahkota 3 tonjolan, mata terpejam, senyum (logo, header)
 *  - "sun": bulatan kuning tersenyum (header kanan)
 *  - mood: happy | sleepy (kosong) | worried (gagal / konflik)
 * Bentuk adalah interpretasi; ganti dengan aset SVG asli dari Figma bila tersedia.
 */
export type MascotKind = 'bear' | 'sun';
export type MascotMood = 'happy' | 'sleepy' | 'worried';

export interface MascotProps {
  kind?: MascotKind;
  mood?: MascotMood;
  size?: number;
}

const STROKE = palette.ink;

function Face({ mood, cx, cy, scale = 1 }: { mood: MascotMood; cx: number; cy: number; scale?: number }) {
  const s = scale;
  const ex = 11 * s;
  const sw = 3.6 * s;
  if (mood === 'sleepy') {
    return (
      <G stroke={STROKE} strokeWidth={sw} strokeLinecap="round" fill="none">
        <Path d={`M${cx - ex - 5 * s} ${cy} h${9 * s}`} />
        <Path d={`M${cx + ex - 4 * s} ${cy} h${9 * s}`} />
        <Path d={`M${cx - 6 * s} ${cy + 13 * s} q${6 * s} ${4 * s} ${12 * s} 0`} />
      </G>
    );
  }
  if (mood === 'worried') {
    return (
      <G stroke={STROKE} strokeWidth={sw} strokeLinecap="round" fill="none">
        <Path d={`M${cx - ex - 5 * s} ${cy - 8 * s} l${9 * s} ${3 * s}`} />
        <Path d={`M${cx + ex + 5 * s} ${cy - 8 * s} l${-9 * s} ${3 * s}`} />
        <Path d={`M${cx - ex - 4 * s} ${cy + 2 * s} q${4 * s} ${-4 * s} ${8 * s} 0`} />
        <Path d={`M${cx + ex - 4 * s} ${cy + 2 * s} q${4 * s} ${-4 * s} ${8 * s} 0`} />
        <Path d={`M${cx - 9 * s} ${cy + 16 * s} q${4.5 * s} ${-4 * s} ${9 * s} 0 t${9 * s} 0`} />
      </G>
    );
  }
  return (
    <G stroke={STROKE} strokeWidth={sw} strokeLinecap="round" fill="none">
      <Path d={`M${cx - ex - 5 * s} ${cy - 2 * s} q${5 * s} ${6 * s} ${10 * s} 0`} />
      <Path d={`M${cx + ex - 5 * s} ${cy - 2 * s} q${5 * s} ${6 * s} ${10 * s} 0`} />
      <Path d={`M${cx - 11 * s} ${cy + 11 * s} q${11 * s} ${12 * s} ${22 * s} 0`} />
    </G>
  );
}

export function Mascot({ kind = 'bear', mood = 'happy', size = 64 }: MascotProps) {
  if (kind === 'sun') {
    return (
      <Svg width={size} height={size} viewBox="0 0 100 100" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Circle cx={50} cy={50} r={44} fill={colors.primary} />
        <Face mood={mood} cx={50} cy={48} />
      </Svg>
    );
  }
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Path
        d="M14 42 Q14 24 27 21 Q33 9 42 18 Q50 6 58 18 Q67 9 73 21 Q86 24 86 42 L86 74 Q86 92 68 92 L32 92 Q14 92 14 74 Z"
        fill={colors.brand}
      />
      <Face mood={mood} cx={50} cy={56} />
      {mood === 'sleepy' ? (
        <SvgText x={80} y={20} fontSize={16} fontWeight="bold" fill={STROKE}>
          z
        </SvgText>
      ) : null}
    </Svg>
  );
}

/** Thumbnail fasilitas bergaya Figma 03 (kotak pastel + ilustrasi berwajah). */
export function FacilityAvatar({ type, size = 56 }: { type: FacilityType; size?: number }) {
  const bg = type === 'lapangan' ? palette.periwinkleSoft : palette.butterSoft;
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Rect x={0} y={0} width={100} height={100} rx={22} fill={bg} />
      {type === 'taman' ? (
        <G>
          <Rect x={46} y={56} width={8} height={26} rx={4} fill={palette.navy} />
          <Path d="M24 50 Q20 30 38 28 Q42 14 58 18 Q76 16 76 34 Q86 44 74 56 Q62 64 50 60 Q34 66 24 50 Z" fill={palette.periwinkle} />
          <Face mood="happy" cx={50} cy={40} scale={0.62} />
        </G>
      ) : null}
      {type === 'lapangan' ? (
        <G>
          <Circle cx={50} cy={52} r={30} fill={palette.butter} stroke={palette.amberInk} strokeWidth={2} />
          <Path d="M22 44 Q50 56 78 44 M50 22 Q40 52 50 82" stroke={palette.amberInk} strokeWidth={2} fill="none" />
          <Face mood="happy" cx={50} cy={50} scale={0.6} />
        </G>
      ) : null}
      {type === 'perpustakaan' ? (
        <G>
          <Rect x={26} y={20} width={48} height={62} rx={8} fill={palette.navy} />
          <Rect x={30} y={20} width={6} height={62} fill={palette.periwinkle} />
          <G stroke={palette.white} strokeWidth={2.6} strokeLinecap="round" fill="none">
            <Path d="M44 50 q4 4 8 0" />
            <Path d="M58 50 q4 4 8 0" />
            <Path d="M48 60 q7 7 14 0" />
          </G>
        </G>
      ) : null}
      {type === 'gedung' ? (
        <G>
          <Path d="M20 48 L50 24 L80 48 Z" fill={palette.navy} />
          <Rect x={26} y={46} width={48} height={36} rx={6} fill={palette.white} stroke={palette.navy} strokeWidth={2} />
          <Ellipse cx={50} cy={70} rx={8} ry={10} fill={palette.periwinkleSoft} />
          <Face mood="sleepy" cx={50} cy={56} scale={0.5} />
        </G>
      ) : null}
    </Svg>
  );
}
