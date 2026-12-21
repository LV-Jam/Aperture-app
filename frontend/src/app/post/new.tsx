import { router } from 'expo-router';

import PostForm from '@/components/PostForm';
import { useApp } from '@/context/AppContext';
import { useToast } from '@/context/ToastContext';
import { PostValues } from '@/schemas/postSchema';
import { goBack } from '@/utils/navigation';

export default function NewPostScreen() {
  const { addPost, getActionError } = useApp();
  const { showToast } = useToast();

  async function handleSubmit(values: PostValues, aspectRatio: number, rotation: number) {
    const post = await addPost(values, aspectRatio, rotation);
    if (!post) return false;

    // Replace the form with the new post, so Back returns to where the user started.
    router.replace({ pathname: '/post/[id]', params: { id: post.id } });
    showToast('Photo shared');
    return true;
  }

  return <PostForm submitLabel="Share" onSubmit={handleSubmit} onCancel={goBack} getSubmitError={getActionError} />;
}
