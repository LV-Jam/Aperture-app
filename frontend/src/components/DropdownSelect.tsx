import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { FlatList, Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, fontSize, radius, spacing } from '@/constants/theme';

export default function DropdownSelect<T extends string>({
  label,
  options,
  selected,
  onSelect,
  error,
}: {
  label: string;
  options: readonly T[];
  selected: T | null;
  onSelect: (option: T) => void;
  error?: string;
}) {
  const [visible, setVisible] = useState(false);

  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ expanded: visible }}
        onPress={() => setVisible(true)}
        style={[styles.trigger, error && styles.triggerError]}>
        <Text style={[styles.value, !selected && styles.placeholder]}>{selected ?? `Choose ${label.toLowerCase()}`}</Text>
        <Ionicons name="chevron-down" size={18} color={colors.textMuted} />
      </Pressable>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <Modal visible={visible} transparent animationType="fade" onRequestClose={() => setVisible(false)}>
        <Pressable style={styles.backdrop} onPress={() => setVisible(false)}>
          <Pressable style={styles.menu} onPress={(event) => event.stopPropagation()}>
            <Text style={styles.menuTitle}>{label}</Text>
            <FlatList
              data={options}
              keyExtractor={(option) => option}
              keyboardShouldPersistTaps="handled"
              renderItem={({ item }) => (
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ selected: item === selected }}
                  onPress={() => {
                    onSelect(item);
                    setVisible(false);
                  }}
                  style={[styles.option, item === selected && styles.selectedOption]}>
                  <Text style={[styles.optionText, item === selected && styles.selectedOptionText]}>{item}</Text>
                </Pressable>
              )}
            />
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  field: {
    gap: spacing.sm,
  },
  label: {
    color: colors.text,
    fontSize: fontSize.small,
    fontWeight: '600',
  },
  trigger: {
    minHeight: 50,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  triggerError: {
    borderColor: colors.danger,
  },
  value: {
    color: colors.text,
    fontSize: fontSize.body,
  },
  placeholder: {
    color: colors.textMuted,
  },
  error: {
    color: colors.danger,
    fontSize: fontSize.caption,
  },
  backdrop: {
    flex: 1,
    justifyContent: 'center',
    padding: spacing.lg,
    backgroundColor: 'rgba(0,0,0,0.65)',
  },
  menu: {
    maxHeight: '80%',
    borderRadius: radius.lg,
    padding: spacing.md,
    backgroundColor: colors.background,
  },
  menuTitle: {
    padding: spacing.md,
    color: colors.text,
    fontSize: fontSize.title,
    fontWeight: '700',
  },
  option: {
    minHeight: 48,
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    borderRadius: radius.sm,
  },
  selectedOption: {
    backgroundColor: colors.surfaceRaised,
  },
  optionText: {
    color: colors.text,
    fontSize: fontSize.body,
  },
  selectedOptionText: {
    color: colors.accent,
    fontWeight: '700',
  },
});
