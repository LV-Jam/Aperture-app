import { File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';

// The image picker returns a temporary file that the system may delete.
// Copying it into the app's document folder keeps the photo after a restart.
export async function keepPhoto(tempUri: string): Promise<string> {
  // Already saved, a web URL, or running in a browser: nothing to copy.
  if (Platform.OS === 'web' || !tempUri.startsWith('file://') || tempUri.startsWith(Paths.document.uri)) {
    return tempUri;
  }
  const source = new File(tempUri);
  const destination = new File(Paths.document, `photo-${Date.now()}.${source.extension.replace('.', '') || 'jpg'}`);
  await source.copy(destination);
  return destination.uri;
}

// Removes a photo the app saved earlier. Remote and web photos are left alone.
export function deletePhoto(uri: string) {
  if (Platform.OS === 'web' || !uri.startsWith(Paths.document.uri)) {
    return;
  }
  try {
    const file = new File(uri);
    if (file.exists) {
      file.delete();
    }
  } catch {
    // The post is already gone; a leftover file is not worth an error message.
  }
}
