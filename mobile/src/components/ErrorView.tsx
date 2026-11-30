import { StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { AppButton } from './AppButton';
import { colors } from '@/theme/colors';
import { spacing } from '@/theme/spacing';
import { typography } from '@/theme/typography';

type Props = { title?: string; description: string; onRetry?: () => void; retryLabel?: string };

export function ErrorView({ title = 'Tidak dapat terhubung', description, onRetry, retryLabel = 'Coba Lagi' }: Props) {
  return (
    <View style={styles.container}>
      <View style={styles.icon}><Feather name="cloud-off" size={28} color={colors.errorInk} /></View>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.description}>{description}</Text>
      {onRetry ? <AppButton label={retryLabel} onPress={onRetry} variant="dark" style={styles.button} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { alignItems: 'center', justifyContent: 'center', padding: spacing.lg, gap: spacing.xs },
  icon: { width: 60, height: 60, borderRadius: 20, backgroundColor: colors.errorTint, alignItems: 'center', justifyContent: 'center', marginBottom: spacing.xs },
  title: { ...typography.titleCard, color: colors.ink, textAlign: 'center' },
  description: { ...typography.bodySmall, color: colors.text2, textAlign: 'center' },
  button: { minWidth: 160, marginTop: spacing.sm },
});
