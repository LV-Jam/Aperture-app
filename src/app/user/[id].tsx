import { Stack, useLocalSearchParams } from 'expo-router';

import { PhotoGrid } from '@/components/PhotoGrid';
import { ProfileHeader } from '@/components/ProfileHeader';
import { StateMessage } from '@/components/StateMessage';
import { useApp } from '@/context/AppContext';
import { useToast } from '@/context/ToastContext';
import { goBack } from '@/utils/navigation';

// Another photographer's profile.
export default function UserProfileScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, getUser, getFollowerCount, toggleFollow } = useApp();
  const { showToast } = useToast();

  const user = getUser(id);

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

  const posts = data.posts
    .filter((post) => post.authorId === user.id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const isFollowing = data.followingUserIds.includes(user.id);

  async function handleFollow() {
    const saved = await toggleFollow(user!.id);
    if (!saved) showToast('Could not update who you follow.', 'error');
    else showToast(isFollowing ? `Unfollowed ${user!.name}` : `Following ${user!.name}`);
  }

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
            isFollowing={isFollowing}
            onToggleFollow={handleFollow}
          />
        }
        emptyState={<StateMessage icon="images-outline" title={`${user.name} has not posted yet`} />}
      />
    </>
  );
}
