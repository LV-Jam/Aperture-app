import { Ionicons } from '@expo/vector-icons';
import { ComponentProps } from 'react';
import { Pressable, StyleSheet } from 'react-native';

import { colors, spacing } from '@/constants/theme';

type HeaderButtonProps = {
  icon: ComponentProps<typeof Ionicons>['name'];
  label: string; // read out by screen readers
  onPress: () => void;
  color?: string;
};

// Icon button for the right side of a screen header.
export default function HeaderButton({ icon, label, onPress, color = colors.text }: HeaderButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={10}
      onPress={onPress}
      style={({ pressed }) => [styles.button, pressed && styles.pressed]}>
      <Ionicons name={icon} size={24} color={color} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    paddingHorizontal: spacing.md,
  },
  pressed: {
    opacity: 0.6,
  },
});
