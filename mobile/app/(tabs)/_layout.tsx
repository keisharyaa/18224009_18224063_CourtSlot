import { Redirect } from 'expo-router';
import { Tabs } from 'expo-router/js-tabs';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { BottomTabBar } from '@/components/common';
import { useAuth } from '@/features/auth/AuthContext';
import { colors } from '@/theme';

export default function TabsLayout() {
  const { status } = useAuth();
  if (status === 'loading') {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.secondary} />
      </View>
    );
  }
  if (status === 'signedOut') return <Redirect href="/(auth)/login" />;
  return (
    <Tabs
      tabBar={(props) => <BottomTabBar {...props} />}
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: colors.background }, animation: 'fade' }}
    >
      <Tabs.Screen name="index" options={{ title: 'Beranda' }} />
      <Tabs.Screen name="jelajah" options={{ title: 'Jelajah' }} />
      <Tabs.Screen name="reservasi" options={{ title: 'Reservasi' }} />
      <Tabs.Screen name="profil" options={{ title: 'Profil' }} />
    </Tabs>
  );
}

const styles = StyleSheet.create({ center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background } });
