import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { StyleSheet, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import StateMessage from '@/components/StateMessage';
import { colors } from '@/constants/theme';
import { AppProvider, useApp } from '@/context/AppContext';
import { ToastProvider } from '@/context/ToastContext';

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <ToastProvider>
        <AppProvider>
          <StatusBar style="light" />
          <RootNavigator />
        </AppProvider>
      </ToastProvider>
    </SafeAreaProvider>
  );
}

function RootNavigator() {
  const { isLoading, loadError, session, retryLoad } = useApp();

  // Waiting for AsyncStorage on launch.
  if (isLoading) {
    return (
      <View style={styles.center}>
        <StateMessage loading title="Loading Aperture…" />
      </View>
    );
  }

  if (loadError) {
    return (
      <View style={styles.center}>
        <StateMessage
          icon="cloud-offline-outline"
          title="Something went wrong"
          message={loadError}
          actionLabel="Try again"
          onAction={retryLoad}
        />
      </View>
    );
  }

  const isLoggedIn = session !== null;

  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: colors.background },
        headerTintColor: colors.text,
        headerShadowVisible: false,
        contentStyle: { backgroundColor: colors.background },
      }}>
      {/* Only reachable when logged out. Logging out sends the user back here. */}
      <Stack.Protected guard={!isLoggedIn}>
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="login" options={{ title: 'Log in', headerBackTitle: 'Back' }} />
        <Stack.Screen name="sign-up" options={{ title: 'Create account', headerBackTitle: 'Back' }} />
        <Stack.Screen name="reset-password" options={{ title: 'Reset password', headerBackTitle: 'Back' }} />
      </Stack.Protected>

      {/* Only reachable when logged in. */}
      <Stack.Protected guard={isLoggedIn}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="post/[id]" options={{ title: 'Photo', headerBackTitle: 'Back' }} />
        <Stack.Screen name="post/new" options={{ title: 'New post', presentation: 'modal' }} />
        <Stack.Screen name="post/edit/[id]" options={{ title: 'Edit post', presentation: 'modal' }} />
        <Stack.Screen name="user/[id]" options={{ title: 'Photographer', headerBackTitle: 'Back' }} />
        <Stack.Screen name="settings" options={{ title: 'Settings', headerBackTitle: 'Back' }} />
        <Stack.Screen name="change-password" options={{ title: 'Change password', headerBackTitle: 'Back' }} />
      </Stack.Protected>
    </Stack>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    justifyContent: 'center',
    backgroundColor: colors.background,
  },
});
