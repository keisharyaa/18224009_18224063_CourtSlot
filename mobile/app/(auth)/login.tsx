// [DARI FIGMA] 01 · Login (HiFi v2) + banner error dari 01_Masuk · Pink
import { Feather } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View, type TextInputInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppText, Button, FadeInView, Input, Mascot, useToast } from '@/components/common';
import { USE_MOCK } from '@/constants/config';
import { useAuth } from '@/features/auth/AuthContext';
import { hasErrors, validateLogin, type FieldErrors } from '@/features/auth/validation';
import { toErrorMessage } from '@/services/api';
import { MOCK_PASSWORD, MOCK_USER } from '@/services/mock/fixtures';
import { colors, layout, radius, spacing } from '@/theme';
import { haptics } from '@/utils/haptics';

export default function LoginScreen() {
  const insets = useSafeAreaInsets();
  const { signIn } = useAuth();
  const toast = useToast();
  const [email, setEmail] = useState(USE_MOCK ? MOCK_USER.email : '');
  const [password, setPassword] = useState(USE_MOCK ? MOCK_PASSWORD : '');
  const [errors, setErrors] = useState<FieldErrors<'email' | 'password'>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [touched, setTouched] = useState(false);
  const passwordRef = useRef<TextInputInstance>(null);

  const revalidate = (next: { email: string; password: string }) => {
    if (touched) setErrors(validateLogin(next));
  };

  const submit = async () => {
    if (submitting) return;
    setTouched(true);
    const v = validateLogin({ email, password });
    setErrors(v);
    if (hasErrors(v)) {
      haptics.warning();
      return;
    }
    setSubmitting(true);
    setFormError(null);
    try {
      await signIn({ email, password });
      haptics.success();
      router.replace('/(tabs)');
    } catch (e) {
      haptics.error();
      setFormError(toErrorMessage(e, 'Email atau password salah'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View style={styles.flex}>
      {/* Blob dekoratif dari Figma */}
      <View style={[styles.blob, styles.blobYellow]} pointerEvents="none" />
      <View style={[styles.blob, styles.blobBlue]} pointerEvents="none" />
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView
          contentContainerStyle={[styles.content, { paddingTop: insets.top + spacing.huge, paddingBottom: insets.bottom + spacing.xl }]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <FadeInView index={0} style={styles.brand}>
            <Mascot kind="bear" size={112} />
            <AppText variant="hero" accessibilityRole="header">
              CourtSlot
            </AppText>
            <AppText variant="body" color="textSecondary">
              Reservasi fasilitas publik kota
            </AppText>
          </FadeInView>

          <FadeInView index={1} style={styles.form}>
            {formError ? (
              <View style={styles.banner} accessibilityRole="alert" accessibilityLiveRegion="assertive">
                <Feather name="alert-circle" size={16} color={colors.dangerText} />
                <AppText variant="smallStrong" color="dangerText" style={styles.flex}>
                  {formError}
                </AppText>
              </View>
            ) : null}
            <Input
              label="Email"
              value={email}
              onChangeText={(t) => {
                setEmail(t);
                revalidate({ email: t, password });
              }}
              error={errors.email}
              autoCapitalize="none"
              autoComplete="email"
              keyboardType="email-address"
              textContentType="emailAddress"
              placeholder="nama@email.com"
              returnKeyType="next"
              submitBehavior="submit"
              onSubmitEditing={() => passwordRef.current?.focus()}
            />
            <Input
              ref={passwordRef}
              label="Password"
              value={password}
              onChangeText={(t) => {
                setPassword(t);
                revalidate({ email, password: t });
              }}
              error={errors.password}
              secureToggle
              autoComplete="password"
              textContentType="password"
              placeholder="Password"
              returnKeyType="go"
              onSubmitEditing={submit}
            />
            <Pressable
              onPress={() => toast.show({ title: 'Lupa password', message: 'Hubungi petugas fasilitas untuk atur ulang password.' })}
              hitSlop={layout.hitSlop}
              style={styles.forgot}
              accessibilityRole="link"
            >
              <AppText variant="smallStrong" style={styles.link}>
                Lupa password?
              </AppText>
            </Pressable>
            <Button label="Masuk" onPress={submit} loading={submitting} />
            <View style={styles.dividerRow}>
              <View style={styles.divider} />
              <AppText variant="caption" color="textMuted">
                atau
              </AppText>
              <View style={styles.divider} />
            </View>
            <Button label="Belum punya akun? Daftar" variant="secondary" onPress={() => router.push('/(auth)/register')} disabled={submitting} />
          </FadeInView>

          <AppText variant="caption" color="textMuted" align="center" style={styles.footer}>
            Data hanya dipakai untuk reservasi
          </AppText>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: 'transparent' },
  content: { flexGrow: 1, paddingHorizontal: layout.screenPadding + spacing.xs, gap: spacing.xxl, backgroundColor: 'transparent' },
  blob: { position: 'absolute', borderRadius: 999 },
  blobYellow: { width: 260, height: 260, top: -40, right: -90, backgroundColor: colors.decoYellow },
  blobBlue: { width: 180, height: 180, top: 300, left: -100, backgroundColor: colors.decoBlue },
  brand: { alignItems: 'center', gap: spacing.xs },
  form: { gap: spacing.md },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.dangerBorder,
    backgroundColor: colors.dangerBg,
  },
  forgot: { alignSelf: 'flex-end', marginTop: -spacing.xs },
  link: { color: colors.secondary },
  dividerRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  divider: { flex: 1, height: 1, backgroundColor: colors.divider },
  footer: { marginTop: 'auto' },
});
