import { createContext, ReactNode, useContext, useEffect, useRef, useState } from 'react';

import { MOCK_ACCOUNTS } from '@/data/credentials';
import { CURRENT_USER_ID, MOCK_USERS } from '@/data/mockUsers';
import { PostValues } from '@/schemas/postSchema';
import { ProfileValues } from '@/schemas/profileSchema';
import {
  clearSession,
  loadAppData,
  loadSession,
  loadTourSeen,
  saveAppData,
  saveSession,
  saveTourSeen,
} from '@/storage/appStorage';
import { deletePhoto, keepPhoto } from '@/storage/photoStorage';
import { AppData, Comment, Post, Session, User } from '@/types/models';

export type LoginResult = 'ok' | 'wrong-credentials' | 'error';

type AppContextValue = {
  // state
  isLoading: boolean;
  loadError: string | null;
  session: Session | null;
  data: AppData;
  currentUser: User;
  isTourVisible: boolean; // the tips tour for new users
  // lookups
  getUser: (userId: string) => User | undefined;
  getPost: (postId: string) => Post | undefined;
  getLikeCount: (post: Post) => number;
  getFollowerCount: (user: User) => number;
  // actions (each one returns true when it was saved)
  retryLoad: () => void;
  startTour: () => void;
  finishTour: () => void;
  login: (email: string, password: string) => Promise<LoginResult>;
  logout: () => Promise<boolean>;
  addPost: (values: PostValues, aspectRatio: number) => Promise<Post | null>;
  updatePost: (postId: string, values: PostValues, aspectRatio: number) => Promise<boolean>;
  deletePost: (postId: string) => Promise<boolean>;
  toggleLike: (postId: string) => Promise<boolean>;
  toggleSave: (postId: string) => Promise<boolean>;
  toggleFollow: (userId: string) => Promise<boolean>;
  addComment: (postId: string, text: string) => Promise<boolean>;
  updateProfile: (values: ProfileValues) => Promise<boolean>;
};

const EMPTY_DATA: AppData = {
  profile: MOCK_USERS.find((user) => user.id === CURRENT_USER_ID)!,
  posts: [],
  comments: [],
  likedPostIds: [],
  savedPostIds: [],
  followingUserIds: [],
};

const AppContext = createContext<AppContextValue | null>(null);

// Adds the id if missing, removes it if present.
function toggleId(ids: string[], id: string) {
  return ids.includes(id) ? ids.filter((item) => item !== id) : [...ids, id];
}

function createId(prefix: string) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

