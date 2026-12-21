import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import Avatar from '@/components/Avatar';
import Button from '@/components/Button';
import CommentItem from '@/components/CommentItem';
import { CaptureMetadataSummary } from '@/components/EquipmentFields';
import PhotoOptionsMenu from '@/components/PhotoOptionsMenu';
import StateMessage from '@/components/StateMessage';
import TextField from '@/components/TextField';
import { colors, fontSize, radius, spacing } from '@/constants/theme';
import { useApp } from '@/context/AppContext';
import { useToast } from '@/context/ToastContext';
import { getFieldErrors } from '@/schemas/fieldErrors';
import { commentSchema } from '@/schemas/postSchema';
import { confirmAction } from '@/utils/confirm';
import { formatCount, timeAgo } from '@/utils/feed';
import { goBack } from '@/utils/navigation';
import { getReachableImageUri } from '@/api/client';

export default function PostDetailsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, currentUser, getPost, getUser, getLikeCount, toggleLike, toggleSave, toggleFollow, deletePost, addComment,
    deleteComment, loadPost, loadComments, isFollowing, getActionError, downloadPost } =
    useApp();
  const { showToast } = useToast();

  const [commentText, setCommentText] = useState('');
  const [commentError, setCommentError] = useState<string | undefined>();
  const [posting, setPosting] = useState(false);
  const [detailLoaded, setDetailLoaded] = useState(false);
  const [detailError, setDetailError] = useState('');
  const [downloading, setDownloading] = useState(false);
  useEffect(() => {
    let active = true;
    Promise.all([loadPost(id), loadComments(id)])
      .then(() => { if (active) setDetailLoaded(true); })
      .catch((error) => { if (active) { setDetailError(error instanceof Error ? error.message : 'Could not load this photo.'); setDetailLoaded(true); } });
    return () => { active = false; };
  }, [id, loadPost, loadComments]);

  const post = getPost(id);

  if (!post) {
    if (!detailLoaded) return <StateMessage loading title="Loading photo…" />;
    if (detailError) return <StateMessage icon="cloud-offline-outline" title="Could not load photo" message={detailError} actionLabel="Go back" onAction={goBack} />;
    return (
      <StateMessage
        icon="image-outline"
        title="Photo not found"
        message="It may have been deleted."
        actionLabel="Go back"
        onAction={goBack}
      />
    );
  }

  const author = getUser(post.authorId);
  const isOwner = post.authorId === currentUser.id;
  const isLiked = !!post.isLiked || data.likedPostIds.includes(post.id);
  const isSaved = !!post.isSaved || data.savedPostIds.includes(post.id);
  const followingAuthor = isFollowing(post.authorId);
  const comments = data.comments.filter((comment) => comment.postId === post.id);

  async function handleLike() {
    if (!(await toggleLike(post!.id))) showToast(getActionError(), 'error');
  }

  async function handleSave() {
    const saved = await toggleSave(post!.id);
    if (!saved) showToast(getActionError(), 'error');
    else showToast(isSaved ? 'Removed from Saved' : 'Added to Saved');
  }

  async function handleFollow() {
    const saved = await toggleFollow(post!.authorId);
    if (!saved) showToast('Could not update who you follow.', 'error');
    else showToast(followingAuthor ? `Unfollowed ${author?.name}` : `Following ${author?.name}`);
  }

  async function handleDownload() {
    setDownloading(true);
    const saved = await downloadPost(post!.id);
    setDownloading(false);
    showToast(saved ? 'Photo saved to your library.' : getActionError(), saved ? 'success' : 'error');
  }

  function openProfile(userId: string) {
    if (userId === currentUser.id) router.navigate('/profile');
    else router.push({ pathname: '/user/[id]', params: { id: userId } });
  }

  function handleDelete() {
    confirmAction({
      title: 'Delete this photo?',
      message: `"${post!.title}" and its comments will be removed. This cannot be undone.`,
      confirmLabel: 'Delete',
      destructive: true,
      onConfirm: async () => {
        const deleted = await deletePost(post!.id);
        if (deleted) {
          goBack();
          showToast('Photo deleted');
        } else {
          showToast(getActionError(), 'error');
        }
      },
    });
  }

  async function handleAddComment() {
    const result = commentSchema.safeParse({ text: commentText });
    if (!result.success) {
      setCommentError(getFieldErrors(result.error).text);
      return;
    }
    setCommentError(undefined);
    setPosting(true);
    const saved = await addComment(post!.id, result.data.text);
    setPosting(false);
    if (saved) {
      setCommentText('');
      showToast('Comment posted');
    } else {
      showToast(getActionError(), 'error');
    }
  }

  function handleDeleteComment(commentId: string) {
    confirmAction({
      title: 'Delete this comment?',
      message: 'This comment will be removed.',
      confirmLabel: 'Delete',
      destructive: true,
      onConfirm: async () => {
        if (!(await deleteComment(post!.id, commentId))) showToast(getActionError(), 'error');
      },
    });
  }

  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : 'height'} keyboardVerticalOffset={90}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Image
          source={{ uri: getReachableImageUri(post.imageUri) }}
          style={[styles.image, { aspectRatio: post.aspectRatio }]}
          contentFit="contain"
          transition={200}
          accessibilityLabel={post.title}
        />

        <View style={styles.body}>
          {/* Author */}
          {author && (
            <View style={styles.authorRow}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Open ${author.name}'s profile`}
                onPress={() => openProfile(author.id)}
                style={styles.author}>
                <Avatar user={author} size={40} />
                <View>
                  <Text style={styles.authorName}>{author.name}</Text>
                  <Text style={styles.muted}>
                    {author.level} · {timeAgo(post.createdAt)}
                  </Text>
                </View>
              </Pressable>
              {!isOwner && (
                <Button
                  small
                  label={followingAuthor ? 'Following' : 'Follow'}
                  variant={followingAuthor ? 'secondary' : 'primary'}
                  onPress={handleFollow}
                />
              )}
              <PhotoOptionsMenu loading={downloading} onDownload={handleDownload} />
            </View>
          )}

          {/* Like and save */}
          <View style={styles.actions}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={isLiked ? 'Unlike' : 'Like'}
              accessibilityState={{ selected: isLiked }}
              onPress={handleLike}
              style={styles.action}>
              <Ionicons name={isLiked ? 'heart' : 'heart-outline'} size={26} color={isLiked ? colors.danger : colors.text} />
              <Text style={styles.actionText}>{formatCount(getLikeCount(post))}</Text>
            </Pressable>
            <View style={styles.action}>
              <Ionicons name="chatbubble-outline" size={24} color={colors.text} />
              <Text style={styles.actionText}>{post.commentCount ?? comments.length}</Text>
            </View>
            <View style={styles.spacer} />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={isSaved ? 'Remove from saved' : 'Save'}
              accessibilityState={{ selected: isSaved }}
              onPress={handleSave}
              style={styles.action}>
              <Ionicons name={isSaved ? 'bookmark' : 'bookmark-outline'} size={24} color={isSaved ? colors.accent : colors.text} />
            </Pressable>
          </View>

          {/* Text */}
          <Text style={styles.title}>{post.title}</Text>
          {post.description ? <Text style={styles.description}>{post.description}</Text> : null}
          <CaptureMetadataSummary metadata={post.captureMetadata ?? {}} verified={false} />
          <View style={styles.tags}>
            <View style={styles.tag}>
              <Text style={styles.tagText}>{post.category}</Text>
            </View>
          </View>

          {/* Owner actions */}
          {isOwner && (
            <View style={styles.ownerActions}>
              <View style={styles.ownerAction}>
                <Button
                  label="Edit"
                  icon="create-outline"
                  variant="secondary"
                  onPress={() => router.push({ pathname: '/post/edit/[id]', params: { id: post.id } })}
                />
              </View>
              <View style={styles.ownerAction}>
                <Button label="Delete" icon="trash-outline" variant="danger" onPress={handleDelete} />
              </View>
            </View>
          )}

          {/* Comments */}
          <View style={styles.comments}>
            <Text style={styles.sectionTitle}>Feedback</Text>
            {comments.length === 0 ? (
              <Text style={styles.muted}>No comments yet. Be the first to give feedback.</Text>
            ) : (
              comments.map((comment) => {
                const commentAuthor = getUser(comment.authorId);
                return commentAuthor ? (
                  <CommentItem key={comment.id} comment={comment} author={commentAuthor} onPressAuthor={openProfile}
                    onDelete={comment.authorId === currentUser.id ? handleDeleteComment : undefined} />
                ) : null;
              })
            )}

            <TextField
              label="Add a comment"
              value={commentText}
              onChangeText={(text) => {
                setCommentText(text);
                if (commentError) setCommentError(undefined);
              }}
              placeholder="Share helpful, kind feedback…"
              multiline
              maxLength={300}
              error={commentError}
              style={styles.commentInput}
            />
            <Button label="Post comment" icon="send" small onPress={handleAddComment} loading={posting} />
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    paddingBottom: spacing.xxl * 2,
  },
  image: {
    width: '100%',
    maxHeight: 560,
    backgroundColor: colors.surface,
  },
  body: {
    padding: spacing.lg,
    gap: spacing.md,
  },
  authorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  author: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    flex: 1,
  },
  authorName: {
    color: colors.text,
    fontSize: fontSize.body,
    fontWeight: '600',
  },
  muted: {
    color: colors.textMuted,
    fontSize: fontSize.small,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
    paddingVertical: spacing.xs,
  },
  action: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    minHeight: 44,
  },
  actionText: {
    color: colors.text,
    fontSize: fontSize.body,
    fontWeight: '600',
  },
  spacer: {
    flex: 1,
  },
  title: {
    color: colors.text,
    fontSize: fontSize.heading,
    fontWeight: '700',
  },
  description: {
    color: colors.text,
    fontSize: fontSize.body,
    lineHeight: 24,
  },
  tags: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  tag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
  },
  tagText: {
    color: colors.textMuted,
    fontSize: fontSize.caption,
  },
  ownerActions: {
    flexDirection: 'row',
    gap: spacing.md,
    marginTop: spacing.sm,
  },
  ownerAction: {
    flex: 1,
  },
  comments: {
    marginTop: spacing.lg,
    paddingTop: spacing.lg,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    gap: spacing.lg,
  },
  sectionTitle: {
    color: colors.text,
    fontSize: fontSize.title,
    fontWeight: '700',
  },
  commentInput: {
    minHeight: 80,
  },
});
