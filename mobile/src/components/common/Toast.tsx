import { Feather } from '@expo/vector-icons';
import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeInDown, FadeOutDown, useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, layout, radius, shadows, spacing } from '@/theme';
import { AppText } from './AppText';
import { Mascot } from './Mascot';

type ToastTone = 'info' | 'success' | 'error';

interface ToastMessage {
  id: number;
  title: string;
  message?: string;
  tone: ToastTone;
}

interface ToastContextValue {
  show: (t: { title: string; message?: string; tone?: ToastTone; durationMs?: number }) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

/**
 * Figma 10 · "Reservasi dibatalkan / Bebas sanksi · slot dilepas kembali":
 * kapsul navy melayang di atas tab bar dengan beruang kecil di kiri.
 */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const seq = useRef(0);
  const insets = useSafeAreaInsets();
  const reduce = useReducedMotion();

  const show = useCallback<ToastContextValue['show']>(({ title, message, tone = 'info', durationMs = 3200 }) => {
    if (timer.current) clearTimeout(timer.current);
    seq.current += 1;
    setToast({ id: seq.current, title, message, tone });
    timer.current = setTimeout(() => setToast(null), durationMs);
  }, []);

  const value = useMemo(() => ({ show }), [show]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.host, { paddingBottom: insets.bottom + layout.tabBarHeight + spacing.md }]}>
        {toast ? (
          <Animated.View
            key={toast.id}
            entering={reduce ? undefined : FadeInDown.duration(220)}
            exiting={reduce ? undefined : FadeOutDown.duration(180)}
            style={[styles.toast, toast.tone === 'error' && styles.error, shadows.floating]}
            accessibilityLiveRegion="polite"
            accessibilityRole="alert"
          >
            {toast.tone === 'error' ? (
              <View style={styles.iconWrap}>
                <Feather name="alert-circle" size={22} color={colors.textInverse} />
              </View>
            ) : (
              <Mascot kind="bear" mood={toast.tone === 'success' ? 'happy' : 'sleepy'} size={36} />
            )}
            <View style={styles.texts}>
              <AppText variant="label" color="textInverse" numberOfLines={2}>
                {toast.title}
              </AppText>
              {toast.message ? (
                <AppText variant="caption" style={styles.sub} numberOfLines={2}>
                  {toast.message}
                </AppText>
              ) : null}
            </View>
          </Animated.View>
        ) : null}
      </View>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast harus dipakai di dalam <ToastProvider>');
  return ctx;
}

const styles = StyleSheet.create({
  host: { justifyContent: 'flex-end', paddingHorizontal: spacing.lg },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.secondary,
    borderRadius: radius.lg,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
  },
  error: { backgroundColor: colors.danger },
  iconWrap: { width: 36, alignItems: 'center' },
  texts: { flex: 1, gap: 2 },
  sub: { color: colors.decoBlue },
});
