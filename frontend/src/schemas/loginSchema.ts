import { z } from 'zod';

export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, { error: 'Enter your email.' })
    .pipe(z.email({ error: 'Enter a valid email address.' })),
  password: z
    .string()
    .min(1, { error: 'Enter your password.' })
    .min(6, { error: 'Password must be at least 6 characters.' }),
});

export type LoginValues = z.infer<typeof loginSchema>;
