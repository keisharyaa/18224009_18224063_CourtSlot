/**
 * Palet CourtSlot "Y2K" — disampel dari frame Figma `CourtSlot_HiFi_v2`
 * (tangkapan layar 100%, nilai bisa meleset ±2 karena antialiasing/kompresi).
 * Nilai bertanda (perkiraan) tidak terlihat jelas di Figma.
 */
export const palette = {
  cream: '#FEF5F0', // latar layar (Login, Jelajah)
  creamDeep: '#F5EFE3', // latar papan / blok netral
  sand: '#F0E8DD', // slot terisi, badge netral
  sandLine: '#EDE4DF', // divider
  white: '#FFFFFF',

  periwinkle: '#7B9BCC', // header, maskot beruang
  periwinkleSoft: '#CDDEF2', // blob dekoratif biru
  navy: '#54618E', // tab bar, chip aktif, tanggal aktif, toast
  navyDeep: '#3C4469', // (perkiraan) teks di atas chip aktif saat ditekan

  butter: '#F0DF97', // tombol primer, slot dipilih, ikon tab aktif
  butterSoft: '#F5EABD', // blob dekoratif kuning
  butterPale: '#FBEEC2', // badge "Hampir penuh"

  ink: '#16161A', // teks utama
  inkSoft: '#605A5C', // teks sekunder
  inkMuted: '#736E6A', // caption / meta
  line: '#CFCAC4', // border input & chip (perkiraan dari #B1B0AC antialias)
  lineSoft: '#EBE8E3', // border kartu

  mint: '#E1F2E8', // badge sukses
  mintLine: '#9CC3A8', // border badge sukses (perkiraan)
  mintInk: '#496453',

  rose: '#F7E5E3', // input error
  roseLine: '#D98C84', // border error (perkiraan)
  roseInk: '#B5524A', // teks error
  brick: '#B85043', // tombol bahaya "Ya, Batalkan"
  roseBadge: '#FAE5E0', // badge "Tidak hadir"
  roseBadgeInk: '#6C3B37',

  amberInk: '#645F1F', // teks badge kuning
  orange: '#E89B4C', // (desain baru) tingkat Caution
  orangePale: '#FCE6CF',

  scrim: 'rgba(22, 22, 26, 0.45)',
} as const;

export const colors = {
  background: palette.cream,
  backgroundAlt: palette.creamDeep,
  surface: palette.white,
  surfaceMuted: palette.sand,

  primary: palette.butter, // CTA utama (kuning, teks gelap)
  onPrimary: palette.ink,
  secondary: palette.navy, // elemen aktif / terpilih
  onSecondary: palette.white,
  brand: palette.periwinkle, // header & maskot
  onBrand: palette.ink,

  text: palette.ink,
  textSecondary: palette.inkSoft,
  textMuted: palette.inkMuted,
  textInverse: palette.white,

  border: palette.line,
  borderSoft: palette.lineSoft,
  divider: palette.sandLine,

  success: palette.mintInk,
  successBg: palette.mint,
  successBorder: palette.mintLine,
  warning: palette.amberInk,
  warningBg: palette.butterPale,
  danger: palette.brick,
  dangerText: palette.roseInk,
  dangerBg: palette.rose,
  dangerBorder: palette.roseLine,
  dangerBadgeBg: palette.roseBadge,
  dangerBadgeText: palette.roseBadgeInk,
  caution: '#9A5A16',
  cautionBg: palette.orangePale,
  neutralBg: palette.sand,
  neutralText: palette.inkSoft,

  decoYellow: palette.butterSoft,
  decoBlue: palette.periwinkleSoft,
  scrim: palette.scrim,
} as const;

export type ColorToken = keyof typeof colors;
