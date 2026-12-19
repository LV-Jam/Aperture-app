import { Category, Post, User } from '@/types/models';

// Trending score: likes count for more when a post is recent.
// A post loses about half its score every 3 days.
function trendingScore(post: Post, likeCount: number, now: number) {
  const ageInDays = (now - new Date(post.createdAt).getTime()) / (1000 * 60 * 60 * 24);
  return (likeCount + 1) * Math.pow(0.5, Math.max(ageInDays, 0) / 3);
}

// How much more a post from someone you follow counts in the feed.
const FOLLOWING_BOOST = 3;

// Sorts posts by trending score. Posts from people you follow get a boost,
// so they show up more often, but popular posts from others still mix in.
export function rankFeed(
  posts: Post[],
  followingUserIds: string[],
  getLikeCount: (post: Post) => number,
  now = Date.now(),
) {
  function score(post: Post) {
    const boost = followingUserIds.includes(post.authorId) ? FOLLOWING_BOOST : 1;
    return trendingScore(post, getLikeCount(post), now) * boost;
  }
  return [...posts].sort((a, b) => score(b) - score(a));
}

export type FeedFilter = 'All' | 'Following' | Category;

// Keeps posts that match the chosen filter and the search text
// (title, description, category, camera or author name).
export function filterPosts(
  posts: Post[],
  filter: FeedFilter,
  query: string,
  followingUserIds: string[],
  getUser: (userId: string) => User | undefined,
) {
  const search = query.trim().toLowerCase();

  return posts.filter((post) => {
    if (filter === 'Following' && !followingUserIds.includes(post.authorId)) return false;
    if (filter !== 'All' && filter !== 'Following' && post.category !== filter) return false;
    if (!search) return true;

    const author = getUser(post.authorId);
    const searchable = [post.title, post.description, post.category, post.camera, author?.name, author?.handle]
      .join(' ')
      .toLowerCase();
    return searchable.includes(search);
  });
}

// "3h ago", "2d ago", or a date for older posts.
export function timeAgo(isoDate: string, now = Date.now()) {
  const minutes = Math.floor((now - new Date(isoDate).getTime()) / 60000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(isoDate).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}

// 12400 -> "12.4k"
export function formatCount(count: number) {
  if (count >= 1000) return `${(count / 1000).toFixed(count >= 10000 ? 0 : 1).replace('.0', '')}k`;
  return String(count);
}
