import { useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { z } from 'zod';

import AuthScreen from '@/components/AuthScreen';
import Button from '@/components/Button';
import TextField from '@/components/TextField';
import { colors, fontSize } from '@/constants/theme';
import { useApp } from '@/context/AppContext';
import { getFieldErrors } from '@/schemas/fieldErrors';

export default function ResetPasswordScreen() {
  const { requestPasswordReset, confirmPasswordReset } = useApp();
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [codeSent, setCodeSent] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function submit() {
    setFormError('');
    const schema = codeSent
      ? z.object({
          email: z.string().email('Enter a valid email address.'),
          otp: z.string().regex(/^[A-Za-z0-9]{6}$/, 'Enter the 6-character code.'),
          newPassword: z.string().min(6, 'Use at least 6 characters.').max(128, 'Password is too long.'),
        })
      : z.object({ email: z.string().email('Enter a valid email address.') });
    const result = schema.safeParse({ email, ...(codeSent ? { otp: otp.trim(), newPassword } : {}) });
    if (!result.success) {
      setErrors(getFieldErrors(result.error));
      return;
    }
    setErrors({});
    setSubmitting(true);
    try {
      if (codeSent) {
        await confirmPasswordReset(email, otp.trim(), newPassword);
        setFormError('Password updated. Return to sign in with your new password.');
        setCodeSent(false);
        setOtp('');
        setNewPassword('');
      } else {
        await requestPasswordReset(email);
        setCodeSent(true);
      }
    } catch (error) {
      setFormError(error instanceof Error ? error.message : 'Could not reset your password.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthScreen title={codeSent ? 'Choose a new password' : 'Reset your password'}
      description={codeSent ? `Enter the code sent to ${email} and your new password.` : 'We will email you a password reset code.'}>
      {formError ? <Text style={[styles.message, codeSent === false && formError.startsWith('Password updated') ? styles.success : null]}>{formError}</Text> : null}
      <TextField label="Email" value={email} onChangeText={setEmail} keyboardType="email-address"
        autoCapitalize="none" autoComplete="email" editable={!codeSent} error={errors.email} />
      {codeSent ? <>
        <TextField label="Email code" value={otp} onChangeText={setOtp} autoCapitalize="characters" maxLength={6} error={errors.otp} />
        <TextField label="New password" value={newPassword} onChangeText={setNewPassword} secureTextEntry
          autoComplete="new-password" error={errors.newPassword} onSubmitEditing={submit} />
      </> : null}
      <Button label={codeSent ? 'Update password' : 'Send reset code'} onPress={submit} loading={submitting} />
    </AuthScreen>
  );
}

const styles = StyleSheet.create({
  message: { color: colors.danger, fontSize: fontSize.small },
  success: { color: colors.accent },
});
