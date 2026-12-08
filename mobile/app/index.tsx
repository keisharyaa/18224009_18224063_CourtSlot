import { Redirect } from 'expo-router';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { useAuth } from '@/features/auth/AuthContext';
import { colors } from '@/theme';

/** Gerbang awal: sesi baru selalu dimulai dari login. */
export default function Index() {
  const { status } = useAuth();
  if (status === 'loading') {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.secondary} />
      </View>
    );
  }
  return <Redirect href={status === 'signedIn' ? '/(tabs)' : '/(auth)/login'} />;
}

const styles = StyleSheet.create({ center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background } });
