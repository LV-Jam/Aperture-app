import { router } from 'expo-router';
import { ReactElement } from 'react';
import { Animated, RefreshControl, ScrollViewProps, StyleSheet, View } from 'react-native';

import PostCard from '@/components/PostCard';
import { colors, spacing } from '@/constants/theme';
import { useApp } from '@/context/AppContext';
import { useToast } from '@/context/ToastContext';
import { Post } from '@/types/models';

type PhotoGridProps = {
  posts: Post[];
  header?: ReactElement; // scrolls together with the photos
  emptyState?: ReactElement; // shown when there are no posts
  onScroll?: ScrollViewProps['onScroll']; // lets a screen react to scrolling
  refreshing?: boolean;
  onRefresh?: () => void;
  topInset?: number; // empty space above the content, e.g. for a floating search bar
};

// Splits posts into two columns, always adding to the shorter column,
// so photos of different shapes fit together (a "masonry" layout).
function splitIntoColumns(posts: Post[]) {
  const left: Post[] = [];
  const right: Post[] = [];
  let leftHeight = 0;
  let rightHeight = 0;

  for (const post of posts) {
    const height = 1 / post.aspectRatio; // relative height at the same width
    if (leftHeight <= rightHeight) {
      left.push(post);
      leftHeight += height;
    } else {
      right.push(post);
      rightHeight += height;
    }
  }
  return [left, right];
}

export default function PhotoGrid({
  posts,
  header,
  emptyState,
  onScroll,
  refreshing = false,
  onRefresh,
  topInset = 0,
}: PhotoGridProps) {
  const { data, getUser, getLikeCount, toggleLike, getActionError } = useApp();
  const { showToast } = useToast();

  function openPost(postId: string) {
    router.push({ pathname: '/post/[id]', params: { id: postId } });
  }

  async function handleToggleLike(postId: string) {
    const saved = await toggleLike(postId);
    if (!saved) showToast(getActionError(), 'error');
  }

  const livePosts = posts.map((post) => data.posts.find((item) => item.id === post.id) ?? post);
  const columns = splitIntoColumns(livePosts);

  return (
    <Animated.ScrollView
      contentContainerStyle={[styles.content, { paddingTop: topInset }]}
      keyboardShouldPersistTaps="handled"
      onScroll={onScroll}
      scrollEventThrottle={16}
      refreshControl={
        onRefresh ? (
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.accent}
            colors={[colors.accent]}
          />
        ) : undefined
      }>
      {header}
      {livePosts.length === 0 ? (
        emptyState
      ) : (
        <View style={styles.columns}>
          {columns.map((column, index) => (
            <View key={index} style={styles.column}>
              {column.map((post) => (
                <PostCard
                  key={post.id}
                  post={post}
                  author={getUser(post.authorId)}
                  likeCount={getLikeCount(post)}
                  isLiked={!!post.isLiked || data.likedPostIds.includes(post.id)}
                  onPress={openPost}
                  onToggleLike={handleToggleLike}
                />
              ))}
            </View>
          ))}
        </View>
      )}
    </Animated.ScrollView>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingBottom: spacing.xxl * 2,
  },
  columns: {
    flexDirection: 'row',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
  },
  column: {
    flex: 1,
    gap: spacing.sm,
  },
});
