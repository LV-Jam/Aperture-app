import { createContext, ReactNode, useCallback, useContext, useEffect, useRef, useState } from 'react';

import { ApiError, api, downloadPostImage, inspectImage, uploadImage } from '@/api/client';
import { PostValues } from '@/schemas/postSchema';
import { ProfileValues } from '@/schemas/profileSchema';
import { clearSession, loadSession, loadTourSeen, saveSession, saveTourSeen } from '@/storage/appStorage';
import { AppData, CameraGear, CaptureMetadata, CatalogCamera, CatalogLens, Category, Comment, Post, Session, User } from '@/types/models';

export type FeedFilter = 'All' | 'Following' | Category;

type AppContextValue = {
  isLoading: boolean;
  loadError: string | null;
  session: Session | null;
  data: AppData;
  currentUser: User;
  isTourVisible: boolean;
  getUser: (userId: string) => User | undefined;
  getPost: (postId: string) => Post | undefined;
  getLikeCount: (post: Post) => number;
  getFollowerCount: (user: User) => number;
  getActionError: () => string;
  retryLoad: () => void;
  startTour: () => void;
  finishTour: () => void;
  signUp: (values: { email: string; password: string; name: string; handle: string }) => Promise<void>;
  requestLogin: (email: string, password: string) => Promise<void>;
  verifyLogin: (email: string, otp: string) => Promise<void>;
  requestPasswordReset: (email: string) => Promise<void>;
  confirmPasswordReset: (email: string, otp: string, newPassword: string) => Promise<void>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>;
  downloadPost: (postId: string) => Promise<boolean>;
  logout: () => Promise<boolean>;
  loadPosts: (filter?: FeedFilter, query?: string) => Promise<Post[]>;
  loadPost: (postId: string) => Promise<Post>;
  loadComments: (postId: string) => Promise<Comment[]>;
  loadUser: (userId: string) => Promise<User>;
  loadUserPosts: (userId: string) => Promise<Post[]>;
  loadSavedPosts: () => Promise<Post[]>;
  isFollowing: (userId: string) => boolean;
  inspectPhoto: (uri: string) => Promise<CaptureMetadata | null>;
  loadEquipmentManufacturers: () => Promise<string[]>;
  loadEquipmentCameras: (manufacturer: string) => Promise<CatalogCamera[]>;
  loadEquipmentLenses: (manufacturer: string, model: string) => Promise<CatalogLens[]>;
  addPost: (values: PostValues, aspectRatio: number, rotation: number) => Promise<Post | null>;
  updatePost: (postId: string, values: PostValues, aspectRatio: number, rotation: number) => Promise<boolean>;
  deletePost: (postId: string) => Promise<boolean>;
  toggleLike: (postId: string) => Promise<boolean>;
  toggleSave: (postId: string) => Promise<boolean>;
  toggleFollow: (userId: string) => Promise<boolean>;
  addComment: (postId: string, text: string) => Promise<boolean>;
  deleteComment: (postId: string, commentId: string) => Promise<boolean>;
  updateProfile: (values: ProfileValues) => Promise<boolean>;
};

const EMPTY_USER: User = {
  id: '',
  name: '',
  handle: '',
  avatarColor: '#FFE100',
  bio: '',
  level: 'Learner',
  gear: '',
  gearCameras: [],
  gearLenses: [],
  followerCount: 0,
  followingCount: 0,
  postCount: 0,
};
const EMPTY_DATA: AppData = {
  profile: EMPTY_USER,
  posts: [],
  comments: [],
  likedPostIds: [],
  savedPostIds: [],
  followingUserIds: [],
};
const AppContext = createContext<AppContextValue | null>(null);

function asUser(value: Partial<User> & { id: string }): User {
  return {
    ...EMPTY_USER,
    ...value,
    avatarColor: value.avatarColor || '#FFE100',
    avatarUri: value.avatarUri || undefined,
  };
}

