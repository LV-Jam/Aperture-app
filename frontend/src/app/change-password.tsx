import { useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { z } from 'zod';

import AuthScreen from '@/components/AuthScreen';
import Button from '@/components/Button';
import TextField from '@/components/TextField';
import { colors, fontSize } from '@/constants/theme';
import { useApp } from '@/context/AppContext';
import { useToast } from '@/context/ToastContext';
import { goBack } from '@/utils/navigation';

export default function ChangePasswordScreen() {
  const { changePassword } = useApp();
  const { showToast } = useToast();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function submit() {
    const result = z.object({
      currentPassword: z.string().min(1, 'Enter your current password.'),
      newPassword: z.string().min(6, 'Use at least 6 characters.').max(128, 'Password is too long.'),
      confirmPassword: z.string(),
    }).refine((value) => value.newPassword === value.confirmPassword, {
      path: ['confirmPassword'], message: 'Passwords do not match.',
    }).safeParse({ currentPassword, newPassword, confirmPassword });
    if (!result.success) {
      setError(result.error.issues[0]?.message ?? 'Check the password fields.');
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      await changePassword(currentPassword, newPassword);
      showToast('Password changed');
      goBack();
    } catch (issue) {
      setError(issue instanceof Error ? issue.message : 'Could not change your password.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthScreen title="Change password" description="Confirm your current password and choose a new one.">
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <TextField label="Current password" value={currentPassword} onChangeText={setCurrentPassword}
        secureTextEntry autoComplete="current-password" />
      <TextField label="New password" value={newPassword} onChangeText={setNewPassword}
        secureTextEntry autoComplete="new-password" />
      <TextField label="Confirm new password" value={confirmPassword} onChangeText={setConfirmPassword}
        secureTextEntry autoComplete="new-password" onSubmitEditing={submit} />
      <Button label="Update password" onPress={submit} loading={submitting} />
    </AuthScreen>
  );
}

const styles = StyleSheet.create({ error: { color: colors.danger, fontSize: fontSize.small } });
