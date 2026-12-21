import { useLocalSearchParams } from 'expo-router';

import PostForm from '@/components/PostForm';
import StateMessage from '@/components/StateMessage';
import { useApp } from '@/context/AppContext';
import { useToast } from '@/context/ToastContext';
import { PostValues } from '@/schemas/postSchema';
import { goBack } from '@/utils/navigation';

export default function EditPostScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { currentUser, getPost, updatePost, getActionError } = useApp();
  const { showToast } = useToast();

  const post = getPost(id);

  // Only the author can edit a post.
  if (!post || post.authorId !== currentUser.id) {
    return (
      <StateMessage
        icon="lock-closed-outline"
        title="You cannot edit this photo"
        message="It may have been deleted, or it belongs to someone else."
        actionLabel="Go back"
        onAction={goBack}
      />
    );
  }

  async function handleSubmit(values: PostValues, aspectRatio: number, rotation: number) {
    const saved = await updatePost(id, values, aspectRatio, rotation);
    if (!saved) return false;
    goBack();
    showToast('Changes saved');
    return true;
  }

  return (
    <PostForm
      initialValues={{
        imageUri: post.imageUri,
        imageAssetId: post.imageAssetId ?? undefined,
        title: post.title,
        description: post.description,
        category: post.category,
        cameraMake: post.captureMetadata?.cameraMake ?? '',
        cameraModel: post.captureMetadata?.cameraModel ?? '',
        lensMake: post.captureMetadata?.lensMake ?? '',
        lensModel: post.captureMetadata?.lensModel ?? '',
      }}
      initialAspectRatio={post.rotation && post.rotation % 180 !== 0 ? 1 / post.aspectRatio : post.aspectRatio}
      initialRotation={post.rotation ?? 0}
      initialVerifiedMetadata={post.verifiedMetadata}
      submitLabel="Save"
      onSubmit={handleSubmit}
      onCancel={goBack}
      getSubmitError={getActionError}
    />
  );
}