// Holds all app data in one place and shares it with every screen.
export function AppProvider({ children }: { children: ReactNode }) {
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [data, setData] = useState<AppData>(EMPTY_DATA);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [isTourVisible, setTourVisible] = useState(false);

  // Always points at the newest data, so quick taps in a row build on each other.
  const dataRef = useRef<AppData>(EMPTY_DATA);

  // Restore saved data and the login session when the app starts.
  useEffect(() => {
    let cancelled = false;

    async function restore() {
      setIsLoading(true);
      setLoadError(null);
      try {
        const [savedData, savedSession, tourSeen] = await Promise.all([
          loadAppData(),
          loadSession(),
          loadTourSeen(),
        ]);
        if (cancelled) return;
        dataRef.current = savedData;
        setData(savedData);
        setSession(savedSession);
        // New users get the tips tour the first time they reach the app.
        setTourVisible(!tourSeen);
      } catch {
        if (!cancelled) setLoadError('Your photos could not be loaded.');
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }

    restore();
    return () => {
      cancelled = true;
    };
  }, [loadAttempt]);

  // Updates the screen straight away, then saves. If saving fails, the change is undone.
  async function commit(next: AppData): Promise<boolean> {
    const previous = dataRef.current;
    dataRef.current = next;
    setData(next);
    try {
      await saveAppData(next);
      return true;
    } catch {
      dataRef.current = previous;
      setData(previous);
      return false;
    }
  }

  // Your own profile comes from saved data, because you can edit it in Settings.
  const currentUser = data.profile;

  function getUser(userId: string) {
    if (userId === currentUser.id) return currentUser;
    return MOCK_USERS.find((user) => user.id === userId);
  }

  function getPost(postId: string) {
    return data.posts.find((post) => post.id === postId);
  }

  function getLikeCount(post: Post) {
    return post.baseLikeCount + (data.likedPostIds.includes(post.id) ? 1 : 0);
  }

  function getFollowerCount(user: User) {
    return user.followerCount + (data.followingUserIds.includes(user.id) ? 1 : 0);
  }

  function startTour() {
    setTourVisible(true);
  }

  function finishTour() {
    setTourVisible(false);
    // If this fails the tour just shows again next launch, so no error message is needed.
    saveTourSeen().catch(() => {});
  }

  async function login(email: string, password: string): Promise<LoginResult> {
    const account = MOCK_ACCOUNTS.find(
      (item) => item.email.toLowerCase() === email.trim().toLowerCase() && item.password === password,
    );
    if (!account) return 'wrong-credentials';

    const newSession: Session = { userId: account.userId, email: account.email };
    try {
      await saveSession(newSession);
      setSession(newSession);
      return 'ok';
    } catch {
      return 'error';
    }
  }

  async function logout() {
    try {
      await clearSession();
      setSession(null);
      return true;
    } catch {
      return false;
    }
  }

  async function addPost(values: PostValues, aspectRatio: number) {
    try {
      const imageUri = await keepPhoto(values.imageUri);
      const post: Post = {
        id: createId('p'),
        authorId: currentUser.id,
        title: values.title,
        description: values.description,
        imageUri,
        aspectRatio,
        category: values.category,
        camera: values.camera,
        createdAt: new Date().toISOString(),
        baseLikeCount: 0,
      };
      const current = dataRef.current;
      const saved = await commit({ ...current, posts: [post, ...current.posts] });
      return saved ? post : null;
    } catch {
      return null;
    }
  }

  async function updatePost(postId: string, values: PostValues, aspectRatio: number) {
    try {
      const current = dataRef.current;
      const existing = current.posts.find((post) => post.id === postId);
      if (!existing) return false;

      const imageUri = await keepPhoto(values.imageUri);
      const updated: Post = { ...existing, ...values, imageUri, aspectRatio };
      const saved = await commit({
        ...current,
        posts: current.posts.map((post) => (post.id === postId ? updated : post)),
      });
      // Clean up the old photo file only once the new one is safely saved.
      if (saved && existing.imageUri !== imageUri) deletePhoto(existing.imageUri);
      return saved;
    } catch {
      return false;
    }
  }

  async function deletePost(postId: string) {
    const current = dataRef.current;
    const existing = current.posts.find((post) => post.id === postId);
    const saved = await commit({
      ...current,
      posts: current.posts.filter((post) => post.id !== postId),
      comments: current.comments.filter((comment) => comment.postId !== postId),
      likedPostIds: current.likedPostIds.filter((id) => id !== postId),
      savedPostIds: current.savedPostIds.filter((id) => id !== postId),
    });
    if (saved && existing) deletePhoto(existing.imageUri);
    return saved;
  }

  async function toggleLike(postId: string) {
    const current = dataRef.current;
    return commit({ ...current, likedPostIds: toggleId(current.likedPostIds, postId) });
  }

  async function toggleSave(postId: string) {
    const current = dataRef.current;
    return commit({ ...current, savedPostIds: toggleId(current.savedPostIds, postId) });
  }

  async function toggleFollow(userId: string) {
    const current = dataRef.current;
    return commit({ ...current, followingUserIds: toggleId(current.followingUserIds, userId) });
  }

  async function addComment(postId: string, text: string) {
    const current = dataRef.current;
    const comment: Comment = {
      id: createId('c'),
      postId,
      authorId: currentUser.id,
      text,
      createdAt: new Date().toISOString(),
    };
    return commit({ ...current, comments: [...current.comments, comment] });
  }

  async function updateProfile(values: ProfileValues) {
    try {
      const current = dataRef.current;
      const oldAvatar = current.profile.avatarUri;
      // Copy a newly picked photo into app storage so it survives a restart.
      const avatarUri = values.avatarUri ? await keepPhoto(values.avatarUri) : undefined;
      const saved = await commit({ ...current, profile: { ...current.profile, ...values, avatarUri } });
      if (saved && oldAvatar && oldAvatar !== avatarUri) deletePhoto(oldAvatar);
      return saved;
    } catch {
      return false;
    }
  }

  const value: AppContextValue = {
    isLoading,
    loadError,
    session,
    data,
    currentUser,
    isTourVisible,
    getUser,
    getPost,
    getLikeCount,
    getFollowerCount,
    retryLoad: () => setLoadAttempt((count) => count + 1),
    startTour,
    finishTour,
    login,
    logout,
    addPost,
    updatePost,
    deletePost,
    toggleLike,
    toggleSave,
    toggleFollow,
    addComment,
    updateProfile,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const value = useContext(AppContext);
  if (!value) throw new Error('useApp must be used inside AppProvider');
  return value;
}
