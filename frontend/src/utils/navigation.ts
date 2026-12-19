import { router } from 'expo-router';

// Goes back one screen, or to the feed if there is nothing to go back to
// (for example when the app was opened straight onto this screen).
export function goBack() {
  if (router.canGoBack()) {
    router.back();
  } else {
    router.replace('/');
  }
}
