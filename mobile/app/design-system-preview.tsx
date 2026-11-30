import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { AppBadge } from '@/components/AppBadge';
import { AppButton } from '@/components/AppButton';
import { AppCard } from '@/components/AppCard';
import { AppHeader } from '@/components/AppHeader';
import { AppInput } from '@/components/AppInput';
import { AppModal } from '@/components/AppModal';
import { EmptyView } from '@/components/EmptyView';
import { ErrorView } from '@/components/ErrorView';
import { LoadingView } from '@/components/LoadingView';
import { colors } from '@/theme/colors';
import { spacing } from '@/theme/spacing';
import { typography } from '@/theme/typography';

export default function DesignSystemPreviewScreen() {
  const [modalVisible, setModalVisible] = useState(false);
  const [input, setInput] = useState('');
  const [previewFeedback, setPreviewFeedback] = useState('');

  return (
    <View style={styles.page}>
      <AppHeader title="Design system" subtitle="Komponen CourtSlot" />
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.section}>Tombol</Text>
        <View style={styles.buttonGroup}>
          <AppButton label="Utama" />
          <AppButton label="Gelap" variant="dark" />
          <AppButton label="Garis" variant="outline" />
          <AppButton label="Nonaktif" variant="disabled" />
        </View>

        <Text style={styles.section}>Input</Text>
        <AppInput label="Email" placeholder="nama@email.com" value={input} onChangeText={setInput} keyboardType="email-address" />
        <AppInput label="Validasi" value="budi@" editable={false} error="Format email tidak valid" />

        <Text style={styles.section}>Badge</Text>
        <View style={styles.badges}>
          <AppBadge label="Tersedia" variant="available" />
          <AppBadge label="Terkonfirmasi" variant="confirmed" />
          <AppBadge label="Hampir penuh" variant="nearlyFull" />
          <AppBadge label="Terisi" variant="occupied" />
        </View>

        <Text style={styles.section}>Card dan feedback</Text>
        <AppCard>
          <Text style={styles.cardTitle}>Pavilion A</Text>
          <Text style={styles.body}>Taman Cibeunying · 13.00–15.00</Text>
          <AppBadge label="Terkonfirmasi" variant="confirmed" style={styles.cardBadge} />
        </AppCard>
        <AppCard><LoadingView title="Memuat fasilitas…" skeleton /></AppCard>
        <AppCard><ErrorView description="Periksa koneksi, lalu coba lagi." onRetry={() => setPreviewFeedback('Aksi coba lagi berfungsi di preview.')} /></AppCard>
        <AppCard><EmptyView title="Belum ada reservasi" description="Pesan fasilitas untuk mulai." actionLabel="Jelajah Fasilitas" onAction={() => setPreviewFeedback('Navigasi preview dipicu.')} /></AppCard>
        {previewFeedback ? <Text accessibilityRole="status" style={styles.body}>{previewFeedback}</Text> : null}
        <AppButton label="Buka dialog" variant="outline" onPress={() => setModalVisible(true)} />
      </ScrollView>
      <AppModal visible={modalVisible} onClose={() => setModalVisible(false)}>
        <Text style={styles.modalTitle}>Contoh dialog</Text>
        <Text style={styles.body}>Panel modal memakai permukaan putih dan overlay CourtSlot.</Text>
        <AppButton label="Tutup" variant="dark" onPress={() => setModalVisible(false)} style={styles.modalButton} />
      </AppModal>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.cream },
  content: { padding: spacing.screen, paddingBottom: spacing.xl, gap: spacing.sm },
  section: { ...typography.titleSection, color: colors.ink, marginTop: spacing.sm },
  buttonGroup: { gap: spacing.xs },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  cardTitle: { ...typography.titleCard, color: colors.ink },
  body: { ...typography.bodySmall, color: colors.text2, marginTop: spacing.xxs },
  cardBadge: { marginTop: spacing.sm },
  modalTitle: { ...typography.titleSection, color: colors.ink },
  modalButton: { marginTop: spacing.md },
});
