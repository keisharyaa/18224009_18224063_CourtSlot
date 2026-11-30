import { StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { AppButton } from './AppButton';
import { colors } from '@/theme/colors';
import { spacing } from '@/theme/spacing';
import { typography } from '@/theme/typography';

type Props = { title: string; description: string; actionLabel?: string; onAction?: () => void };

export function EmptyView({ title, description, actionLabel, onAction }: Props) {
  return (
    <View style={styles.container}>
      <View style={styles.icon}><Feather name="inbox" size={30} color={colors.navy} /></View>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.description}>{description}</Text>
      {actionLabel && onAction ? <AppButton label={actionLabel} onPress={onAction} style={styles.button} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { alignItems: 'center', justifyContent: 'center', padding: spacing.lg, gap: spacing.xs },
  icon: { width: 64, height: 64, borderRadius: 22, backgroundColor: colors.tintBlue, alignItems: 'center', justifyContent: 'center', marginBottom: spacing.xs },
  title: { ...typography.titleCard, color: colors.ink, textAlign: 'center' },
  description: { ...typography.bodySmall, color: colors.text2, textAlign: 'center' },
  button: { minWidth: 200, marginTop: spacing.sm },
});
