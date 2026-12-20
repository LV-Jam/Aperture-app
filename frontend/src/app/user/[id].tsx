import { Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';

import PhotoGrid from '@/components/PhotoGrid';
import ProfileHeader from '@/components/ProfileHeader';
import StateMessage from '@/components/StateMessage';
import { useApp } from '@/context/AppContext';
import { useToast } from '@/context/ToastContext';
import { goBack } from '@/utils/navigation';

// Another photographer's profile.
export default function UserProfileScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { getUser, getFollowerCount, toggleFollow, loadUser, loadUserPosts, isFollowing, getActionError } = useApp();
  const { showToast } = useToast();

  const [user, setUser] = useState(getUser(id));
  const [posts, setPosts] = useState<import('@/types/models').Post[]>([]);
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    Promise.all([loadUser(id), loadUserPosts(id)])
      .then(([profile, items]) => { if (active) { setUser(profile); setPosts(items); } })
      .catch((issue) => { if (active) setError(issue instanceof Error ? issue.message : 'Could not load this profile.'); });
    return () => { active = false; };
  }, [id, loadUser, loadUserPosts]);

  if (!user) {
    return (
      <StateMessage
        icon="person-outline"
        title="Photographer not found"
        actionLabel="Go back"
        onAction={goBack}
      />
    );
  }

  const following = isFollowing(user.id);

  async function handleFollow() {
    const saved = await toggleFollow(user!.id);
    if (!saved) showToast(getActionError(), 'error');
    else {
      setUser((current) => current ? {
        ...current,
        isFollowing: !following,
        followerCount: Math.max(0, current.followerCount + (following ? -1 : 1)),
      } : current);
      showToast(following ? `Unfollowed ${user!.name}` : `Following ${user!.name}`);
    }
  }

  if (error) return <StateMessage icon="cloud-offline-outline" title="Could not load profile" message={error} actionLabel="Go back" onAction={goBack} />;
  return (
    <>
      <Stack.Screen options={{ title: user.name }} />
      <PhotoGrid
        posts={posts}
        header={
          <ProfileHeader
            user={user}
            postCount={posts.length}
            followerCount={getFollowerCount(user)}
            isOwnProfile={false}
            isFollowing={following}
            onToggleFollow={handleFollow}
          />
        }
        emptyState={<StateMessage icon="images-outline" title={`${user.name} has not posted yet`} />}
      />
    </>
  );
}
