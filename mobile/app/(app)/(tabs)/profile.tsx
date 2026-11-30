import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { AppButton } from '@/components/AppButton';
import { AppCard } from '@/components/AppCard';
import { AppHeader } from '@/components/AppHeader';
import { AppModal } from '@/components/AppModal';
import { useAuth } from '@/features/auth/AuthProvider';
import { colors } from '@/theme/colors';
import { spacing } from '@/theme/spacing';
import { typography } from '@/theme/typography';

export default function ProfileScreen() {
  const router = useRouter();
  const { logout } = useAuth();
  const [logoutVisible, setLogoutVisible] = useState(false);

  const confirmLogout = async () => {
    await logout();
    setLogoutVisible(false);
    router.replace('/login');
  };

  return (
    <View style={styles.page}>
      <AppHeader title="Profil" subtitle="Sesi CourtSlot" />
      <View style={styles.content}>
        <AppCard style={styles.sessionCard}>
          <View style={styles.sessionMark}><Feather name="user-check" size={22} color={colors.navy} /></View>
          <View style={styles.sessionInfo}><Text style={styles.title}>Sesi aktif</Text><Text style={styles.body}>Akun terautentikasi untuk mengelola reservasi.</Text></View>
        </AppCard>
        <Text style={styles.section}>Akun</Text>
        <AppButton label="Keluar" variant="outline" onPress={() => setLogoutVisible(true)} />
      </View>
      <AppModal visible={logoutVisible} onClose={() => setLogoutVisible(false)}>
        <View style={styles.dialog}>
          <View style={styles.dialogIcon}><Feather name="log-out" size={24} color={colors.navy} /></View>
          <Text style={styles.dialogTitle}>Keluar dari CourtSlot?</Text>
          <Text style={styles.body}>Kamu perlu masuk kembali untuk melihat dan mengelola reservasi.</Text>
          <View style={styles.actions}>
            <AppButton label="Batal" variant="outline" onPress={() => setLogoutVisible(false)} style={styles.action} />
            <AppButton label="Keluar" variant="dark" onPress={() => { void confirmLogout(); }} style={styles.action} />
          </View>
        </View>
      </AppModal>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.cream },
  content: { padding: spacing.screen, paddingTop: spacing.lg, gap: spacing.md },
  sessionCard: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  sessionMark: { width: 48, height: 48, borderRadius: 16, backgroundColor: colors.tintBlue, alignItems: 'center', justifyContent: 'center' },
  sessionInfo: { flex: 1, gap: 3 },
  title: { ...typography.titleCard, color: colors.ink },
  body: { ...typography.bodySmall, color: colors.text2, textAlign: 'center' },
  section: { ...typography.titleSection, color: colors.ink, marginTop: spacing.md },
  dialog: { alignItems: 'center', gap: spacing.md },
  dialogIcon: { width: 56, height: 56, borderRadius: 20, backgroundColor: colors.tintBlue, alignItems: 'center', justifyContent: 'center' },
  dialogTitle: { ...typography.titleSection, color: colors.ink, textAlign: 'center' },
  actions: { width: '100%', flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm },
  action: { flex: 1 },
});
