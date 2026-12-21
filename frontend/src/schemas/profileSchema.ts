import { z } from 'zod';

export const SKILL_LEVELS = ['Learner', 'Hobbyist', 'Pro'] as const;

export const profileSchema = z.object({
  avatarUri: z.string().optional(), // empty means "use initials"
  name: z
    .string()
    .trim()
    .min(1, { error: 'Enter your name.' })
    .max(40, { error: 'Keep your name under 40 characters.' }),
  handle: z
    .string()
    .trim()
    .toLowerCase()
    .min(3, { error: 'Your username needs at least 3 characters.' })
    .max(20, { error: 'Keep your username under 20 characters.' })
    .regex(/^[a-z0-9._]+$/, { error: 'Use only letters, numbers, dots and underscores.' }),
  bio: z
    .string()
    .trim()
    .max(150, { error: 'Keep your bio under 150 characters.' }),
  level: z.enum(SKILL_LEVELS, { error: 'Pick your level.' }),
  gear: z
    .string()
    .trim()
    .max(60, { error: 'Keep your gear under 60 characters.' }),
  gearCameras: z.array(z.object({
    cameraMake: z.string().trim().max(80),
    cameraModel: z.string().trim().min(1, { error: 'Choose a camera model.' }).max(120),
  })),
  gearLenses: z.array(z.string().trim().min(1, { error: 'Enter a lens.' }).max(160)),
});

export type ProfileValues = z.infer<typeof profileSchema>;
