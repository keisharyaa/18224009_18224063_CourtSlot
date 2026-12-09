// [DARI FIGMA] 02 · Daftar (validasi) — HiFi v2
import { Feather } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { Pressable, StyleSheet, View, type TextInputInstance } from 'react-native';
import { AppHeader, AppText, Button, Input, ScreenContainer, useToast } from '@/components/common';
import { useAuth } from '@/features/auth/AuthContext';
import { hasErrors, validateRegister, type FieldErrors } from '@/features/auth/validation';
import { toErrorMessage } from '@/services/api';
import { colors, radius, spacing } from '@/theme';
import { haptics } from '@/utils/haptics';

type Field = 'name' | 'email' | 'password' | 'confirm' | 'agree';

export default function RegisterScreen() {
  const { signUp } = useAuth();
  const toast = useToast();
  const [form, setForm] = useState({ name: '', email: '', password: '', confirm: '', agree: false });
  const [errors, setErrors] = useState<FieldErrors<Field>>({});
  const [touched, setTouched] = useState<Partial<Record<Field, boolean>>>({});
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const emailRef = useRef<TextInputInstance>(null);
  const passRef = useRef<TextInputInstance>(null);
  const confirmRef = useRef<TextInputInstance>(null);

  const update = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) => {
    const next = { ...form, [key]: value };
    setForm(next);
    const v = validateRegister(next);
    // Validasi inline hanya untuk field yang sudah disentuh.
    setErrors((prev) => {
      const out: FieldErrors<Field> = { ...prev };
      (Object.keys(v) as Field[]).forEach((f) => {
        if (touched[f] || f === key) out[f] = v[f];
      });
      return out;
    });
    setTouched((t) => ({ ...t, [key]: true }));
  };

  // Tombol Daftar nonaktif sampai form lengkap (Figma: tombol pucat).
  const canSubmit = !hasErrors(validateRegister(form));

  const submit = async () => {
    if (submitting) return;
    const v = validateRegister(form);
    setErrors(v);
    setTouched({ name: true, email: true, password: true, confirm: true, agree: true });
    if (hasErrors(v)) {
      haptics.warning();
      return;
    }
    setSubmitting(true);
    setServerError(null);
    try {
      await signUp({ name: form.name, email: form.email, password: form.password });
      haptics.success();
      toast.show({ title: 'Akun dibuat', message: `Selamat datang, ${form.name.split(' ')[0]}!`, tone: 'success' });
      router.replace('/(tabs)');
    } catch (e) {
      haptics.error();
      setServerError(toErrorMessage(e));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScreenContainer keyboard header={<AppHeader title="Daftar Akun" subtitle="Warga kota" back mascot="sun" />}>
      {serverError ? (
        <View style={styles.banner} accessibilityRole="alert">
          <Feather name="alert-circle" size={16} color={colors.dangerText} />
          <AppText variant="smallStrong" color="dangerText" style={styles.flex}>
            {serverError}
          </AppText>
        </View>
      ) : null}
      <Input
        label="Nama Lengkap"
        placeholder="Nama sesuai identitas"
        value={form.name}
        onChangeText={(t) => update('name', t)}
        error={errors.name}
        autoComplete="name"
        textContentType="name"
        returnKeyType="next"
        submitBehavior="submit"
        onSubmitEditing={() => emailRef.current?.focus()}
      />
      <Input
        ref={emailRef}
        label="Email"
        placeholder="nama@email.com"
        value={form.email}
        onChangeText={(t) => update('email', t)}
        error={errors.email}
        autoCapitalize="none"
        keyboardType="email-address"
        autoComplete="email"
        textContentType="emailAddress"
        returnKeyType="next"
        submitBehavior="submit"
        onSubmitEditing={() => passRef.current?.focus()}
      />
      <Input
        ref={passRef}
        label="Password"
        placeholder="Minimal 8 karakter"
        value={form.password}
        onChangeText={(t) => update('password', t)}
        error={errors.password}
        secureToggle
        autoComplete="new-password"
        textContentType="newPassword"
        returnKeyType="next"
        submitBehavior="submit"
        onSubmitEditing={() => confirmRef.current?.focus()}
      />
      <Input
        ref={confirmRef}
        label="Ulangi Password"
        placeholder="Ketik ulang password"
        value={form.confirm}
        onChangeText={(t) => update('confirm', t)}
        error={errors.confirm}
        secureToggle
        autoComplete="new-password"
        returnKeyType="done"
        onSubmitEditing={submit}
      />
      <Pressable
        onPress={() => {
          haptics.tap();
          update('agree', !form.agree);
        }}
        style={styles.checkRow}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: form.agree }}
        accessibilityLabel="Saya setuju data dipakai untuk reservasi"
      >
        <View style={[styles.checkbox, form.agree && styles.checkboxOn, errors.agree && touched.agree ? styles.checkboxErr : null]}>
          {form.agree ? <Feather name="check" size={16} color={colors.onSecondary} /> : null}
        </View>
        <AppText variant="small" style={styles.flex}>
          Saya setuju data dipakai untuk reservasi
        </AppText>
      </Pressable>
      <Button label="Daftar" onPress={submit} loading={submitting} disabled={!canSubmit} />
      <Button label="Sudah punya akun? Masuk" variant="secondary" onPress={() => router.back()} disabled={submitting} />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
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
  checkRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.xs },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 7,
    borderWidth: 2,
    borderColor: colors.secondary,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
  },
  checkboxOn: { backgroundColor: colors.secondary },
  checkboxErr: { borderColor: colors.dangerBorder },
});
