// [DARI FIGMA] 11 · Profil, 12 · Keluar (dialog) — HiFi v2; menu tambahan dari 13_Profil_Status · Pink
import { Feather } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { AppHeader, AppText, Button, Card, ConfirmDialog, Mascot, PressableScale, ProgressBar, ScreenContainer, Skeleton, StatusBadge, useToast } from '@/components/common';
import { useAuth } from '@/features/auth/AuthContext';
import { getMyQuota } from '@/features/reservasi/api';
import { useResource } from '@/hooks/useResource';
import { colors, radius, spacing } from '@/theme';
import { haptics } from '@/utils/haptics';

export default function ProfilScreen() {
  const { user, signOut } = useAuth();
  const toast = useToast();
  const [confirmOut, setConfirmOut] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const quotaData = useResource((s) => getMyQuota(s), []);

  const quota = useMemo(() => {
    if (!quotaData.data) return null;
    return quotaData.data.categories.map((row) => ({
      label: row.category === 'OLAHRAGA' ? 'Olahraga' : row.category === 'RUANG_BACA' ? 'Ruang baca' : 'Taman & Gedung',
      used: row.used,
      max: row.limit,
    }));
  }, [quotaData.data]);

  const doSignOut = async () => {
    setLeaving(true);
    haptics.warning();
    await signOut();
    setLeaving(false);
    setConfirmOut(false);
    router.replace('/(auth)/login');
  };

  const menu: Array<{ label: string; icon: keyof typeof Feather.glyphMap; onPress: () => void }> = [
    { label: 'Riwayat reservasi', icon: 'clock', onPress: () => router.navigate('/(tabs)/reservasi') },
    { label: 'Notifikasi', icon: 'bell', onPress: () => toast.show({ title: 'Notifikasi', message: 'Pengaturan notifikasi segera hadir.' }) },
    { label: 'Status layanan', icon: 'activity', onPress: () => router.push('/status') },
    { label: 'Kebijakan data pribadi', icon: 'shield', onPress: () => toast.show({ title: 'Kebijakan data', message: 'Data hanya dipakai untuk reservasi fasilitas.' }) },
    { label: 'Bantuan', icon: 'help-circle', onPress: () => toast.show({ title: 'Bantuan', message: 'Hubungi petugas fasilitas di lokasi.' }) },
  ];

  return (
    <ScreenContainer withTabBar header={<AppHeader title="Profil" subtitle={user?.email} mascot="sun" />}>
      <Card style={styles.userCard}>
        <View style={styles.avatar}>
          <Mascot kind="bear" size={44} />
        </View>
        <View style={styles.flex}>
          <AppText variant="h3" numberOfLines={1}>
            {user?.name ?? 'Warga'}
          </AppText>
          <StatusBadge label={user?.verified === false ? 'Belum terverifikasi' : 'Terverifikasi'} tone={user?.verified === false ? 'warning' : 'success'} />
        </View>
      </Card>

      <Card style={styles.quota}>
        <AppText variant="title">Kuota pemesanan</AppText>
        {quotaData.status === 'loading' ? (
          <View style={styles.gap}>
            <Skeleton height={12} />
            <Skeleton height={12} />
            <Skeleton height={12} />
          </View>
        ) : quota ? (
          quota.map((r) => <QuotaRow key={r.label} label={`Kuota ${r.label}`} used={r.used} max={r.max} />)
        ) : (
          <AppText variant="small" color="textSecondary">
            Status kuota belum bisa dimuat.
          </AppText>
        )}
      </Card>

      <Card padded={false}>
        {menu.map((m, i) => (
          <PressableScale key={m.label} onPress={m.onPress} scaleTo={0.99} style={[styles.menuItem, i > 0 && styles.menuBorder]} accessibilityRole="button" accessibilityLabel={m.label}>
            <Feather name={m.icon} size={18} color={colors.secondary} />
            <AppText variant="bodyStrong" style={styles.flex}>
              {m.label}
            </AppText>
            <Feather name="chevron-right" size={20} color={colors.text} />
          </PressableScale>
        ))}
      </Card>

      <Button label="Keluar" variant="secondary" icon="log-out" onPress={() => setConfirmOut(true)} />

      <ConfirmDialog
        visible={confirmOut}
        title="Keluar dari CourtSlot?"
        message="Kamu perlu masuk lagi untuk melihat reservasimu."
        confirmLabel="Keluar"
        cancelLabel="Batal"
        loading={leaving}
        onCancel={() => setConfirmOut(false)}
        onConfirm={doSignOut}
      />
    </ScreenContainer>
  );
}

function QuotaRow({ label, used, max }: { label: string; used: number; max: number | null }) {
  const ratio = max !== null && max > 0 ? used / max : 0;
  const full = max !== null && used >= max;
  const color = full ? colors.danger : colors.secondary;
  return (
    <View style={styles.quotaRow} accessibilityLabel={`${label}: ${max === null ? `${used}, tanpa batas` : `${used} dari ${max}`}`}>
      <AppText variant="small" style={styles.quotaLabel}>
        {label}
      </AppText>
      <ProgressBar value={ratio} color={color} style={styles.quotaBar} />
      <AppText variant="smallStrong" style={[styles.quotaNum, full && { color: colors.dangerText }]}>
        {used}/{max ?? '∞'}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, gap: spacing.xs },
  gap: { gap: spacing.md },
  userCard: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  avatar: { width: 60, height: 60, borderRadius: radius.md, backgroundColor: colors.decoBlue, alignItems: 'center', justifyContent: 'center' },
  quota: { gap: spacing.md },
  quotaRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  quotaLabel: { width: 132 },
  quotaBar: { flex: 1, width: undefined },
  quotaNum: { width: 32, textAlign: 'right' },
  menuItem: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.lg, paddingVertical: spacing.lg },
  menuBorder: { borderTopWidth: 1, borderTopColor: colors.divider },
});
