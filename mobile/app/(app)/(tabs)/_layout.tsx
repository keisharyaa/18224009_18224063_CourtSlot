import { Stack } from 'expo-router';
import { View } from 'react-native';
import { CitizenTabBar } from '@/components/CitizenTabBar';
import { colors } from '@/theme/colors';

export default function CitizenTabsLayout() {
  return (
    <View style={{ flex: 1, backgroundColor: colors.cream }}>
      <Stack screenOptions={{ headerShown: false }} />
      <CitizenTabBar />
    </View>
  );
}
