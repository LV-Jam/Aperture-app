import { Image } from 'expo-image';
import { StyleSheet, Text, View } from 'react-native';

import { colors } from '@/constants/theme';
import { User } from '@/types/models';
import { getReachableImageUri } from '@/api/client';

type AvatarProps = {
  user: User;
  size?: number;
  ring?: boolean; // yellow outline, e.g. for the selected profile tab
};

// The user's profile photo, or a coloured circle with their initials when they have none.
export default function Avatar({ user, size = 36, ring }: AvatarProps) {
  const initials = user.name
    .split(' ')
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const circle = { width: size, height: size, borderRadius: size / 2 };

  return (
    <View
      accessibilityLabel={`${user.name}'s profile photo`}
      style={[styles.circle, circle, { backgroundColor: user.avatarColor }, ring && styles.ring]}>
      {user.avatarUri ? (
        <Image source={{ uri: getReachableImageUri(user.avatarUri) }} style={circle} contentFit="cover" transition={150} />
      ) : (
        <Text style={[styles.initials, { fontSize: size * 0.38 }]}>{initials}</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  circle: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  ring: {
    borderWidth: 2,
    borderColor: colors.accent,
  },
  initials: {
    color: '#000000',
    fontWeight: '700',
  },
});
