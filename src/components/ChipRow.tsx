import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { colors, fontSize, radius, spacing } from '@/constants/theme';

type ChipRowProps<T extends string> = {
  options: readonly T[];
  selected: T | null;
  onSelect: (option: T) => void;
  wrap?: boolean; // wrap onto several lines instead of scrolling sideways
};

// A row of selectable pills, used for the feed filters and the post category picker.
export default function ChipRow<T extends string>({ options, selected, onSelect, wrap }: ChipRowProps<T>) {
  const chips = options.map((option) => {
    const isSelected = option === selected;
    return (
      <Pressable
        key={option}
        accessibilityRole="button"
        accessibilityState={{ selected: isSelected }}
        onPress={() => onSelect(option)}
        style={[styles.chip, isSelected && styles.chipSelected]}>
        <Text style={[styles.label, isSelected && styles.labelSelected]}>{option}</Text>
      </Pressable>
    );
  });

  if (wrap) {
    return <View style={styles.wrap}>{chips}</View>;
  }

  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
      {chips}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: {
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
  },
  wrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  chip: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  chipSelected: {
    backgroundColor: colors.accent,
    borderColor: colors.accent,
  },
  label: {
    color: colors.text,
    fontSize: fontSize.small,
    fontWeight: '500',
  },
  labelSelected: {
    color: colors.accentText,
    fontWeight: '700',
  },
});
