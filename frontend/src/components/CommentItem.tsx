import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import Avatar from "@/components/Avatar"
import { colors, fontSize, spacing } from '@/constants/theme';
import { Comment, User } from '@/types/models';
import { timeAgo } from '@/utils/feed';

type CommentItemProps = {
  comment: Comment;
  author: User;
  onPressAuthor: (userId: string) => void;
  onDelete?: (commentId: string) => void;
};

export default function CommentItem({ comment, author, onPressAuthor, onDelete }: CommentItemProps) {
  return (
    <View style={styles.row}>
      <Pressable accessibilityRole="button" accessibilityLabel={`Open ${author.name}'s profile`} onPress={() => onPressAuthor(author.id)}>
        <Avatar user={author} size={32} />
      </Pressable>
      <View style={styles.body}>
        <Text style={styles.meta}>
          <Text style={styles.name}>{author.name}</Text>
          {'  '}
          {timeAgo(comment.createdAt)}
        </Text>
        <Text style={styles.text}>{comment.text}</Text>
      </View>
      {onDelete ? (
        <Pressable accessibilityRole="button" accessibilityLabel="Delete comment" hitSlop={8} onPress={() => onDelete(comment.id)}>
          <Ionicons name="trash-outline" size={18} color={colors.textMuted} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  body: {
    flex: 1,
    gap: 2,
  },
  meta: {
    color: colors.textMuted,
    fontSize: fontSize.caption,
  },
  name: {
    color: colors.text,
    fontWeight: '600',
  },
  text: {
    color: colors.text,
    fontSize: fontSize.small,
    lineHeight: 20,
  },
});
