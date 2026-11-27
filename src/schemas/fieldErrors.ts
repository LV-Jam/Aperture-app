import { z } from 'zod';

// Turns a Zod error into { fieldName: 'first message' } so each input can show its own error.
export function getFieldErrors<T>(error: z.ZodError<T>) {
  const errors: Record<string, string> = {};
  for (const issue of error.issues) {
    const field = String(issue.path[0] ?? 'form');
    if (!errors[field]) {
      errors[field] = issue.message;
    }
  }
  return errors;
}
