import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';

import Avatar from '@/components/Avatar';
import Button from '@/components/Button';
import CameraGearList from '@/components/CameraGearList';
import ChipRow from '@/components/ChipRow';
import TextField from '@/components/TextField';
import { colors, fontSize, radius, spacing } from '@/constants/theme';
import { useApp } from '@/context/AppContext';
import { useToast } from '@/context/ToastContext';
import { getFieldErrors } from '@/schemas/fieldErrors';
import { profileSchema, SKILL_LEVELS } from '@/schemas/profileSchema';
import { SkillLevel } from '@/types/models';
import { confirmAction } from '@/utils/confirm';
import { goBack } from '@/utils/navigation';

// Profile settings: photo, name, username, bio, level and gear, plus the tips tour and logout.
export default function SettingsScreen() {
  const { currentUser, updateProfile, startTour, logout, getActionError } = useApp();
  const { showToast } = useToast();

  // The form starts with the current profile and only saves when "Save changes" is pressed.
  const [values, setValues] = useState({
    avatarUri: currentUser.avatarUri ?? '',
    name: currentUser.name,
    handle: currentUser.handle,
    bio: currentUser.bio,
    level: currentUser.level,
    gear: currentUser.gear,
    gearCameras: currentUser.gearCameras,
    gearLenses: currentUser.gearLenses,
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  function setField<K extends keyof typeof values>(field: K, value: (typeof values)[K]) {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: '' }));
  }

  async function pickPhoto() {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1], // square crop for a round profile photo
        quality: 0.8,
      });
      if (!result.canceled) setField('avatarUri', result.assets[0].uri);
    } catch {
      showToast('Could not open your photos. Check that Aperture has permission.', 'error');
    }
  }

  async function handleSave() {
    const result = profileSchema.safeParse({ ...values, avatarUri: values.avatarUri || undefined });
    if (!result.success) {
      setErrors(getFieldErrors(result.error));
      return;
    }

    setSaving(true);
    const saved = await updateProfile(result.data);
    setSaving(false);

    if (saved) {
      showToast('Profile saved');
      goBack();
    } else {
      showToast(getActionError(), 'error');
    }
  }

  function handleShowTips() {
    goBack();
    startTour();
  }

  function handleLogout() {
    confirmAction({
      title: 'Log out?',
      message: 'Your photos and activity stay saved on this device.',
      confirmLabel: 'Log out',
      onConfirm: async () => {
        // Clearing the session makes the root layout show the welcome screen again.
        const done = await logout();
        if (!done) showToast(getActionError(), 'error');
      },
    });
  }

  // Preview the avatar with the photo and name currently in the form.
  const previewUser = { ...currentUser, name: values.name || currentUser.name, avatarUri: values.avatarUri || undefined };

  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {/* Profile photo */}
        <View style={styles.photoSection}>
          <Avatar user={previewUser} size={104} />
          <View style={styles.photoButtons}>
            <Button small label={values.avatarUri ? 'Change photo' : 'Add photo'} icon="camera-outline" onPress={pickPhoto} />
            {values.avatarUri ? (
              <Button small label="Remove" variant="ghost" onPress={() => setField('avatarUri', '')} />
            ) : null}
          </View>
        </View>

        {/* Details */}
        <TextField
          label="Name"
          value={values.name}
          onChangeText={(text) => setField('name', text)}
          maxLength={40}
          error={errors.name}
        />
        <TextField
          label="Username"
          value={values.handle}
          onChangeText={(text) => setField('handle', text)}
          autoCapitalize="none"
          autoCorrect={false}
          maxLength={20}
          hint="Letters, numbers, dots and underscores."
          error={errors.handle}
        />
        <TextField
          label="Bio"
          value={values.bio}
          onChangeText={(text) => setField('bio', text)}
          placeholder="What do you like to shoot?"
          multiline
          maxLength={150}
          error={errors.bio}
        />
        <View style={styles.field}>
          <Text style={styles.label}>Level</Text>
          <ChipRow
            options={SKILL_LEVELS}
            selected={values.level}
            onSelect={(level: SkillLevel) => setField('level', level)}
            wrap
          />
          {errors.level ? <Text style={styles.error}>{errors.level}</Text> : null}
        </View>
        <CameraGearList
          cameras={values.gearCameras}
          lenses={values.gearLenses}
          onCamerasChange={(gearCameras) => setField('gearCameras', gearCameras)}
          onLensesChange={(gearLenses) => setField('gearLenses', gearLenses)}
          errors={errors}
        />

        <Button label="Save changes" icon="checkmark" onPress={handleSave} loading={saving} />

        {/* More */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>More</Text>
          <Button label="Show tips tour" icon="help-circle-outline" variant="secondary" onPress={handleShowTips} />
          <Button label="Change password" icon="lock-closed-outline" variant="secondary" onPress={() => router.push('/change-password' as never)} />
          <Button label="Log out" icon="log-out-outline" variant="danger" onPress={handleLogout} />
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
    padding: spacing.lg,
    gap: spacing.lg,
    paddingBottom: spacing.xxl * 2,
  },
  photoSection: {
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
  },
  photoButtons: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  field: {
    gap: spacing.sm,
  },
  label: {
    color: colors.text,
    fontSize: fontSize.small,
    fontWeight: '600',
  },
  error: {
    color: colors.danger,
    fontSize: fontSize.caption,
  },
  section: {
    gap: spacing.md,
    marginTop: spacing.lg,
    paddingTop: spacing.lg,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    borderRadius: radius.sm,
  },
  sectionTitle: {
    color: colors.textMuted,
    fontSize: fontSize.small,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
});
