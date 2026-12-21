import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import Avatar from "@/components/Avatar"
import { colors, fontSize, spacing } from '@/constants/theme';
import { Post, User } from '@/types/models';
import { formatCount, timeAgo } from '@/utils/feed';
import { getReachableImageUri } from '@/api/client';

type FeedPostProps = {
  post: Post;
  author: User;
  likeCount: number;
  commentCount: number;
  isLiked: boolean;
  isSaved: boolean;
  isFollowing: boolean;
  isOwnPost: boolean;
  onOpenPost: (postId: string) => void;
  onOpenAuthor: (userId: string) => void;
  onToggleLike: (postId: string) => void;
  onToggleSave: (postId: string) => void;
  onFollow: (userId: string) => void;
};

// Very tall photos are cropped to 4:5 in the feed, like most photo apps.
const TALLEST_ASPECT_RATIO = 0.8;

// One full-width post in the home feed: author, photo, actions and caption.
// All data and actions come in through props, so the feed screen stays in charge of state.
export default function FeedPost({
  post,
  author,
  likeCount,
  commentCount,
  isLiked,
  isSaved,
  isFollowing,
  isOwnPost,
  onOpenPost,
  onOpenAuthor,
  onToggleLike,
  onToggleSave,
  onFollow,
}: FeedPostProps) {
  const isSuggested = !isFollowing && !isOwnPost;

  return (
    <View style={styles.post}>
      {/* Author row */}
      <View style={styles.authorRow}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Open ${author.name}'s profile`}
          onPress={() => onOpenAuthor(author.id)}
          style={styles.author}>
          <Avatar user={author} size={36} />
          <View style={styles.authorText}>
            <Text style={styles.authorName} numberOfLines={1}>
              {author.handle}
            </Text>
            <Text style={styles.muted} numberOfLines={1}>
              {isSuggested ? 'Suggested for you' : `${post.category} · ${author.level}`}
            </Text>
          </View>
        </Pressable>
        {isSuggested && (
          <Pressable accessibilityRole="button" accessibilityLabel={`Follow ${author.name}`} hitSlop={8} onPress={() => onFollow(author.id)}>
            <Text style={styles.follow}>Follow</Text>
          </Pressable>
        )}
      </View>

      {/* Photo */}
      <Pressable accessibilityRole="button" accessibilityLabel={`Open ${post.title}`} onPress={() => onOpenPost(post.id)}>
        <Image
          source={{ uri: getReachableImageUri(post.imageUri) }}
          style={[styles.image, { aspectRatio: Math.max(post.aspectRatio, TALLEST_ASPECT_RATIO) }]}
          contentFit="cover"
          transition={200}
        />
      </Pressable>

      {/* Actions */}
      <View style={styles.actions}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={isLiked ? 'Unlike' : 'Like'}
          accessibilityState={{ selected: isLiked }}
          hitSlop={8}
          onPress={() => onToggleLike(post.id)}>
          <Ionicons name={isLiked ? 'heart' : 'heart-outline'} size={26} color={isLiked ? colors.danger : colors.text} />
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="Comments" hitSlop={8} onPress={() => onOpenPost(post.id)}>
          <Ionicons name="chatbubble-outline" size={24} color={colors.text} />
        </Pressable>
        <View style={styles.spacer} />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={isSaved ? 'Remove from saved' : 'Save'}
          accessibilityState={{ selected: isSaved }}
          hitSlop={8}
          onPress={() => onToggleSave(post.id)}>
          <Ionicons name={isSaved ? 'bookmark' : 'bookmark-outline'} size={24} color={isSaved ? colors.accent : colors.text} />
        </Pressable>
      </View>

      {/* Caption */}
      <View style={styles.caption}>
        <Text style={styles.likes}>
          {formatCount(likeCount)} {likeCount === 1 ? 'like' : 'likes'}
        </Text>
        <Text style={styles.title}>{post.title}</Text>
        {post.description ? (
          <Text style={styles.description} numberOfLines={2}>
            {post.description}
          </Text>
        ) : null}
        {commentCount > 0 && (
          <Pressable accessibilityRole="button" onPress={() => onOpenPost(post.id)}>
            <Text style={styles.muted}>
              {commentCount === 1 ? 'View 1 comment' : `View all ${commentCount} comments`}
            </Text>
          </Pressable>
        )}
        <Text style={styles.time}>{timeAgo(post.createdAt)}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  post: {
    paddingBottom: spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  authorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  author: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  authorText: {
    flex: 1,
  },
  authorName: {
    color: colors.text,
    fontSize: fontSize.small,
    fontWeight: '700',
  },
  follow: {
    color: colors.accent,
    fontSize: fontSize.small,
    fontWeight: '700',
  },
  image: {
    width: '100%',
    backgroundColor: colors.surfaceRaised,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.md,
  },
  spacer: {
    flex: 1,
  },
  caption: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    gap: spacing.xs,
  },
  likes: {
    color: colors.text,
    fontSize: fontSize.small,
    fontWeight: '700',
  },
  title: {
    color: colors.text,
    fontSize: fontSize.body,
    fontWeight: '600',
  },
  description: {
    color: colors.text,
    fontSize: fontSize.small,
    lineHeight: 20,
  },
  muted: {
    color: colors.textMuted,
    fontSize: fontSize.small,
  },
  time: {
    color: colors.textMuted,
    fontSize: fontSize.caption,
  },
});
