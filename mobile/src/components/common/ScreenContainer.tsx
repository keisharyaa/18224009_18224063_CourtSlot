import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, RefreshControl, ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets, type Edge } from 'react-native-safe-area-context';
import { colors, layout, spacing } from '@/theme';

export interface ScreenContainerProps {
  children: ReactNode;
  /** Header (mis. AppHeader) di luar area scroll. */
  header?: ReactNode;
  /** Footer tetap (CTA bawah), otomatis di atas safe area. */
  footer?: ReactNode;
  scroll?: boolean;
  refreshing?: boolean;
  onRefresh?: () => void;
  keyboard?: boolean;
  /** Edge safe area yang ditangani container. Header biru sudah menangani "top". */
  edges?: Edge[];
  contentStyle?: StyleProp<ViewStyle>;
  /** Ruang ekstra bawah untuk tab bar melayang. */
  withTabBar?: boolean;
  background?: string;
}

export function ScreenContainer({
  children,
  header,
  footer,
  scroll = true,
  refreshing = false,
  onRefresh,
  keyboard = false,
  edges = ['top'],
  contentStyle,
  withTabBar = false,
  background = colors.background,
}: ScreenContainerProps) {
  const insets = useSafeAreaInsets();
  const padTop = edges.includes('top') && !header ? insets.top : 0;
  const padBottom = (footer ? 0 : edges.includes('bottom') || withTabBar ? insets.bottom : 0) + (withTabBar ? layout.tabBarHeight + spacing.xl : spacing.xxl);

  const body = scroll ? (
    <ScrollView
      style={styles.flex}
      contentContainerStyle={[styles.content, { paddingTop: padTop + spacing.lg, paddingBottom: padBottom }, contentStyle]}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
      refreshControl={
        onRefresh ? <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.secondary} colors={[colors.secondary]} /> : undefined
      }
    >
      {children}
    </ScrollView>
  ) : (
    <View style={[styles.flex, styles.content, { paddingTop: padTop + spacing.lg, paddingBottom: padBottom }, contentStyle]}>{children}</View>
  );

  const inner = (
    <>
      {header}
      {body}
      {footer ? <View style={[styles.footer, { paddingBottom: insets.bottom + spacing.md }]}>{footer}</View> : null}
    </>
  );

  return (
    <View style={[styles.flex, { backgroundColor: background }]}>
      {keyboard ? (
        <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
          {inner}
        </KeyboardAvoidingView>
      ) : (
        inner
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingHorizontal: layout.screenPadding, gap: spacing.lg },
  footer: {
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.md,
    backgroundColor: colors.background,
    borderTopWidth: 1,
    borderTopColor: colors.divider,
  },
});
