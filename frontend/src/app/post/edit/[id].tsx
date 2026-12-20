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

  async function handleSubmit(values: PostValues, aspectRatio: number) {
    const saved = await updatePost(id, values, aspectRatio);
    if (!saved) return false;
    goBack();
    showToast('Changes saved');
    return true;
  }

  return (
    <PostForm
      initialValues={{
        imageUri: post.imageUri,
        title: post.title,
        description: post.description,
        category: post.category,
        camera: post.camera,
      }}
      initialAspectRatio={post.aspectRatio}
      submitLabel="Save"
      onSubmit={handleSubmit}
      onCancel={goBack}
      getSubmitError={getActionError}
    />
  );
}
