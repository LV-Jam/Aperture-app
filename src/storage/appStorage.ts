import AsyncStorage from '@react-native-async-storage/async-storage';

import { MOCK_COMMENTS, MOCK_POSTS } from '@/data/mockPosts';
import { CURRENT_USER_ID, MOCK_USERS } from '@/data/mockUsers';
import { AppData, Session, User } from '@/types/models';

// AsyncStorage only stores strings, so data is saved as JSON.
const DATA_KEY = 'aperture:data:v1';
const SESSION_KEY = 'aperture:session:v1';
const TOUR_KEY = 'aperture:tour-seen:v1';

function defaultProfile() {
  return MOCK_USERS.find((user) => user.id === CURRENT_USER_ID)!;
}

// The demo account used to be called Sam Carter. Updates profiles saved back then,
// but only the details that were never changed in Settings.
function updateOldDefaults(profile: User): User {
  const defaults = defaultProfile();
  return {
    ...profile,
    name: profile.name === 'Sam Carter' ? defaults.name : profile.name,
    handle: profile.handle === 'samshoots' ? defaults.handle : profile.handle,
    avatarUri: profile.avatarUri === 'https://picsum.photos/id/1005/300/300' ? undefined : profile.avatarUri,
  };
}

// What a brand-new install starts with.
export function createSeedData(): AppData {
  return {
    profile: defaultProfile(),
    posts: MOCK_POSTS,
    comments: MOCK_COMMENTS,
    likedPostIds: [],
    savedPostIds: [],
    followingUserIds: ['u-lena'],
  };
}

// Reads saved data. Only seeds mock data when nothing was ever saved (null),
// so an empty list the user created stays empty after a restart.
export async function loadAppData(): Promise<AppData> {
  const json = await AsyncStorage.getItem(DATA_KEY);
  if (json === null) {
    const seed = createSeedData();
    await saveAppData(seed);
    return seed;
  }
  const saved = JSON.parse(json) as AppData;
  // Data saved by an older version of the app has no profile yet.
  return { ...saved, profile: saved.profile ? updateOldDefaults(saved.profile) : defaultProfile() };
}

export async function saveAppData(data: AppData): Promise<void> {
  await AsyncStorage.setItem(DATA_KEY, JSON.stringify(data));
}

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
