import { Redirect } from 'expo-router';

// Placeholder for the middle tab. Pressing that tab opens /post/new instead
// (see the tabPress listener in _layout.tsx), so this screen is never shown.
// If it is reached another way, it sends the user to the form.
export default function CreateTab() {
  return <Redirect href="/post/new" />;
}
