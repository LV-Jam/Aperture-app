import { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { colors } from '@/constants/theme';

type TabIconProps = {
  focused: boolean;
  children: ReactNode; // the icon or avatar to show
};

// Wraps a tab bar icon and puts a small yellow dot under it when its tab is open,
// so every tab shows "you are here" the same way.
export default function TabIcon({ focused, children }: TabIconProps) {
  return (
    <View style={styles.wrapper}>
      {children}
      <View style={[styles.dot, focused && styles.dotVisible]} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    alignItems: 'center',
    gap: 5,
  },
  dot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'transparent',
  },
  dotVisible: {
    backgroundColor: colors.accent,
  },
});
