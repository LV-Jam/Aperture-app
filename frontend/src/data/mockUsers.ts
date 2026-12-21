import { User } from '@/types/models';

function avatar(id: number) {
  return `https://picsum.photos/id/${id}/300/300`;
}

// The logged-in user is 'u-me'. Everyone else is simulated.
export const CURRENT_USER_ID = 'u-me';

export const MOCK_USERS: User[] = [
  {
    id: 'u-me',
    name: 'Demo Account',
    handle: 'demo.account',
    avatarColor: '#FFE100', // no photo, so the avatar shows initials until one is added in Settings
    bio: 'Learning to see light. Phone first, mirrorless when I can.',
    level: 'Learner',
    gear: 'Pixel 9 · Fujifilm X-T30',
    gearCameras: [],
    gearLenses: [],
    followerCount: 48,
  },
  {
    id: 'u-lena',
    name: 'Lena Fischer',
    handle: 'lenaframes',
    avatarColor: '#6C8EF5',
    avatarUri: avatar(64),
    bio: 'Mountains, fog and long walks. Landscape photographer from Bavaria.',
    level: 'Pro',
    gear: 'Nikon Z7 II',
    gearCameras: [],
    gearLenses: [],
    followerCount: 12400,
  },
  {
    id: 'u-omar',
    name: 'Omar Haddad',
    handle: 'omar.streets',
    avatarColor: '#34C77B',
    avatarUri: avatar(91),
    bio: 'City lines, strangers and shadows.',
    level: 'Hobbyist',
    gear: 'Ricoh GR III',
    gearCameras: [],
    gearLenses: [],
    followerCount: 3150,
  },
  {
    id: 'u-mei',
    name: 'Mei Tanaka',
    handle: 'meiportraits',
    avatarColor: '#E36FA8',
    avatarUri: avatar(823),
    bio: 'Portraits in natural light. Happy to give feedback on yours.',
    level: 'Pro',
    gear: 'Sony A7 IV',
    gearCameras: [],
    gearLenses: [],
    followerCount: 8900,
  },
  {
    id: 'u-jonas',
    name: 'Jonas Berg',
    handle: 'jonaswild',
    avatarColor: '#4FC3C8',
    avatarUri: avatar(669),
    bio: 'Wildlife and patience. Mostly patience.',
    level: 'Hobbyist',
    gear: 'Canon R7 · 100-500mm',
    gearCameras: [],
    gearLenses: [],
    followerCount: 2210,
  },
  {
    id: 'u-ava',
    name: 'Ava Brooks',
    handle: 'ava.after.dark',
    avatarColor: '#9B6CF5',
    avatarUri: avatar(628),
    bio: 'Night skies and city lights. Shooting on my phone for now.',
    level: 'Learner',
    gear: 'iPhone 16 Pro',
    gearCameras: [],
    gearLenses: [],
    followerCount: 640,
  },
];
