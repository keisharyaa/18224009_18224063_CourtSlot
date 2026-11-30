import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { Link, useRouter } from 'expo-router';
import { AppButton } from '@/components/AppButton';
import { AppInput } from '@/components/AppInput';
import { getAuthError, useAuth } from '@/features/auth/AuthProvider';
import { colors } from '@/theme/colors';
import { spacing } from '@/theme/spacing';
import { typography } from '@/theme/typography';

export default function LoginScreen() {
  const router = useRouter();
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const submit = async () => {
    if (!email.trim() || !password) {
      setError('Masukkan email dan password untuk melanjutkan.');
      return;
    }
    setError('');
    setLoading(true);
    try {
      await login({ email: email.trim(), password });
      setPassword('');
      router.replace('/facilities');
    } catch (requestError) {
      setError(getAuthError(requestError, 'Login gagal. Silakan coba lagi.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.page}>
      <View pointerEvents="none" style={[styles.circle, styles.sunCircle]} />
      <View pointerEvents="none" style={[styles.circle, styles.blueCircle]} />
      <KeyboardAvoidingView style={styles.keyboard} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <View style={styles.brand}>
            <Text style={styles.wordmark}>CourtSlot</Text>
            <Text style={styles.subtitle}>Reservasi fasilitas publik kota</Text>
          </View>

          <View style={styles.form}>
            <AppInput label="Email" placeholder="nama@email.com" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoCorrect={false} textContentType="emailAddress" returnKeyType="next" />
            <AppInput
              label="Password"
              placeholder="Masukkan password"
              value={password}
              onChangeText={setPassword}
              secureTextEntry={!showPassword}
              textContentType="password"
              returnKeyType="done"
              onSubmitEditing={submit}
              trailing={<Pressable accessibilityRole="button" accessibilityLabel={showPassword ? 'Sembunyikan password' : 'Tampilkan password'} hitSlop={10} onPress={() => setShowPassword((shown) => !shown)}><Feather name={showPassword ? 'eye-off' : 'eye'} size={20} color={colors.text2} /></Pressable>}
            />
            {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
            <AppButton label="Masuk" loading={loading} onPress={() => { void submit(); }} />
            <View style={styles.divider}><View style={styles.line} /><Text style={styles.or}>atau</Text><View style={styles.line} /></View>
            <Link href="/register" asChild><AppButton label="Belum punya akun? Daftar" variant="outline" /></Link>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, width: '100%', position: 'relative', overflow: 'hidden', backgroundColor: colors.cream },
  keyboard: { flex: 1 },
  scroll: { flexGrow: 1, width: '100%', alignItems: 'stretch', justifyContent: 'center', paddingHorizontal: spacing.screen, paddingVertical: spacing.lg },
  brand: { width: '100%', alignItems: 'center', marginBottom: spacing.xl },
  wordmark: { ...typography.headlineScreen, color: colors.ink, marginTop: spacing.sm },
  subtitle: { ...typography.bodySmall, color: colors.text2, marginTop: spacing.xxs },
  form: { width: '100%', alignSelf: 'stretch', gap: spacing.md },
  error: { ...typography.bodySmall, color: colors.error },
  divider: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginVertical: spacing.xs },
  line: { flex: 1, height: 1, backgroundColor: colors.border },
  or: { ...typography.labelCaption, color: colors.text2 },
  circle: { position: 'absolute', borderRadius: 999 },
  sunCircle: { width: 190, height: 190, top: -70, right: -76, backgroundColor: colors.sun, opacity: 0.62 },
  blueCircle: { width: 146, height: 146, left: -75, top: '30%', backgroundColor: colors.sky, opacity: 0.52 },
});
