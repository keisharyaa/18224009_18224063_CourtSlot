import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { colors } from '@/theme/colors';
import { spacing } from '@/theme/spacing';
import { typography } from '@/theme/typography';

type Props = { title?: string; description?: string; skeleton?: boolean };

export function LoadingView({ title = 'Memuat…', description, skeleton = false }: Props) {
  return (
    <View style={styles.container} accessibilityRole="progressbar" accessibilityLabel={title}>
      <View style={styles.icon}><Feather name="loader" size={26} color={colors.navy} /></View>
      <Text style={styles.title}>{title}</Text>
      {description ? <Text style={styles.description}>{description}</Text> : null}
      {skeleton ? <View style={styles.skeletons}>{[0, 1, 2].map((item) => <View key={item} style={styles.skeleton} />)}</View> : <ActivityIndicator color={colors.navy} style={styles.spinner} />}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { alignItems: 'center', justifyContent: 'center', padding: spacing.lg, gap: spacing.xs },
  icon: { width: 52, height: 52, borderRadius: 18, backgroundColor: colors.tintBlue, alignItems: 'center', justifyContent: 'center' },
  title: { ...typography.titleCard, color: colors.ink, textAlign: 'center' },
  description: { ...typography.bodySmall, color: colors.text2, textAlign: 'center' },
  spinner: { marginTop: spacing.xs },
  skeletons: { width: '100%', gap: spacing.xs, marginTop: spacing.md },
  skeleton: { height: 54, borderRadius: 16, borderColor: colors.border, borderWidth: 1, backgroundColor: colors.disabled },
});
