import { ReactNode } from 'react';
import { StyleProp, StyleSheet, ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

type AppScreenProps = {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
};

// Fills a tab screen. The header and the tab bar already keep clear of the top and
// bottom of the phone, so only the sides need safe area padding here.
export default function AppScreen({ children, style }: AppScreenProps) {
  return (
    <SafeAreaView edges={['left', 'right']} style={[styles.screen, style]}>
      {children}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1, // gives the content a fixed height, so lists inside can scroll
  },
});
