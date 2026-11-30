import { Redirect, Stack } from 'expo-router';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { useAuth } from '@/features/auth/AuthProvider';
import { colors } from '@/theme/colors';

export default function ProtectedLayout() {
  const { isAuthenticated, isRestoring } = useAuth();
  if (isRestoring) return <View style={styles.loading}><ActivityIndicator color={colors.primary} /></View>;
  if (!isAuthenticated) return <Redirect href="/login" />;
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="facilities/[facilityId]" />
      <Stack.Screen name="facilities/[facilityId]/units/[unitId]" />
      <Stack.Screen name="confirm" />
      <Stack.Screen name="reservations/[reservationId]" />
    </Stack>
  );
}

const styles = StyleSheet.create({ loading: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background } });
