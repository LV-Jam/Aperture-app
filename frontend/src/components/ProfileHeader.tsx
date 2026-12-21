import { StyleSheet, Text, View } from 'react-native';

import Avatar from '@/components/Avatar';
import Button from '@/components/Button';
import { colors, fontSize, radius, spacing } from '@/constants/theme';
import { User } from '@/types/models';
import { formatCount } from '@/utils/feed';

type ProfileHeaderProps = {
  user: User;
  postCount: number;
  followerCount: number;
  followingCount?: number;
  isOwnProfile: boolean;
  isFollowing?: boolean;
  onToggleFollow?: () => void;
};

// Top of a profile. Shows a Follow button on other photographers' profiles.
export default function ProfileHeader({
  user,
  postCount,
  followerCount,
  followingCount,
  isOwnProfile,
  isFollowing,
  onToggleFollow,
}: ProfileHeaderProps) {
  const cameraModels = [...new Map(user.gearCameras
    .map((item) => item.cameraModel.trim())
    .filter(Boolean)
    .map((model) => [model.normalize('NFKC').toLocaleLowerCase(), model])).values()];
  const lensIds = [...new Map(user.gearLenses
    .map((lens) => lens.trim())
    .filter(Boolean)
    .map((lens) => [lens.normalize('NFKC').toLocaleLowerCase(), lens])).values()];

  return (
    <View style={styles.header}>
      <View style={styles.top}>
        <Avatar user={user} size={72} />
        <View style={styles.identity}>
          <Text style={styles.name}>{user.name}</Text>
          <Text style={styles.handle}>@{user.handle}</Text>
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{user.level}</Text>
          </View>
        </View>
      </View>

      <Text style={styles.bio}>{user.bio}</Text>
      {cameraModels.length > 0 ? (
        <Text style={styles.gear}>Cameras: {cameraModels.join(' · ')}</Text>
      ) : null}
      {lensIds.length > 0 ? (
        <Text style={styles.gear}>Lenses: {lensIds.join(' · ')}</Text>
      ) : null}
      {cameraModels.length === 0 && lensIds.length === 0 && user.gear
        ? <Text style={styles.gear}>Cameras: {user.gear}</Text>
        : null}

      <View style={styles.stats}>
        <Stat value={postCount} label={postCount === 1 ? 'Post' : 'Posts'} />
        <Stat value={followerCount} label="Followers" />
        {followingCount !== undefined && <Stat value={followingCount} label="Following" />}
      </View>

      {!isOwnProfile && onToggleFollow && (
        <Button
          label={isFollowing ? 'Following' : 'Follow'}
          icon={isFollowing ? 'checkmark' : 'person-add-outline'}
          variant={isFollowing ? 'secondary' : 'primary'}
          onPress={onToggleFollow}
        />
      )}
    </View>
  );
}

function Stat({ value, label }: { value: number; label: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statValue}>{formatCount(value)}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    padding: spacing.lg,
    gap: spacing.md,
  },
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
  },
  identity: {
    flex: 1,
    gap: 2,
  },
  name: {
    color: colors.text,
    fontSize: fontSize.title,
    fontWeight: '700',
  },
  handle: {
    color: colors.textMuted,
    fontSize: fontSize.small,
  },
  badge: {
    alignSelf: 'flex-start',
    marginTop: spacing.xs,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceRaised,
  },
  badgeText: {
    color: colors.accent,
    fontSize: fontSize.caption,
    fontWeight: '600',
  },
  bio: {
    color: colors.text,
    fontSize: fontSize.small,
    lineHeight: 20,
  },
  gear: {
    color: colors.textMuted,
    fontSize: fontSize.small,
  },
  stats: {
    flexDirection: 'row',
    paddingVertical: spacing.md,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: colors.border,
  },
  stat: {
    flex: 1,
    alignItems: 'center',
  },
  statValue: {
    color: colors.text,
    fontSize: fontSize.title,
    fontWeight: '700',
  },
  statLabel: {
    color: colors.textMuted,
    fontSize: fontSize.caption,
  },
});
