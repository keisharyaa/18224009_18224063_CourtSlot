import { colors, palette } from './colors';
import { radius } from './radius';
import { shadows } from './shadows';
import { layout, spacing } from './spacing';
import { fontFamily, typography } from './typography';

export const motion = {
  fast: 140,
  base: 220,
  slow: 320,
  stagger: 60,
  pressScale: 0.97,
} as const;

export const theme = { colors, palette, spacing, layout, radius, shadows, typography, fontFamily, motion };
export type Theme = typeof theme;

export { colors, palette, radius, shadows, layout, spacing, fontFamily, typography };
export type { ColorToken } from './colors';
export type { TypographyToken } from './typography';
