import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { z } from 'zod';

import AuthScreen from '@/components/AuthScreen';
import Button from '@/components/Button';
import TextField from '@/components/TextField';
import { colors, fontSize } from '@/constants/theme';
import { useApp } from '@/context/AppContext';
import { useToast } from '@/context/ToastContext';
import { getFieldErrors } from '@/schemas/fieldErrors';

const signUpSchema = z.object({
  name: z.string().trim().min(1, 'Enter your name.').max(40, 'Keep your name under 40 characters.'),
  handle: z.string().trim().toLowerCase().min(3, 'Use at least 3 characters.')
    .max(20, 'Keep your username under 20 characters.').regex(/^[a-z0-9._]+$/, 'Use letters, numbers, dots and underscores.'),
  email: z.string().trim().email('Enter a valid email address.'),
  password: z.string().min(6, 'Use at least 6 characters.').max(128, 'Password is too long.'),
});

export default function SignUpScreen() {
  const { signUp } = useApp();
  const { showToast } = useToast();
  const [values, setValues] = useState({ name: '', handle: '', email: '', password: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function submit() {
    setFormError('');
    const result = signUpSchema.safeParse(values);
    if (!result.success) {
      setErrors(getFieldErrors(result.error));
      return;
    }
    setErrors({});
    setSubmitting(true);
    try {
      await signUp(result.data);
      showToast('Account created. Sign in to continue.');
      router.replace('/login');
    } catch (error) {
      setFormError(error instanceof Error ? error.message : 'Could not create your account.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthScreen title="Create your account" description="Join the community and share your photography.">
      {formError ? <Text style={styles.error} accessibilityLiveRegion="polite">{formError}</Text> : null}
      <TextField label="Name" value={values.name} onChangeText={(name) => setValues({ ...values, name })}
        autoComplete="name" error={errors.name} />
      <TextField label="Username" value={values.handle} onChangeText={(handle) => setValues({ ...values, handle })}
        autoCapitalize="none" autoCorrect={false} hint="Letters, numbers, dots and underscores." error={errors.handle} />
      <TextField label="Email" value={values.email} onChangeText={(email) => setValues({ ...values, email })}
        keyboardType="email-address" autoCapitalize="none" autoComplete="email" error={errors.email} />
      <TextField label="Password" value={values.password} onChangeText={(password) => setValues({ ...values, password })}
        secureTextEntry autoComplete="new-password" error={errors.password} onSubmitEditing={submit} />
      <Button label="Create account" onPress={submit} loading={submitting} />
    </AuthScreen>
  );
}

const styles = StyleSheet.create({ error: { color: colors.danger, fontSize: fontSize.small } });
