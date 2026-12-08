import type { ReactNode } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, ZoomIn, useReducedMotion } from 'react-native-reanimated';
import { colors, radius, shadows, spacing } from '@/theme';
import { AppText } from './AppText';
import { Button } from './Button';
import { Mascot, type MascotMood } from './Mascot';

export interface ConfirmDialogProps {
  visible: boolean;
  title: string;
  message?: string;
  confirmLabel: string;
  cancelLabel?: string;
  tone?: 'navy' | 'danger' | 'primary';
  loading?: boolean;
  mood?: MascotMood;
  onConfirm: () => void;
  onCancel: () => void;
  children?: ReactNode;
}

/**
 * Figma 12 · Keluar dan 13 · Konflik slot: kartu tengah, maskot di atas, dua tombol berdampingan.
 * Pengganti Alert bawaan supaya konsisten dengan gaya aplikasi.
 */
export function ConfirmDialog({
  visible,
  title,
  message,
  confirmLabel,
  cancelLabel = 'Batal',
  tone = 'navy',
  loading,
  mood = 'happy',
  onConfirm,
  onCancel,
  children,
}: ConfirmDialogProps) {
  const reduce = useReducedMotion();
  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={loading ? undefined : onCancel} statusBarTranslucent>
      <Animated.View entering={reduce ? undefined : FadeIn.duration(160)} style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={loading ? undefined : onCancel} accessibilityLabel="Tutup dialog" />
        <Animated.View
          entering={reduce ? undefined : ZoomIn.duration(200)}
          style={[styles.card, shadows.floating]}
          accessibilityViewIsModal
          accessibilityRole="alert"
        >
          <Mascot kind="bear" mood={mood} size={64} />
          <AppText variant="h3" align="center">
            {title}
          </AppText>
          {message ? (
            <AppText variant="small" color="textSecondary" align="center">
              {message}
            </AppText>
          ) : null}
          {children}
          <View style={styles.actions}>
            {cancelLabel ? <Button label={cancelLabel} variant="secondary" onPress={onCancel} disabled={loading} size="sm" style={styles.btn} /> : null}
            <Button label={confirmLabel} variant={tone} onPress={onConfirm} loading={loading} size="sm" style={styles.btn} />
          </View>
        </Animated.View>
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: colors.scrim, alignItems: 'center', justifyContent: 'center', padding: spacing.xxl },
  card: {
    width: '100%',
    maxWidth: 340,
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    padding: spacing.xl,
    alignItems: 'center',
    gap: spacing.sm,
  },
  actions: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md, alignSelf: 'stretch' },
  btn: { flex: 1 },
});
