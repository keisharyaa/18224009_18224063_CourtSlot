import { Feather } from '@expo/vector-icons';
import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, layout, radius, spacing } from '@/theme';
import { AppText } from './AppText';
import { Mascot, type MascotKind, type MascotMood } from './Mascot';

export interface AppHeaderProps {
  title: string;
  subtitle?: string;
  back?: boolean;
  onBack?: () => void;
  /** Maskot kanan: "sun" untuk tab utama, "bear" untuk layar detail (Figma). `null` = tanpa maskot. */
  mascot?: MascotKind | null;
  mascotMood?: MascotMood;
  right?: ReactNode;
  children?: ReactNode;
}

/** Header periwinkle dengan sudut bawah membulat (semua frame HiFi v2). */
export function AppHeader({ title, subtitle, back, onBack, mascot = 'sun', mascotMood = 'happy', right, children }: AppHeaderProps) {
  const insets = useSafeAreaInsets();
  const goBack = () => {
    if (onBack) onBack();
    else if (router.canGoBack()) router.back();
    else router.replace('/');
  };
  return (
    <View style={[styles.wrap, { paddingTop: insets.top + spacing.md }]}>
      <View style={styles.row}>
        {back ? (
          <Pressable onPress={goBack} hitSlop={layout.hitSlop} accessibilityRole="button" accessibilityLabel="Kembali" style={styles.back}>
            <Feather name="arrow-left" size={24} color={colors.onBrand} />
          </Pressable>
        ) : null}
        <View style={styles.texts}>
          <AppText variant="h1" color="onBrand" accessibilityRole="header" numberOfLines={2}>
            {title}
          </AppText>
          {subtitle ? (
            <AppText variant="small" color="onBrand" numberOfLines={1} style={styles.subtitle}>
              {subtitle}
            </AppText>
          ) : null}
        </View>
        {right ?? (mascot ? <Mascot kind={mascot} mood={mascotMood} size={mascot === 'sun' ? 52 : 46} /> : null)}
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    backgroundColor: colors.brand,
    borderBottomLeftRadius: radius.xl,
    borderBottomRightRadius: radius.xl,
    paddingHorizontal: layout.screenPadding,
    paddingBottom: spacing.xl,
    gap: spacing.md,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  back: { paddingVertical: spacing.xs },
  texts: { flex: 1, gap: 2 },
  subtitle: { opacity: 0.85 },
});
