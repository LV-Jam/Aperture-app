import { Ionicons } from '@expo/vector-icons';
import { ComponentProps } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, fontSize, spacing } from '@/constants/theme';

export type SegmentOption<T extends string> = {
  key: T;
  label: string;
  icon: ComponentProps<typeof Ionicons>['name'];
};

type SegmentedTabsProps<T extends string> = {
  options: SegmentOption<T>[];
  selected: T;
  onSelect: (key: T) => void;
};

// A row of tabs with an underline under the selected one.
// Used on the Profile screen to switch between "Posts" and "Saved".
export default function SegmentedTabs<T extends string>({ options, selected, onSelect }: SegmentedTabsProps<T>) {
  return (
    <View style={styles.row} accessibilityRole="tablist">
      {options.map((option) => {
        const isSelected = option.key === selected;
        const color = isSelected ? colors.accent : colors.textMuted;
        return (
          <Pressable
            key={option.key}
            accessibilityRole="tab"
            accessibilityState={{ selected: isSelected }}
            onPress={() => onSelect(option.key)}
            style={[styles.tab, isSelected && styles.tabSelected]}>
            <Ionicons name={option.icon} size={18} color={color} />
            <Text style={[styles.label, { color }]}>{option.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    marginHorizontal: spacing.lg,
    marginBottom: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  tab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.md,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
    marginBottom: -1,
  },
  tabSelected: {
    borderBottomColor: colors.accent,
  },
  label: {
    fontSize: fontSize.small,
    fontWeight: '600',
  },
});
