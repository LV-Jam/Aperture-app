import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import Button from '@/components/Button';
import ChipRow from '@/components/ChipRow';
import TextField from '@/components/TextField';
import { colors, fontSize, radius, spacing } from '@/constants/theme';
import { getFieldErrors } from '@/schemas/fieldErrors';
import { postSchema, PostValues } from '@/schemas/postSchema';
import { Category, CATEGORIES } from '@/types/models';

type PostFormProps = {
  initialValues?: PostValues;
  initialAspectRatio?: number;
  submitLabel: string;
  // Returns true when the post was saved, so the form knows whether to show an error.
  onSubmit: (values: PostValues, aspectRatio: number) => Promise<boolean>;
  getSubmitError?: () => string;
  onCancel: () => void;
};

const EMPTY_VALUES = {
  imageUri: '',
  title: '',
  description: '',
  category: null as Category | null,
  camera: '',
};

// One form for both creating and editing a post.
export default function PostForm({ initialValues, initialAspectRatio = 1, submitLabel, onSubmit, onCancel, getSubmitError }: PostFormProps) {
  const [values, setValues] = useState(initialValues ?? EMPTY_VALUES);
  const [aspectRatio, setAspectRatio] = useState(initialAspectRatio);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Updates one field and clears its error once the user starts fixing it.
  function setField<K extends keyof typeof EMPTY_VALUES>(field: K, value: (typeof EMPTY_VALUES)[K]) {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: '' }));
  }

  async function pickPhoto() {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true, // built-in crop and rotate
        quality: 0.85,
      });
      if (result.canceled) return;

      const asset = result.assets[0];
      setField('imageUri', asset.uri);
      if (asset.width && asset.height) setAspectRatio(asset.width / asset.height);
    } catch {
      setSubmitError('Could not open your photos. Check that Aperture has permission.');
    }
  }

  async function handleSubmit() {
    setSubmitError(null);

    const result = postSchema.safeParse(values);
    if (!result.success) {
      setErrors(getFieldErrors(result.error));
      return;
    }

    setSubmitting(true);
    const saved = await onSubmit(result.data, aspectRatio);
    setSubmitting(false);
    if (!saved) setSubmitError(getSubmitError?.() || 'Your post could not be saved. Please try again.');
  }

  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={values.imageUri ? 'Change photo' : 'Choose a photo'}
          onPress={pickPhoto}
          style={[styles.photo, errors.imageUri ? styles.photoError : null]}>
          {values.imageUri ? (
            <>
              <Image source={{ uri: values.imageUri }} style={[styles.preview, { aspectRatio }]} contentFit="cover" />
              <View style={styles.changeBadge}>
                <Ionicons name="swap-horizontal" size={14} color={colors.text} />
                <Text style={styles.changeText}>Change photo</Text>
              </View>
            </>
          ) : (
            <View style={styles.placeholder}>
              <Ionicons name="image-outline" size={40} color={colors.textMuted} />
              <Text style={styles.placeholderText}>Tap to choose a photo</Text>
              <Text style={styles.placeholderHint}>You can crop it before it is added</Text>
            </View>
          )}
        </Pressable>
        {errors.imageUri ? <Text style={styles.error}>{errors.imageUri}</Text> : null}

        <TextField
          label="Title"
          value={values.title}
          onChangeText={(text) => setField('title', text)}
          placeholder="Give your photo a name"
          maxLength={60}
          error={errors.title}
        />
        <TextField
          label="Description (optional)"
          value={values.description}
          onChangeText={(text) => setField('description', text)}
          placeholder="What should people know? What feedback are you after?"
          multiline
          maxLength={500}
          error={errors.description}
        />

        <View style={styles.field}>
          <Text style={styles.label}>Category</Text>
          <ChipRow options={CATEGORIES} selected={values.category} onSelect={(option) => setField('category', option)} wrap />
          {errors.category ? <Text style={styles.error}>{errors.category}</Text> : null}
        </View>

        <TextField
          label="Camera and settings (optional)"
          value={values.camera}
          onChangeText={(text) => setField('camera', text)}
          placeholder="e.g. Pixel 9 or Sony A7 IV · 85mm · f/1.8"
          maxLength={80}
          error={errors.camera}
        />

        {submitError && (
          <Text style={styles.submitError} accessibilityLiveRegion="polite">
            {submitError}
          </Text>
        )}

        <View style={styles.actions}>
          <View style={styles.action}>
            <Button label="Cancel" variant="secondary" onPress={onCancel} disabled={submitting} />
          </View>
          <View style={styles.action}>
            <Button label={submitLabel} onPress={handleSubmit} loading={submitting} />
          </View>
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
  photo: {
    borderRadius: radius.lg,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  photoError: {
    borderColor: colors.danger,
  },
  preview: {
    width: '100%',
    maxHeight: 420,
  },
  changeBadge: {
    position: 'absolute',
    right: spacing.sm,
    bottom: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
  },
  changeText: {
    color: colors.text,
    fontSize: fontSize.caption,
    fontWeight: '600',
  },
  placeholder: {
    height: 220,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  placeholderText: {
    color: colors.text,
    fontSize: fontSize.body,
    fontWeight: '600',
  },
  placeholderHint: {
    color: colors.textMuted,
    fontSize: fontSize.caption,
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
    marginTop: -spacing.sm,
  },
  submitError: {
    color: colors.danger,
    fontSize: fontSize.small,
    textAlign: 'center',
  },
  actions: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  action: {
    flex: 1,
  },
});
