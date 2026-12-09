import { Feather } from '@expo/vector-icons';
import { StyleSheet, View } from 'react-native';
import type { AvailabilityHint } from '@/features/fasilitas/types';
import type { AlertLevel } from '@/features/lingkungan/types';
import type { PaymentStatus } from '@/features/pembayaran/types';
import type { ReservationStatus } from '@/features/reservasi/types';
import type { SourceStatus } from '@/services/types';
import { colors, radius, spacing } from '@/theme';
import { AppText } from './AppText';

export type BadgeTone = 'success' | 'warning' | 'caution' | 'danger' | 'neutral' | 'navy' | 'outline';

const TONES: Record<BadgeTone, { bg: string; fg: string; border: string }> = {
  success: { bg: colors.successBg, fg: colors.success, border: colors.successBorder },
  warning: { bg: colors.warningBg, fg: colors.warning, border: '#E3CF7E' },
  caution: { bg: colors.cautionBg, fg: colors.caution, border: '#EBB57A' },
  danger: { bg: colors.dangerBadgeBg, fg: colors.dangerBadgeText, border: colors.dangerBorder },
  neutral: { bg: colors.neutralBg, fg: colors.neutralText, border: '#DCD3C6' },
  navy: { bg: colors.secondary, fg: colors.onSecondary, border: colors.secondary },
  outline: { bg: colors.surface, fg: colors.text, border: colors.border },
};

export interface StatusBadgeProps {
  label: string;
  tone?: BadgeTone;
  icon?: keyof typeof Feather.glyphMap;
  size?: 'sm' | 'md';
}

/** Pill kecil berborder seperti "Ada slot", "Hampir penuh", "Terkonfirmasi", "Tidak hadir". */
export function StatusBadge({ label, tone = 'neutral', icon, size = 'sm' }: StatusBadgeProps) {
  const t = TONES[tone];
  return (
    <View
      accessibilityRole="text"
      accessibilityLabel={label}
      style={[styles.badge, size === 'md' && styles.md, { backgroundColor: t.bg, borderColor: t.border }]}
    >
      {icon ? <Feather name={icon} size={size === 'md' ? 14 : 12} color={t.fg} /> : null}
      <AppText variant="captionStrong" style={[{ color: t.fg }, size === 'md' && styles.mdText]} numberOfLines={1}>
        {label}
      </AppText>
    </View>
  );
}

// ---------- pemetaan status domain -> badge ----------

export function facilityBadge(isOpen: boolean, hint?: AvailabilityHint | null): StatusBadgeProps {
  if (!isOpen || hint === 'closed') return { label: 'Ditutup', tone: 'danger' };
  if (hint === 'full') return { label: 'Penuh', tone: 'neutral' };
  if (hint === 'almost_full') return { label: 'Hampir penuh', tone: 'warning' };
  return { label: 'Buka · ada slot', tone: 'success' };
}

export const ALERT_BADGE: Record<AlertLevel, StatusBadgeProps> = {
  GOOD: { label: 'Baik', tone: 'success', icon: 'smile' },
  MODERATE: { label: 'Sedang', tone: 'warning', icon: 'meh' },
  CAUTION: { label: 'Waspada', tone: 'caution', icon: 'alert-triangle' },
  HIGH_CAUTION: { label: 'Sangat Waspada', tone: 'danger', icon: 'alert-octagon' },
};

export const RESERVATION_BADGE: Record<ReservationStatus, StatusBadgeProps> = {
  CONFIRMED: { label: 'Terkonfirmasi', tone: 'success' },
  PENDING_PAYMENT: { label: 'Menunggu pembayaran', tone: 'warning', icon: 'clock' },
  EXPIRED_UNPAID: { label: 'Kedaluwarsa', tone: 'neutral' },
  CANCELLED: { label: 'Dibatalkan', tone: 'neutral' },
  COMPLETED: { label: 'Selesai', tone: 'success' },
  NO_SHOW: { label: 'Tidak hadir', tone: 'danger' },
};

export const PAYMENT_BADGE: Record<PaymentStatus, StatusBadgeProps> = {
  PENDING_PAYMENT: { label: 'Menunggu pembayaran', tone: 'warning', icon: 'clock' },
  PAID: { label: 'Lunas (simulasi)', tone: 'success', icon: 'check' },
  EXPIRED_UNPAID: { label: 'Kedaluwarsa', tone: 'danger', icon: 'x-circle' },
  CANCELLED: { label: 'Dibatalkan', tone: 'neutral', icon: 'x-circle' },
};

export const SOURCE_BADGE: Record<SourceStatus, StatusBadgeProps> = {
  available: { label: 'Tersedia', tone: 'success' },
  not_covered: { label: 'Belum tercakup', tone: 'neutral' },
  error: { label: 'Gagal dimuat', tone: 'danger' },
};

const styles = StyleSheet.create({
  badge: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 3,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  md: { paddingHorizontal: spacing.md, paddingVertical: 5 },
  mdText: { fontSize: 13 },
});
