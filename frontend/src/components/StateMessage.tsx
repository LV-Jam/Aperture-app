import { Ionicons } from '@expo/vector-icons';
import { ComponentProps } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import Button from '@/components/Button';
import { colors, fontSize, spacing } from '@/constants/theme';

type StateMessageProps = {
  icon?: ComponentProps<typeof Ionicons>['name'];
  title: string;
  message?: string;
  actionLabel?: string;
  onAction?: () => void;
  loading?: boolean;
};

// Used for empty lists, "no results", loading and error screens.
export default function StateMessage({ icon, title, message, actionLabel, onAction, loading }: StateMessageProps) {
  return (
    <View style={styles.container} accessibilityLiveRegion="polite">
      {loading ? (
        <ActivityIndicator size="large" color={colors.accent} />
      ) : (
        icon && <Ionicons name={icon} size={44} color={colors.textMuted} />
      )}
      <Text style={styles.title}>{title}</Text>
      {message && <Text style={styles.message}>{message}</Text>}
      {actionLabel && onAction && (
        <View style={styles.action}>
          <Button label={actionLabel} onPress={onAction} small />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.xxl * 2,
    paddingHorizontal: spacing.xl,
    gap: spacing.sm,
  },
  title: {
    color: colors.text,
    fontSize: fontSize.title,
    fontWeight: '600',
    textAlign: 'center',
    marginTop: spacing.sm,
  },
  message: {
    color: colors.textMuted,
    fontSize: fontSize.small,
    textAlign: 'center',
    lineHeight: 20,
    maxWidth: 300,
  },
  action: {
    marginTop: spacing.md,
  },
});
