import { z } from 'zod';

import { CATEGORIES } from '@/types/models';

export const postSchema = z.object({
  imageUri: z.string().min(1, { error: 'Choose a photo to share.' }),
  imageAssetId: z.string().optional(),
  title: z
    .string()
    .trim()
    .min(1, { error: 'Give your photo a title.' })
    .max(60, { error: 'Keep the title under 60 characters.' }),
  description: z
    .string()
    .trim()
    .max(500, { error: 'Keep the description under 500 characters.' }),
  category: z.enum([...CATEGORIES, 'Night'], { error: 'Pick a category.' }),
  cameraMake: z.string().trim().max(80),
  cameraModel: z.string().trim().max(120),
  lensMake: z.string().trim().max(80),
  lensModel: z.string().trim().max(160),
});

export type PostValues = z.infer<typeof postSchema>;

export const commentSchema = z.object({
  text: z
    .string()
    .trim()
    .min(1, { error: 'Write something before posting.' })
    .max(300, { error: 'Comments can be up to 300 characters.' }),
});
