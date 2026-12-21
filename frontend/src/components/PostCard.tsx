import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, fontSize, radius, spacing } from '@/constants/theme';
import { Post, User } from '@/types/models';
import { formatCount } from '@/utils/feed';
import { getReachableImageUri } from '@/api/client';

type PostCardProps = {
  post: Post;
  author: User | undefined;
  likeCount: number;
  isLiked: boolean;
  onPress: (postId: string) => void;
  onToggleLike: (postId: string) => void;
};

// One photo tile in a grid. It gets all its data and actions through props,
// so the Feed, Saved and Profile screens can all reuse it.
export default function PostCard({ post, author, likeCount, isLiked, onPress, onToggleLike }: PostCardProps) {
  // The photo and the like button are two separate buttons side by side,
  // because a button inside another button does not work on every platform.
  return (
    <View style={styles.card}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${post.title} by ${author?.name ?? 'unknown'}`}
        onPress={() => onPress(post.id)}
        style={({ pressed }) => pressed && styles.pressed}>
        <Image
          source={{ uri: getReachableImageUri(post.imageUri) }}
          style={[styles.image, { aspectRatio: post.aspectRatio }]}
          contentFit="cover"
          transition={200}
        />
      </Pressable>
      <View style={styles.info}>
        <Pressable accessibilityRole="button" accessibilityLabel={`Open ${post.title}`} onPress={() => onPress(post.id)} style={styles.text}>
          <Text style={styles.title} numberOfLines={1}>
            {post.title}
          </Text>
          <Text style={styles.author} numberOfLines={1}>
            {author?.name ?? 'Unknown'}
          </Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={isLiked ? 'Unlike' : 'Like'}
          accessibilityState={{ selected: isLiked }}
          hitSlop={8}
          onPress={() => onToggleLike(post.id)}
          style={styles.like}>
          <Ionicons name={isLiked ? 'heart' : 'heart-outline'} size={16} color={isLiked ? colors.danger : colors.textMuted} />
          <Text style={styles.likeCount}>{formatCount(likeCount)}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.md,
    overflow: 'hidden',
    backgroundColor: colors.surface,
    // A thin border so the card stands out from the black background.
    borderWidth: 1,
    borderColor: colors.border,
  },
  pressed: {
    opacity: 0.85,
  },
  image: {
    width: '100%',
    backgroundColor: colors.surfaceRaised,
  },
  info: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    padding: spacing.sm,
  },
  text: {
    flex: 1,
  },
  title: {
    color: colors.text,
    fontSize: fontSize.small,
    fontWeight: '600',
  },
  author: {
    color: colors.textMuted,
    fontSize: fontSize.caption,
    marginTop: 2,
  },
  like: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  likeCount: {
    color: colors.textMuted,
    fontSize: fontSize.caption,
  },
});
