import { Platform, type ViewStyle } from 'react-native';

/**
 * Figma HiFi v2 nyaris flat: kartu putih dengan border tipis + bayangan sangat lembut.
 * Tab bar & toast melayang memakai bayangan sedikit lebih tegas. (Nilai blur/offset diperkirakan.)
 */
function shadow(y: number, blur: number, opacity: number, elevation: number): ViewStyle {
  return Platform.select<ViewStyle>({
    ios: {
      shadowColor: '#2A2440',
      shadowOffset: { width: 0, height: y },
      shadowOpacity: opacity,
      shadowRadius: blur,
    },
    android: { elevation },
    default: {
      shadowColor: '#2A2440',
      shadowOffset: { width: 0, height: y },
      shadowOpacity: opacity,
      shadowRadius: blur,
    },
  }) as ViewStyle;
}

export const shadows = {
  none: {} as ViewStyle,
  card: shadow(2, 6, 0.06, 1),
  raised: shadow(6, 14, 0.12, 4),
  floating: shadow(10, 24, 0.18, 8),
} as const;
