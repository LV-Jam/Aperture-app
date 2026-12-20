import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { FlatList, StyleSheet, Text } from 'react-native';

import FeedPost from '@/components/FeedPost';
import StateMessage from '@/components/StateMessage';
import { colors, fontSize, spacing } from '@/constants/theme';
import { useApp } from '@/context/AppContext';
import { useToast } from '@/context/ToastContext';

// Home feed: one photo at a time, people you follow mixed with suggested posts.
export default function HomeFeedScreen() {
  const { data, currentUser, getUser, getLikeCount, toggleLike, toggleSave, toggleFollow, loadPosts, getActionError, isFollowing } = useApp();
  const { showToast } = useToast();
  const [posts, setPosts] = useState(data.posts);

  useFocusEffect(useCallback(() => {
    let active = true;
    loadPosts('All').then((items) => { if (active) setPosts(items); })
      .catch((error) => { if (active) showToast(error instanceof Error ? error.message : 'Could not load the feed.', 'error'); });
    return () => { active = false; };
  }, [loadPosts, showToast]));
  const livePosts = posts.map((post) => data.posts.find((item) => item.id === post.id) ?? post);

  function openPost(postId: string) {
    router.push({ pathname: '/post/[id]', params: { id: postId } });
  }

  function openAuthor(userId: string) {
    if (userId === currentUser.id) router.navigate('/profile');
    else router.push({ pathname: '/user/[id]', params: { id: userId } });
  }

  async function handleLike(postId: string) {
    if (!(await toggleLike(postId))) showToast(getActionError(), 'error');
  }

  async function handleSave(postId: string) {
    const wasSaved = !!data.posts.find((post) => post.id === postId)?.isSaved;
    if (!(await toggleSave(postId))) showToast(getActionError(), 'error');
    else showToast(wasSaved ? 'Removed from Saved' : 'Saved to your profile');
  }

  async function handleFollow(userId: string) {
    const name = getUser(userId)?.name ?? 'them';
    if (!(await toggleFollow(userId))) showToast(getActionError(), 'error');
    else showToast(`Following ${name}`);
  }

  return (
    <FlatList
      data={livePosts}
      keyExtractor={(post) => post.id}
      renderItem={({ item: post }) => {
        const author = getUser(post.authorId);
        if (!author) return null;
        return (
          <FeedPost
            post={post}
            author={author}
            likeCount={getLikeCount(post)}
            commentCount={post.commentCount ?? 0}
            isLiked={!!post.isLiked}
            isSaved={!!post.isSaved}
            isFollowing={isFollowing(post.authorId)}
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
      ListFooterComponent={livePosts.length > 0 ? <Text style={styles.footer}>You are all caught up</Text> : undefined}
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
