import { Redirect } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { useAuth } from '@/features/auth/AuthProvider';
import { colors } from '@/theme/colors';
import { spacing } from '@/theme/spacing';
import { typography } from '@/theme/typography';

export default function EntryRoute() {
  const { isAuthenticated, isRestoring } = useAuth();
  if (isRestoring) return (
    <View style={styles.splash}>
      <View style={[styles.circle, styles.sunCircle]} />
      <View style={[styles.circle, styles.blueCircle]} />
      <View style={styles.brand}>
        <Text style={styles.name}>CourtSlot</Text>
        <Text style={styles.tagline}>Reservasi fasilitas publik kota</Text>
      </View>
      <View style={[styles.circle, styles.lowerCircle]} />
    </View>
  );
  return <Redirect href={isAuthenticated ? '/facilities' : '/login'} />;
}

const styles = StyleSheet.create({
  splash: { flex: 1, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', backgroundColor: colors.cream },
  brand: { alignItems: 'center', zIndex: 1 },
  name: { ...typography.headlineScreen, color: colors.ink, marginTop: spacing.md },
  tagline: { ...typography.bodySmall, color: colors.text2, marginTop: spacing.xxs },
  circle: { position: 'absolute', borderRadius: 999 },
  sunCircle: { width: 190, height: 190, top: -70, right: -76, backgroundColor: colors.sun, opacity: 0.62 },
  blueCircle: { width: 146, height: 146, left: -75, top: '30%', backgroundColor: colors.sky, opacity: 0.52 },
  lowerCircle: { width: 200, height: 200, left: -95, bottom: -102, backgroundColor: colors.sun, opacity: 0.5 },
});
