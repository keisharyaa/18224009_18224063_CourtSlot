/** Skala 4pt. Padding layar Figma = 16, jarak antar kartu = 12, antar section = 24. */
export const spacing = {
  none: 0,
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
  huge: 48,
} as const;

export const layout = {
  screenPadding: spacing.lg,
  sectionGap: spacing.xxl,
  cardGap: spacing.md,
  controlHeight: 48, // input & tombol
  chipHeight: 32,
  headerMinHeight: 112,
  tabBarHeight: 72,
  hitSlop: { top: 8, bottom: 8, left: 8, right: 8 },
} as const;
