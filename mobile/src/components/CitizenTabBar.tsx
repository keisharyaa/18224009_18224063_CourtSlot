import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { usePathname, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '@/theme/colors';
import { spacing } from '@/theme/spacing';
import { fontFamilies, typography } from '@/theme/typography';

const tabs = [
  { label: 'Jelajah', path: '/facilities', icon: 'home' as const },
  { label: 'Rencana', path: '/visit-plan', icon: 'map' as const },
  { label: 'Reservasi', path: '/reservations', icon: 'file-text' as const },
  { label: 'Profil', path: '/profile', icon: 'user' as const },
] as const;

export function CitizenTabBar() {
  const router = useRouter();
  const pathname = usePathname();
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, spacing.xs) }]}>
      {tabs.map((tab) => {
        const active = tab.path === '/facilities' ? pathname === '/facilities' : pathname.startsWith(tab.path);
        return (
          <Pressable key={tab.path} accessibilityRole="tab" accessibilityState={{ selected: active }} onPress={() => router.replace(tab.path as never)} style={styles.tab}>
            {active ? <View style={styles.activeHalo}><View style={styles.activeIcon}><Feather name={tab.icon} size={22} color={colors.ink} /></View></View> : <Feather name={tab.icon} size={22} color={colors.sky} />}
            <Text style={[styles.label, active ? styles.activeLabel : styles.inactiveLabel]}>{tab.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { minHeight: 70, paddingTop: spacing.xs, paddingHorizontal: spacing.screen, backgroundColor: colors.navy, flexDirection: 'row', justifyContent: 'space-around', alignItems: 'flex-start' },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'flex-start', minHeight: spacing.touchTarget, gap: 2 },
  activeHalo: { width: 54, height: 38, marginTop: -22, alignItems: 'center', justifyContent: 'center', borderRadius: 28, backgroundColor: 'rgba(241, 224, 141, 0.35)' },
  activeIcon: { width: 42, height: 42, marginTop: -5, alignItems: 'center', justifyContent: 'center', borderRadius: 24, backgroundColor: colors.sun },
  label: { ...typography.labelCaption, fontFamily: fontFamilies.regular, fontSize: 11, lineHeight: 14 },
  activeLabel: { color: colors.sun, fontFamily: fontFamilies.bold },
  inactiveLabel: { color: colors.sky },
});