function asPost(value: Post & { _count?: { likes?: number; comments?: number } }): Post {
  return {
    ...value,
    baseLikeCount: value.baseLikeCount ?? value._count?.likes ?? 0,
    commentCount: value.commentCount ?? value._count?.comments ?? 0,
    isLiked: value.isLiked ?? false,
    isSaved: value.isSaved ?? false,
    author: value.author ? asUser(value.author) : undefined,
  };
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [data, setData] = useState<AppData>(EMPTY_DATA);
  const [users, setUsers] = useState<User[]>([]);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [isTourVisible, setTourVisible] = useState(false);
  const sessionRef = useRef<Session | null>(null);
  const dataRef = useRef<AppData>(EMPTY_DATA);
  const lastActionError = useRef('The request failed. Please try again.');
  const equipmentManufacturers = useRef<string[] | null>(null);
  const equipmentCameras = useRef(new Map<string, CatalogCamera[]>());
  const equipmentLenses = useRef(new Map<string, CatalogLens[]>());

  function setAppData(next: AppData) {
    dataRef.current = next;
    setData(next);
  }

  const expireSession = useCallback(() => {
    sessionRef.current = null;
    setSession(null);
    setUsers([]);
    setAppData(EMPTY_DATA);
    clearSession().catch(() => {});
  }, []);

  const onUnauthorized = useCallback(() => expireSession(), [expireSession]);

  function token() {
    const active = sessionRef.current;
    if (!active?.accessToken) throw new Error('Your session has ended. Please sign in again.');
    return active.accessToken;
  }

  function rememberError(error: unknown) {
    lastActionError.current = error instanceof Error ? error.message : 'The request failed. Please try again.';
  }

  useEffect(() => {
    let cancelled = false;
    async function restore() {
      setIsLoading(true);
      setLoadError(null);
      try {
        const [savedSession, tourSeen] = await Promise.all([loadSession(), loadTourSeen()]);
        if (cancelled) return;
        setTourVisible(!tourSeen);
        if (savedSession?.accessToken) {
          sessionRef.current = savedSession;
          setSession(savedSession);
          const [profile, response] = await Promise.all([
            api.get<{ user: User }>(`/users/${encodeURIComponent(savedSession.userId)}`, savedSession.accessToken, onUnauthorized),
            api.get<{ posts: Post[] }>('/posts?filter=All', savedSession.accessToken, onUnauthorized),
          ]);
          if (cancelled) return;
          const user = asUser(profile.user);
          setUsers([user]);
          setAppData({
            ...EMPTY_DATA,
            profile: user,
            posts: response.posts.map(asPost),
            followingUserIds: [],
          });
        } else if (savedSession) {
          await clearSession();
        }
      } catch (error) {
        if (!cancelled) {
          setLoadError(sessionRef.current === null
            ? null
            : error instanceof Error ? error.message : 'Could not load your account. Check the API connection.');
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }
    restore();
    return () => {
      cancelled = true;
    };
  }, [loadAttempt, onUnauthorized]);

  const currentUser = data.profile;

  function getUser(userId: string) {
    if (userId === dataRef.current.profile.id) return dataRef.current.profile;
    return users.find((user) => user.id === userId)
      ?? dataRef.current.posts.find((post) => post.authorId === userId)?.author
      ?? dataRef.current.comments.find((comment) => comment.authorId === userId)?.author;
  }
  function getPost(postId: string) {
    return dataRef.current.posts.find((post) => post.id === postId);
  }
  function getLikeCount(post: Post) {
    return post.baseLikeCount;
  }
  function getFollowerCount(user: User) {
    return user.followerCount;
  }
  function isFollowing(userId: string) {
    return dataRef.current.followingUserIds.includes(userId) || users.find((user) => user.id === userId)?.isFollowing === true;
  }
  function startTour() {
    setTourVisible(true);
  }
  function finishTour() {
    setTourVisible(false);
    saveTourSeen().catch(() => {});
  }
  async function signUp(values: { email: string; password: string; name: string; handle: string }) {
    await api.publicRequest('/auth/sign-up', values);
  }
  async function requestLogin(email: string, password: string) {
    await api.publicRequest('/auth/sign-in', { email, password });
  }
  async function verifyLogin(email: string, otp: string) {
    const result = await api.publicRequest<{ accessToken: string; user: { id: string; email: string } }>('/auth/sign-in-otp', {
      email,
      otp,
    });
    const nextSession = { userId: result.user.id, email: result.user.email, accessToken: result.accessToken };
    await saveSession(nextSession);
    sessionRef.current = nextSession;
    setSession(nextSession);
    setIsLoading(true);
    try {
      const [profile, posts] = await Promise.all([
        api.get<{ user: User }>(`/users/${encodeURIComponent(result.user.id)}`, result.accessToken, onUnauthorized),
        api.get<{ posts: Post[] }>('/posts?filter=All', result.accessToken, onUnauthorized),
      ]);
      const user = asUser(profile.user);
      setUsers([user]);
      setAppData({ ...EMPTY_DATA, profile: user, posts: posts.posts.map(asPost) });
      setLoadError(null);
    } finally {
      setIsLoading(false);
    }
  }
  async function requestPasswordReset(email: string) {
    await api.publicRequest('/auth/reset-password', { email });
  }
  async function confirmPasswordReset(email: string, otp: string, newPassword: string) {
    await api.publicRequest('/auth/reset-password/confirm', { email, otp, newPassword });
  }
  async function changePassword(currentPassword: string, newPassword: string) {
    await api.post('/auth/change-password', token(), { currentPassword, newPassword }, onUnauthorized);
  }
  async function downloadPost(postId: string) {
    try {
      const post = getPost(postId);
      if (!post) throw new Error('This photo is no longer available. Refresh the feed.');
      await downloadPostImage(post.id, post.title, token(), onUnauthorized);
      return true;
    } catch (error) {
      rememberError(error);
      return false;
    }
  }
  async function logout() {
    try {
      if (sessionRef.current?.accessToken) {
        await api.post('/auth/log-out', token(), undefined, onUnauthorized);
      }
      expireSession();
      return true;
    } catch (error) {
      rememberError(error);
      expireSession();
      return false;
    }
  }
  const loadPosts = useCallback(async (filter: FeedFilter = 'All', query = '') => {
    const params = new URLSearchParams({ filter, ...(query.trim() ? { q: query.trim() } : {}) });
    const result = await api.get<{ posts: Post[] }>(`/posts?${params.toString()}`, token(), onUnauthorized);
    const posts = result.posts.map(asPost);
    const prior = dataRef.current;
    const ids = new Set(posts.map((post) => post.id));
    const likedById = new Set(posts.filter((post) => post.isLiked).map((post) => post.id));
    const savedById = new Set(posts.filter((post) => post.isSaved).map((post) => post.id));
    setAppData({
      ...prior,
      posts: [...posts, ...prior.posts.filter((post) => !ids.has(post.id))],
      likedPostIds: [...prior.likedPostIds.filter((id) => !ids.has(id)), ...likedById],
      savedPostIds: [...prior.savedPostIds.filter((id) => !ids.has(id)), ...savedById],
    });
    setUsers((current) => {
      const next = new Map(current.map((user) => [user.id, user]));
      posts.forEach((post) => post.author && next.set(post.author.id, post.author));
      return [...next.values()];
    });
    return posts;
  }, [onUnauthorized]);
  const loadEquipmentManufacturers = useCallback(async () => {
    if (equipmentManufacturers.current) return equipmentManufacturers.current;
    const result = await api.get<{ manufacturers: string[] }>('/equipment/manufacturers', token(), onUnauthorized);
    equipmentManufacturers.current = result.manufacturers;
    return result.manufacturers;
  }, [onUnauthorized]);
  const loadEquipmentCameras = useCallback(async (manufacturer: string) => {
    const key = manufacturer.toLowerCase();
    const cached = equipmentCameras.current.get(key);
    if (cached) return cached;
    const params = new URLSearchParams({ manufacturer });
    const result = await api.get<{ cameras: CatalogCamera[] }>(`/equipment/cameras?${params}`, token(), onUnauthorized);
    equipmentCameras.current.set(key, result.cameras);
    return result.cameras;
  }, [onUnauthorized]);
  const loadEquipmentLenses = useCallback(async (manufacturer: string, model: string) => {
    const key = `${manufacturer.toLowerCase()}:${model.toLowerCase()}`;
    const cached = equipmentLenses.current.get(key);
    if (cached) return cached;
    const params = new URLSearchParams({ manufacturer, model });
    const result = await api.get<{ lenses: CatalogLens[] }>(`/equipment/lenses?${params}`, token(), onUnauthorized);
    equipmentLenses.current.set(key, result.lenses);
    return result.lenses;
  }, [onUnauthorized]);
  async function inspectPhoto(uri: string) {
    try {
      return await inspectImage(uri, token(), onUnauthorized);
    } catch (error) {
      rememberError(error);
      return null;
    }
  }
  const loadPost = useCallback(async (postId: string) => {
    const result = await api.get<{ post: Post }>(`/posts/${encodeURIComponent(postId)}`, token(), onUnauthorized);
    const post = asPost(result.post);
    const current = dataRef.current;
    setAppData({
      ...current,
      posts: [post, ...current.posts.filter((item) => item.id !== post.id)],
      likedPostIds: current.likedPostIds.filter((id) => id !== post.id).concat(post.isLiked ? [post.id] : []),
      savedPostIds: current.savedPostIds.filter((id) => id !== post.id).concat(post.isSaved ? [post.id] : []),
    });
    if (post.author) setUsers((existing) => [...existing.filter((user) => user.id !== post.author!.id), post.author!]);
    return post;
  }, [onUnauthorized]);
  const loadComments = useCallback(async (postId: string) => {
    const result = await api.get<{ comments: Comment[] }>(`/posts/${encodeURIComponent(postId)}/comments`, token(), onUnauthorized);
    const comments = result.comments.map((comment) => ({ ...comment, author: comment.author ? asUser(comment.author) : undefined }));
    const current = dataRef.current;
    setAppData({ ...current, comments: [...current.comments.filter((item) => item.postId !== postId), ...comments] });
    setUsers((existing) => {
      const byId = new Map(existing.map((user) => [user.id, user]));
      comments.forEach((comment) => { if (comment.author) byId.set(comment.author.id, comment.author); });
      return [...byId.values()];
    });
    return comments;
  }, [onUnauthorized]);
  const loadUser = useCallback(async (userId: string) => {
    const result = await api.get<{ user: User }>(`/users/${encodeURIComponent(userId)}`, token(), onUnauthorized);
    const profile = asUser(result.user);
    try {
      const follow = await api.get<{ isFollowing?: boolean; following?: boolean }>(
        `/users/${encodeURIComponent(userId)}/follow`, token(), onUnauthorized,
      );
      profile.isFollowing = follow.isFollowing ?? follow.following ?? false;
    } catch (error) {
      if (!(error instanceof ApiError) || error.status !== 404) throw error;
      profile.isFollowing = dataRef.current.followingUserIds.includes(userId);
    }
    setUsers((existing) => [...existing.filter((user) => user.id !== userId), profile]);
    if (userId === dataRef.current.profile.id) setAppData({ ...dataRef.current, profile });
    return profile;
  }, [onUnauthorized]);
  const loadUserPosts = useCallback(async (userId: string) => {
    const result = await api.get<{ posts: Post[] }>(`/users/${encodeURIComponent(userId)}/posts`, token(), onUnauthorized);
    const posts = result.posts.map(asPost);
    setAppData({ ...dataRef.current, posts: [...posts, ...dataRef.current.posts.filter((post) => !posts.some((item) => item.id === post.id))] });
    setUsers((existing) => {
      const byId = new Map(existing.map((user) => [user.id, user]));
      posts.forEach((post) => { if (post.author) byId.set(post.author.id, post.author); });
      return [...byId.values()];
    });
    return posts;
  }, [onUnauthorized]);
  const loadSavedPosts = useCallback(async () => {
    const result = await api.get<{ posts: Post[] }>('/users/me/saved-posts', token(), onUnauthorized);
    const posts = result.posts.map((post) => asPost({ ...post, isSaved: true }));
    const savedIds = new Set(posts.map((post) => post.id));
    setAppData({
      ...dataRef.current,
      posts: [...posts, ...dataRef.current.posts.filter((post) => !savedIds.has(post.id))],
      savedPostIds: [...savedIds],
    });
    setUsers((existing) => {
      const byId = new Map(existing.map((user) => [user.id, user]));
      posts.forEach((post) => { if (post.author) byId.set(post.author.id, post.author); });
      return [...byId.values()];
    });
    return posts;
  }, [onUnauthorized]);
  async function addPost(values: PostValues, aspectRatio: number, rotation: number) {
    try {
      const image = values.imageAssetId
        ? { imageUri: values.imageUri, imageAssetId: values.imageAssetId }
        : await uploadImage(values.imageUri, token(), onUnauthorized);
      const result = await api.post<{
        post: Post;
        gearCameras?: CameraGear[];
        gearLenses?: string[];
      }>(
        '/posts',
        token(),
        {
          ...values,
          imageUri: image.imageUri,
          imageAssetId: image.imageAssetId,
          aspectRatio,
          rotation,
        },
        onUnauthorized,
      );
      const post = asPost(result.post);
      const current = dataRef.current;
      const gearCameras = result.gearCameras;
      const gearLenses = result.gearLenses;
      const profile = gearCameras || gearLenses
        ? {
          ...current.profile,
          ...(gearCameras ? { gearCameras } : {}),
          ...(gearLenses ? { gearLenses } : {}),
        }
        : current.profile;
      setAppData({
        ...current,
        profile,
        posts: [post, ...current.posts.filter((item) => item.id !== post.id)],
      });
      if (gearCameras || gearLenses) {
        setUsers((existing) => existing.map((user) =>
          user.id === profile.id ? {
            ...user,
            ...(gearCameras ? { gearCameras } : {}),
            ...(gearLenses ? { gearLenses } : {}),
          } : user,
        ));
      }
      return post;
    } catch (error) {
      rememberError(error);
      return null;
    }
  }
  async function updatePost(postId: string, values: PostValues, aspectRatio: number, rotation: number) {
    try {
      const existing = getPost(postId);
      const sameImage = existing?.imageUri === values.imageUri;
      const image = sameImage
        ? { imageUri: values.imageUri, ...(values.imageAssetId ? { imageAssetId: values.imageAssetId } : {}) }
        : await uploadImage(values.imageUri, token(), onUnauthorized);
      const result = await api.patch<{
        post: Post;
        gearCameras?: CameraGear[];
        gearLenses?: string[];
      }>(
        `/posts/${encodeURIComponent(postId)}`,
        token(),
        {
          ...values,
          imageUri: image.imageUri,
          ...(image.imageAssetId ? { imageAssetId: image.imageAssetId } : {}),
          aspectRatio,
          rotation,
        },
        onUnauthorized,
      );
      const post = asPost(result.post);
      const current = dataRef.current;
      const profile = result.gearCameras || result.gearLenses
        ? {
          ...current.profile,
          ...(result.gearCameras ? { gearCameras: result.gearCameras } : {}),
          ...(result.gearLenses ? { gearLenses: result.gearLenses } : {}),
        }
        : current.profile;
      setAppData({
        ...current,
        profile,
        posts: current.posts.map((item) => item.id === postId ? post : item),
      });
      if (result.gearCameras || result.gearLenses) {
        setUsers((existingUsers) => existingUsers.map((user) =>
          user.id === profile.id ? {
            ...user,
            ...(result.gearCameras ? { gearCameras: result.gearCameras } : {}),
            ...(result.gearLenses ? { gearLenses: result.gearLenses } : {}),
          } : user,
        ));
      }
      return true;
    } catch (error) {
      rememberError(error);
      return false;
    }
  }
  async function deletePost(postId: string) {
    try {
      await api.delete(`/posts/${encodeURIComponent(postId)}`, token(), onUnauthorized);
      setAppData({
        ...dataRef.current,
        posts: dataRef.current.posts.filter((post) => post.id !== postId),
        comments: dataRef.current.comments.filter((comment) => comment.postId !== postId),
        likedPostIds: dataRef.current.likedPostIds.filter((id) => id !== postId),
        savedPostIds: dataRef.current.savedPostIds.filter((id) => id !== postId),
      });
      return true;
    } catch (error) {
      rememberError(error);
      return false;
    }
  }
  async function toggleLike(postId: string) {
    try {
      const post = getPost(postId);
      if (!post) throw new Error('This photo is no longer available. Refresh the feed.');
      const liked = !!post.isLiked || dataRef.current.likedPostIds.includes(postId);
      if (liked) await api.delete(`/posts/${encodeURIComponent(postId)}/like`, token(), onUnauthorized);
      else await api.post(`/posts/${encodeURIComponent(postId)}/like`, token(), undefined, onUnauthorized);
      const updated = { ...post, isLiked: !liked, baseLikeCount: Math.max(0, post.baseLikeCount + (liked ? -1 : 1)) };
      setAppData({
        ...dataRef.current,
        posts: dataRef.current.posts.map((item) => item.id === postId ? updated : item),
        likedPostIds: liked ? dataRef.current.likedPostIds.filter((id) => id !== postId) : [...dataRef.current.likedPostIds, postId],
      });
      return true;
    } catch (error) {
      rememberError(error);
      return false;
    }
  }
  async function toggleSave(postId: string) {
    try {
      const post = getPost(postId);
      if (!post) throw new Error('This photo is no longer available. Refresh the feed.');
      const saved = !!post.isSaved || dataRef.current.savedPostIds.includes(postId);
      if (saved) await api.delete(`/posts/${encodeURIComponent(postId)}/save`, token(), onUnauthorized);
      else await api.post(`/posts/${encodeURIComponent(postId)}/save`, token(), undefined, onUnauthorized);
      const updated = { ...post, isSaved: !saved };
      setAppData({
        ...dataRef.current,
        posts: dataRef.current.posts.map((item) => item.id === postId ? updated : item),
        savedPostIds: saved ? dataRef.current.savedPostIds.filter((id) => id !== postId) : [...dataRef.current.savedPostIds, postId],
      });
      return true;
    } catch (error) {
      rememberError(error);
      return false;
    }
  }
  async function toggleFollow(userId: string) {
    try {
      const following = isFollowing(userId);
      if (following) await api.delete(`/users/${encodeURIComponent(userId)}/follow`, token(), onUnauthorized);
      else await api.post(`/users/${encodeURIComponent(userId)}/follow`, token(), undefined, onUnauthorized);
      const followingUserIds = following
        ? dataRef.current.followingUserIds.filter((id) => id !== userId)
        : [...dataRef.current.followingUserIds, userId];
      setAppData({ ...dataRef.current, followingUserIds });
      setUsers((existing) => existing.map((user) => user.id === userId
        ? { ...user, isFollowing: !following, followerCount: Math.max(0, user.followerCount + (following ? -1 : 1)) }
        : user));
      return true;
    } catch (error) {
      rememberError(error);
      return false;
    }
  }
  async function addComment(postId: string, text: string) {
    try {
      const result = await api.post<{ comment: Comment }>(
        `/posts/${encodeURIComponent(postId)}/comments`, token(), { text }, onUnauthorized,
      );
      const comment = { ...result.comment, author: dataRef.current.profile };
      setAppData({
        ...dataRef.current,
        comments: [...dataRef.current.comments, comment],
        posts: dataRef.current.posts.map((post) => post.id === postId
          ? { ...post, commentCount: (post.commentCount ?? 0) + 1 }
          : post),
      });
      return true;
    } catch (error) {
      rememberError(error);
      return false;
    }
  }
  async function deleteComment(postId: string, commentId: string) {
    try {
      await api.delete(`/posts/${encodeURIComponent(postId)}/comments/${encodeURIComponent(commentId)}`, token(), onUnauthorized);
      setAppData({
        ...dataRef.current,
        comments: dataRef.current.comments.filter((comment) => comment.id !== commentId),
        posts: dataRef.current.posts.map((post) => post.id === postId
          ? { ...post, commentCount: Math.max(0, (post.commentCount ?? 0) - 1) }
          : post),
      });
      return true;
    } catch (error) {
      rememberError(error);
      return false;
    }
  }
  async function updateProfile(values: ProfileValues) {
    try {
      let avatarUri = values.avatarUri;
      if (avatarUri && !/^https?:\/\//i.test(avatarUri)) {
        avatarUri = (await uploadImage(avatarUri, token(), onUnauthorized)).imageUri;
      }
      const result = await api.patch<{ user: User }>('/users/me', token(), { ...values, avatarUri: avatarUri ?? '' }, onUnauthorized);
      const profile = asUser(result.user);
      setUsers((existing) => [...existing.filter((user) => user.id !== profile.id), profile]);
      setAppData({ ...dataRef.current, profile });
      return true;
    } catch (error) {
      rememberError(error);
      return false;
    }
  }

  const value: AppContextValue = {
    isLoading, loadError, session, data, currentUser, isTourVisible,
    getUser, getPost, getLikeCount, getFollowerCount,
    getActionError: () => lastActionError.current,
    retryLoad: () => setLoadAttempt((count) => count + 1),
    startTour, finishTour, signUp, requestLogin, verifyLogin, requestPasswordReset, confirmPasswordReset, changePassword, downloadPost, logout,
    loadPosts, loadPost, loadComments, loadUser, loadUserPosts, loadSavedPosts, isFollowing,
    inspectPhoto, loadEquipmentManufacturers, loadEquipmentCameras, loadEquipmentLenses,
    addPost, updatePost, deletePost, toggleLike, toggleSave, toggleFollow, addComment, deleteComment, updateProfile,
  };
  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const value = useContext(AppContext);
  if (!value) throw new Error('useApp must be used inside AppProvider');
  return value;
}
