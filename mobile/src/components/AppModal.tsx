import { PropsWithChildren } from 'react';
import { Modal, Pressable, StyleSheet, View, ViewStyle } from 'react-native';
import { colors } from '@/theme/colors';
import { radius } from '@/theme/radius';
import { spacing } from '@/theme/spacing';

type Props = PropsWithChildren<{ visible: boolean; onClose: () => void; placement?: 'center' | 'bottom'; contentStyle?: ViewStyle; dismissible?: boolean }>;

export function AppModal({ visible, onClose, placement = 'center', contentStyle, dismissible = true, children }: Props) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={dismissible ? onClose : undefined}>
      <View style={[styles.overlay, placement === 'bottom' && styles.bottomOverlay]} accessibilityViewIsModal>
        <Pressable accessibilityRole="button" accessibilityLabel="Tutup dialog" disabled={!dismissible} onPress={onClose} style={StyleSheet.absoluteFill} />
        <View style={[styles.panel, placement === 'bottom' && styles.bottomPanel, contentStyle]}>
          {children}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.screen, backgroundColor: colors.overlay },
  bottomOverlay: { justifyContent: 'flex-end', paddingHorizontal: 0, paddingBottom: 0 },
  panel: { width: '100%', maxWidth: 440, padding: spacing.lg, borderRadius: radius.modal, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  bottomPanel: { maxWidth: '100%', borderBottomLeftRadius: 0, borderBottomRightRadius: 0, paddingBottom: spacing.xl },
});
