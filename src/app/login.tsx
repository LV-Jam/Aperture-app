import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { TextField } from '@/components/TextField';
import { colors, fontSize, radius, spacing } from '@/constants/theme';
import { useApp } from '@/context/AppContext';
import { useToast } from '@/context/ToastContext';
import { getFieldErrors } from '@/schemas/fieldErrors';
import { loginSchema } from '@/schemas/loginSchema';

export default function LoginScreen() {
  const { login } = useApp();
  const { showToast } = useToast();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleLogin() {
    setFormError(null);

    // 1. Check the form with Zod. Stop here if anything is invalid.
    const result = loginSchema.safeParse({ email, password });
    if (!result.success) {
      setErrors(getFieldErrors(result.error));
      return;
    }
    setErrors({});

    // 2. Compare against the mock account and save the session.
    setSubmitting(true);
    const outcome = await login(result.data.email, result.data.password);
    setSubmitting(false);

    if (outcome === 'wrong-credentials') {
      setFormError('That email and password do not match an account.');
    } else if (outcome === 'error') {
      setFormError('Could not log you in. Please try again.');
    } else {
      // The protected routes in _layout now switch to the tabs automatically.
      showToast('Welcome back!');
    }
  }

  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={styles.heading}>Welcome back</Text>
        <Text style={styles.subheading}>Log in to see what your community is shooting.</Text>

        {formError && (
          <View style={styles.formError} accessibilityLiveRegion="polite">
            <Text style={styles.formErrorText}>{formError}</Text>
          </View>
        )}

        <TextField
          label="Email"
          value={email}
          onChangeText={setEmail}
          placeholder="you@example.com"
          keyboardType="email-address"
          autoCapitalize="none"
          autoComplete="email"
          error={errors.email}
        />
        <TextField
          label="Password"
          value={password}
          onChangeText={setPassword}
          placeholder="Your password"
          secureTextEntry
          autoComplete="password"
          error={errors.password}
          onSubmitEditing={handleLogin}
        />

        <Button label="Log in" onPress={handleLogin} loading={submitting} />

        <View style={styles.demo}>
          <Text style={styles.demoTitle}>Demo account</Text>
          <Text style={styles.demoText}>Email: demo@aperture.app</Text>
          <Text style={styles.demoText}>Password: Aperture123</Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    padding: spacing.xl,
    gap: spacing.lg,
  },
  heading: {
    color: colors.text,
    fontSize: fontSize.heading,
    fontWeight: '700',
  },
  subheading: {
    color: colors.textMuted,
    fontSize: fontSize.body,
    marginTop: -spacing.sm,
  },
  formError: {
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.danger,
    backgroundColor: 'rgba(240, 82, 82, 0.1)',
  },
  formErrorText: {
    color: colors.danger,
    fontSize: fontSize.small,
  },
  demo: {
    padding: spacing.lg,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    gap: spacing.xs,
  },
  demoTitle: {
    color: colors.text,
    fontWeight: '600',
    fontSize: fontSize.small,
  },
  demoText: {
    color: colors.textMuted,
    fontSize: fontSize.small,
  },
});
