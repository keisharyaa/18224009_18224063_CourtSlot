import { Feather } from '@expo/vector-icons';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, layout, radius, shadows, spacing } from '@/theme';
import { haptics } from '@/utils/haptics';
import { AppText } from './AppText';

type IconName = keyof typeof Feather.glyphMap;

const ICONS: Record<string, { icon: IconName; label: string }> = {
  index: { icon: 'home', label: 'Beranda' },
  jelajah: { icon: 'search', label: 'Jelajah' },
  reservasi: { icon: 'file-text', label: 'Reservasi' },
  profil: { icon: 'user', label: 'Profil' },
};

function TabItem({ focused, icon, label, onPress, onLongPress }: { focused: boolean; icon: IconName; label: string; onPress: () => void; onLongPress: () => void }) {
  const reduce = useReducedMotion();
  const bubble = useAnimatedStyle(() => ({
    transform: [{ translateY: withTiming(focused ? -22 : 0, { duration: reduce ? 0 : 220 }) }, { scale: withTiming(focused ? 1 : 0.9, { duration: reduce ? 0 : 220 }) }],
    backgroundColor: focused ? colors.primary : 'transparent',
  }));
  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      style={styles.item}
      accessibilityRole="tab"
      accessibilityState={{ selected: focused }}
      accessibilityLabel={label}
    >
      <Animated.View style={[styles.bubble, focused && shadows.raised, focused && styles.bubbleRing, bubble]}>
        <Feather name={icon} size={22} color={focused ? colors.onPrimary : colors.decoBlue} />
      </Animated.View>
      <AppText variant="tab" style={[styles.label, { color: focused ? colors.primary : colors.decoBlue }, focused && styles.labelFocused]}>
        {label}
      </AppText>
    </Pressable>
  );
}

/**
 * Figma HiFi v2: tab bar navy sudut atas membulat; tab aktif = lingkaran butter
 * yang terangkat keluar dari bar. (Figma HiFi hanya 3 tab; Beranda ditambahkan sesuai set Pink & struktur proyek.)
 */
export function BottomTabBar({ state, emitter, navigateToTab }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, spacing.sm) }]} accessibilityRole="tablist">
      {state.routes.map((route, index) => {
        const meta = ICONS[route.name];
        if (!meta) return null;
        const focused = state.index === index;
        return (
          <TabItem
            key={route.key}
            focused={focused}
            icon={meta.icon}
            label={meta.label}
            onPress={() => {
              const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
              if (!focused && !event.defaultPrevented) {
                haptics.tap();
                navigateToTab(route.key);
              }
            }}
            onLongPress={() => emitter.emit({ type: 'tabLongPress', target: route.key })}
          />
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    backgroundColor: colors.secondary,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    paddingTop: spacing.sm,
    minHeight: layout.tabBarHeight,
    ...shadows.floating,
  },
  item: { flex: 1, alignItems: 'center', justifyContent: 'flex-end', gap: 2 },
  bubble: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  bubbleRing: { borderWidth: 4, borderColor: colors.secondary },
  label: { marginTop: -6 },
  labelFocused: { marginTop: -24 },
});
