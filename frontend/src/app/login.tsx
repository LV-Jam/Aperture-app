import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { z } from 'zod';

import AuthScreen from '@/components/AuthScreen';
import Button from '@/components/Button';
import TextField from '@/components/TextField';
import { colors, fontSize, spacing } from '@/constants/theme';
import { useApp } from '@/context/AppContext';
import { useToast } from '@/context/ToastContext';
import { getFieldErrors } from '@/schemas/fieldErrors';
import { loginSchema } from '@/schemas/loginSchema';

export default function LoginScreen() {
  const { requestLogin, verifyLogin } = useApp();
  const { showToast } = useToast();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [otp, setOtp] = useState('');
  const [codeSent, setCodeSent] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function sendCode() {
    setFormError(null);
    const result = loginSchema.safeParse({ email, password });
    if (!result.success) {
      setErrors(getFieldErrors(result.error));
      return;
    }
    setErrors({});
    setSubmitting(true);
    try {
      await requestLogin(result.data.email, result.data.password);
      setEmail(result.data.email);
      setCodeSent(true);
      showToast('Sign-in code sent to your email');
    } catch (error) {
      setFormError(error instanceof Error ? error.message : 'Could not send a sign-in code.');
    } finally {
      setSubmitting(false);
    }
  }

  async function confirmCode() {
    setFormError(null);
    const parsed = z.string().regex(/^[A-Za-z0-9]{6}$/, 'Enter the 6-character code from your email.').safeParse(otp.trim());
    if (!parsed.success) {
      setErrors({ otp: parsed.error.issues[0]?.message ?? 'Enter the 6-character code.' });
      return;
    }
    setErrors({});
    setSubmitting(true);
    try {
      await verifyLogin(email, parsed.data);
      showToast('Welcome back!');
    } catch (error) {
      setFormError(error instanceof Error ? error.message : 'Could not verify the code.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthScreen
      title={codeSent ? 'Check your email' : 'Welcome back'}
      description={codeSent
        ? `Enter the sign-in code sent to ${email}.`
        : 'Enter your email and password to receive a secure sign-in code.'}>
      {formError ? <Text style={styles.error} accessibilityLiveRegion="polite">{formError}</Text> : null}
      {!codeSent ? (
        <>
          <TextField label="Email" value={email} onChangeText={setEmail} placeholder="you@example.com"
            keyboardType="email-address" autoCapitalize="none" autoComplete="email" error={errors.email} />
          <TextField label="Password" value={password} onChangeText={setPassword} placeholder="Your password"
            secureTextEntry autoComplete="password" error={errors.password} onSubmitEditing={sendCode} />
          <Button label="Email me a sign-in code" onPress={sendCode} loading={submitting} />
          <Link label="Forgot password?" onPress={() => router.push('/reset-password' as never)} />
          <Link label="Create an account" onPress={() => router.push('/sign-up' as never)} />
        </>
      ) : (
        <>
          <TextField label="Email code" value={otp} onChangeText={setOtp} placeholder="6-character code"
            autoCapitalize="characters" autoCorrect={false} maxLength={6} error={errors.otp} onSubmitEditing={confirmCode} />
          <Button label="Verify and sign in" onPress={confirmCode} loading={submitting} />
          <Link label="Resend code" onPress={sendCode} />
          <Link label="Use a different email" onPress={() => { setCodeSent(false); setOtp(''); setFormError(null); }} />
        </>
      )}
    </AuthScreen>
  );
}

function Link({ label, onPress }: { label: string; onPress: () => void }) {
  return <Pressable onPress={onPress} accessibilityRole="button"><Text style={styles.link}>{label}</Text></Pressable>;
}

const styles = StyleSheet.create({
  error: { color: colors.danger, fontSize: fontSize.small, padding: spacing.md },
  link: { color: colors.accent, fontSize: fontSize.small, fontWeight: '600', textAlign: 'center', padding: spacing.xs },
});
