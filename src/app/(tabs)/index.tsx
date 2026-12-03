import { router } from 'expo-router';
import { FlatList, StyleSheet, Text } from 'react-native';

import { FeedPost } from '@/components/FeedPost';
import { StateMessage } from '@/components/StateMessage';
import { colors, fontSize, spacing } from '@/constants/theme';
import { useApp } from '@/context/AppContext';
import { useToast } from '@/context/ToastContext';
import { rankFeed } from '@/utils/feed';

// Home feed: one photo at a time, people you follow mixed with suggested posts.
export default function HomeFeedScreen() {
  const { data, currentUser, getUser, getLikeCount, toggleLike, toggleSave, toggleFollow } = useApp();
  const { showToast } = useToast();

  const posts = rankFeed(data.posts, data.followingUserIds, getLikeCount);

  function openPost(postId: string) {
    router.push({ pathname: '/post/[id]', params: { id: postId } });
  }

  function openAuthor(userId: string) {
    if (userId === currentUser.id) router.navigate('/profile');
    else router.push({ pathname: '/user/[id]', params: { id: userId } });
  }

  async function handleLike(postId: string) {
    if (!(await toggleLike(postId))) showToast('Could not save your like. Try again.', 'error');
  }

  async function handleSave(postId: string) {
    const wasSaved = data.savedPostIds.includes(postId);
    if (!(await toggleSave(postId))) showToast('Could not update your saved photos.', 'error');
    else showToast(wasSaved ? 'Removed from Saved' : 'Saved to your profile');
  }

  async function handleFollow(userId: string) {
    const name = getUser(userId)?.name ?? 'them';
    if (!(await toggleFollow(userId))) showToast('Could not update who you follow.', 'error');
    else showToast(`Following ${name}`);
  }

  return (
    <FlatList
      data={posts}
      keyExtractor={(post) => post.id}
      renderItem={({ item: post }) => {
        const author = getUser(post.authorId);
        if (!author) return null;
        return (
          <FeedPost
            post={post}
            author={author}
            likeCount={getLikeCount(post)}
            commentCount={data.comments.filter((comment) => comment.postId === post.id).length}
            isLiked={data.likedPostIds.includes(post.id)}
            isSaved={data.savedPostIds.includes(post.id)}
            isFollowing={data.followingUserIds.includes(post.authorId)}
            isOwnPost={post.authorId === currentUser.id}
            onOpenPost={openPost}
            onOpenAuthor={openAuthor}
            onToggleLike={handleLike}
            onToggleSave={handleSave}
            onFollow={handleFollow}
          />
        );
      }}
      ListEmptyComponent={
        <StateMessage
          icon="images-outline"
          title="No photos yet"
          message="Be the first to share something."
          actionLabel="Share a photo"
          onAction={() => router.push('/post/new')}
        />
      }
      ListFooterComponent={posts.length > 0 ? <Text style={styles.footer}>You are all caught up</Text> : undefined}
      contentContainerStyle={styles.content}
    />
  );
}

const styles = StyleSheet.create({
  content: {
    paddingBottom: spacing.xxl,
  },
  footer: {
    color: colors.textMuted,
    fontSize: fontSize.small,
    textAlign: 'center',
    paddingVertical: spacing.xl,
  },
});
