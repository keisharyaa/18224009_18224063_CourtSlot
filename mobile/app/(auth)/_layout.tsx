import { Redirect, Stack } from 'expo-router';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { useAuth } from '@/features/auth/AuthProvider';
import { colors } from '@/theme/colors';

export default function PublicAuthLayout() {
  const { isAuthenticated, isRestoring } = useAuth();
  if (isRestoring) return <View style={styles.loading}><ActivityIndicator color={colors.primary} /></View>;
  if (isAuthenticated) return <Redirect href="/facilities" />;
  return <Stack screenOptions={{ headerShown: false }} />;
}

const styles = StyleSheet.create({ loading: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background } });
