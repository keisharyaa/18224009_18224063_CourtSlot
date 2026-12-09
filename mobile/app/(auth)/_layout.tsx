import { Redirect, Stack } from 'expo-router';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { useAuth } from '@/features/auth/AuthContext';
import { colors } from '@/theme';

export default function AuthLayout() {
  const { status } = useAuth();
  const reduce = useReducedMotion();
  if (status === 'loading') {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.secondary} />
      </View>
    );
  }
  if (status === 'signedIn') return <Redirect href="/(tabs)" />;
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.background },
        animation: reduce ? 'fade' : 'slide_from_right',
        animationDuration: 260,
      }}
    />
  );
}

const styles = StyleSheet.create({ center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background } });
