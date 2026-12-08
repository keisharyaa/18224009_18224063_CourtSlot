import type { TextStyle } from 'react-native';

/**
 * Figma memakai sans geometris tebal untuk judul ("CourtSlot", "Jelajah") dan
 * humanist sans untuk teks isi. Pasangan terdekat di Google Fonts:
 *   - Lexend  (@expo-google-fonts/lexend)  -> judul, label, tombol
 *   - Lato    (@expo-google-fonts/lato)    -> isi, caption
 * Nama font di Figma tidak bisa dibaca dari mode view-only: ASUMSI, cek di Inspect.
 */
export const fontFamily = {
  display: 'Lexend_700Bold',
  displaySemi: 'Lexend_600SemiBold',
  displayMedium: 'Lexend_500Medium',
  body: 'Lato_400Regular',
  bodyBold: 'Lato_700Bold',
} as const;

// Ukuran dihitung dari frame 360x800 (skala tangkapan 1.28x).
export const typography = {
  hero: { fontFamily: fontFamily.display, fontSize: 30, lineHeight: 36 },
  h1: { fontFamily: fontFamily.display, fontSize: 24, lineHeight: 30 },
  h2: { fontFamily: fontFamily.display, fontSize: 20, lineHeight: 26 },
  h3: { fontFamily: fontFamily.displaySemi, fontSize: 17, lineHeight: 22 },
  title: { fontFamily: fontFamily.displaySemi, fontSize: 15, lineHeight: 20 },
  label: { fontFamily: fontFamily.displaySemi, fontSize: 14, lineHeight: 18 },
  button: { fontFamily: fontFamily.displaySemi, fontSize: 15, lineHeight: 20 },
  body: { fontFamily: fontFamily.body, fontSize: 15, lineHeight: 21 },
  bodyStrong: { fontFamily: fontFamily.bodyBold, fontSize: 15, lineHeight: 21 },
  small: { fontFamily: fontFamily.body, fontSize: 13, lineHeight: 18 },
  smallStrong: { fontFamily: fontFamily.bodyBold, fontSize: 13, lineHeight: 18 },
  caption: { fontFamily: fontFamily.body, fontSize: 12, lineHeight: 16 },
  captionStrong: { fontFamily: fontFamily.displayMedium, fontSize: 12, lineHeight: 16 },
  tab: { fontFamily: fontFamily.displayMedium, fontSize: 11, lineHeight: 14 },
  dateNumber: { fontFamily: fontFamily.display, fontSize: 22, lineHeight: 26 },
} satisfies Record<string, TextStyle>;

export type TypographyToken = keyof typeof typography;
