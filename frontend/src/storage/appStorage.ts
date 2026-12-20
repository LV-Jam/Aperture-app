import AsyncStorage from '@react-native-async-storage/async-storage';

import { Session } from '@/types/models';

// The bearer-token session is JSON; the tour flag remains a separate offline preference.
const SESSION_KEY = 'aperture:session:v1';
const TOUR_KEY = 'aperture:tour-seen:v1';

export async function loadSession(): Promise<Session | null> {
  const json = await AsyncStorage.getItem(SESSION_KEY);
  return json === null ? null : (JSON.parse(json) as Session);
}

export async function saveSession(session: Session): Promise<void> {
  await AsyncStorage.setItem(SESSION_KEY, JSON.stringify(session));
}

export async function clearSession(): Promise<void> {
  await AsyncStorage.removeItem(SESSION_KEY);
}

// Remembers that the tips tour was finished, so new users see it only once.
export async function loadTourSeen(): Promise<boolean> {
  return (await AsyncStorage.getItem(TOUR_KEY)) === 'true';
}

export async function saveTourSeen(): Promise<void> {
  await AsyncStorage.setItem(TOUR_KEY, 'true');
}
