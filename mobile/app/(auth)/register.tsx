import { useMemo, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Link, useRouter } from 'expo-router';
import { AppButton } from '@/components/AppButton';
import { AppHeader } from '@/components/AppHeader';
import { AppInput } from '@/components/AppInput';
import { getAuthError, useAuth } from '@/features/auth/AuthProvider';
import { colors } from '@/theme/colors';
import { spacing } from '@/theme/spacing';
import { typography } from '@/theme/typography';

export default function RegisterScreen() {
  const router = useRouter();
  const { register } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  const nameError = submitted && !name.trim() ? 'Nama wajib diisi' : submitted && name.trim().length > 100 ? 'Nama maksimal 100 karakter' : undefined;
  const normalizedEmail = email.trim();
  const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail);
  const emailError = submitted && !normalizedEmail ? 'Email wajib diisi' : submitted && (!emailValid || normalizedEmail.length < 3 || normalizedEmail.length > 254) ? 'Format email tidak valid' : undefined;
  const passwordError = submitted && password.length < 8 ? 'Password minimal 8 karakter' : submitted && password.length > 128 ? 'Password maksimal 128 karakter' : undefined;
  const confirmationError = submitted && confirmation !== password ? 'Password tidak sama' : undefined;
  const valid = useMemo(() => Boolean(name.trim() && name.trim().length <= 100 && emailValid && normalizedEmail.length <= 254 && password.length >= 8 && password.length <= 128 && password === confirmation), [name, emailValid, normalizedEmail, password, confirmation]);

  const submit = async () => {
    setSubmitted(true);
    setSuccess(false);
    setError('');
    if (!valid) return;
    setLoading(true);
    try {
      await register({ name: name.trim(), email: normalizedEmail, password });
      setPassword('');
      setConfirmation('');
      setSuccess(true);
    } catch (requestError) {
      setError(getAuthError(requestError, 'Pendaftaran gagal. Silakan coba lagi.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView style={styles.page} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <AppHeader title="Daftar Akun" subtitle="Warga kota" onBack={() => router.replace('/login')} />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <AppInput label="Nama Lengkap" placeholder="Nama sesuai identitas" value={name} onChangeText={setName} onBlur={() => setSubmitted(true)} autoCapitalize="words" textContentType="name" error={nameError} />
        <AppInput label="Email" placeholder="nama@email.com" value={email} onChangeText={setEmail} onBlur={() => setSubmitted(true)} keyboardType="email-address" autoCapitalize="none" autoCorrect={false} textContentType="emailAddress" error={emailError} />
        <AppInput label="Password" placeholder="Minimal 8 karakter" value={password} onChangeText={setPassword} onBlur={() => setSubmitted(true)} secureTextEntry textContentType="newPassword" error={passwordError} />
        <AppInput label="Ulangi Password" placeholder="Masukkan ulang password" value={confirmation} onChangeText={setConfirmation} onBlur={() => setSubmitted(true)} secureTextEntry textContentType="newPassword" error={confirmationError} />
        {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
        {success ? <Text accessibilityRole="status" style={styles.success}>Akun berhasil dibuat. Silakan masuk.</Text> : null}
        <AppButton label="Daftar" loading={loading} disabled={!valid} onPress={() => { void submit(); }} />
        <Link href="/login" asChild><AppButton label="Sudah punya akun? Masuk" variant="outline" /></Link>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, width: '100%', backgroundColor: colors.cream },
  content: { flexGrow: 1, width: '100%', alignItems: 'stretch', paddingHorizontal: spacing.screen, paddingTop: spacing.lg, paddingBottom: spacing.xl, gap: spacing.md },
  error: { ...typography.bodySmall, color: colors.error },
  success: { ...typography.bodySmall, color: colors.successInk, backgroundColor: colors.successTint, padding: spacing.sm, borderRadius: 12 },
});
