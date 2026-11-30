export const fontFamilies = {
  regular: 'Lato_400Regular',
  bold: 'Lato_700Bold',
} as const;

export const typography = {
  displaySmall: { fontFamily: fontFamilies.bold, fontSize: 32, lineHeight: 40 },
  headlineScreen: { fontFamily: fontFamilies.bold, fontSize: 24, lineHeight: 32 },
  titleSection: { fontFamily: fontFamilies.bold, fontSize: 20, lineHeight: 28 },
  titleCard: { fontFamily: fontFamilies.bold, fontSize: 16, lineHeight: 24 },
  bodyLarge: { fontFamily: fontFamilies.regular, fontSize: 16, lineHeight: 24 },
  bodySmall: { fontFamily: fontFamilies.regular, fontSize: 14, lineHeight: 20 },
  labelAction: { fontFamily: fontFamilies.bold, fontSize: 14, lineHeight: 20 },
  labelCaption: { fontFamily: fontFamilies.regular, fontSize: 12, lineHeight: 16 },
} as const;

export const fontWeights = { regular: '400', bold: '700' } as const;
