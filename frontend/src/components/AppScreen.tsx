import React, { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, StyleProp, StyleSheet, ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useHeaderHeight } from 'expo-router/build/react-navigation/index.js';

type AppScreenProps = {
  children: ReactNode;
  centered?: boolean;
  style?: StyleProp<ViewStyle>;
};

// Fills a tab screen. The header and the tab bar already keep clear of the top and
// bottom of the phone, so only the sides need safe area padding here.
export default function AppScreen({ children, centered = false, style }: AppScreenProps) {
  const headerHeight = useHeaderHeight();
  console.log(headerHeight);
  return (
    <SafeAreaView edges={['left', 'right']} style={[styles.screen, centered && styles.centered, style]}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.container} keyboardVerticalOffset={headerHeight}>
        {children}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  centered: {
    justifyContent: "center",
  },
  container: {
      flex: 1,
  },
  screen: {
    flex: 1, // gives the content a fixed height, so lists inside can scroll
  },
});
