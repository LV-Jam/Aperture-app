// Shapes of the data Aperture works with.

export type SkillLevel = 'Pro' | 'Hobbyist' | 'Learner';

export const CATEGORIES = [
  'Landscape',
  'Portrait',
  'Street',
  'Nature',
  'Architecture',
  'Night',
] as const;

export type Category = (typeof CATEGORIES)[number];

export type User = {
  id: string;
  name: string;
  handle: string;
  avatarColor: string; // background colour of the initials avatar
  avatarUri?: string; // profile photo; the initials avatar is shown when missing
  bio: string;
  level: SkillLevel;
  gear: string;
  followerCount: number;
  followingCount?: number;
  postCount?: number;
  isFollowing?: boolean;
};

export type Post = {
  id: string;
  authorId: string;
  title: string;
  description: string;
  imageUri: string;
  // width / height, so the grid can show each photo at its real shape
  aspectRatio: number;
  category: Category;
  camera: string;
  createdAt: string; // ISO date string
  // The API returns the aggregate count and this user's interaction state.
  baseLikeCount: number;
  commentCount?: number;
  isLiked?: boolean;
  isSaved?: boolean;
  author?: User;
};

export type Comment = {
  id: string;
  postId: string;
  authorId: string;
  text: string;
  createdAt: string;
  author?: User;
};

// Everything that is saved to AsyncStorage and restored on launch.
export type AppData = {
  profile: User; // the logged-in user's own profile, editable in Settings
  posts: Post[];
  comments: Comment[];
  likedPostIds: string[];
  savedPostIds: string[];
  followingUserIds: string[];
};

export type Session = {
  userId: string;
  email: string;
  accessToken: string;
};
