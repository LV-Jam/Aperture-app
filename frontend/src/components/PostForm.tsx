import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import Button from '@/components/Button';
import DropdownSelect from '@/components/DropdownSelect';
import { CaptureMetadataSummary, EquipmentFields, EquipmentSelection } from '@/components/EquipmentFields';
import TextField from '@/components/TextField';
import { colors, fontSize, radius, spacing } from '@/constants/theme';
import { getReachableImageUri } from '@/api/client';
import { useApp } from '@/context/AppContext';
import { getFieldErrors } from '@/schemas/fieldErrors';
import { postSchema, PostValues } from '@/schemas/postSchema';
import { Category, CATEGORIES, CaptureMetadata } from '@/types/models';

type PostFormProps = {
  initialValues?: PostValues;
  initialAspectRatio?: number;
  initialRotation?: number;
  initialVerifiedMetadata?: CaptureMetadata;
  submitLabel: string;
  onSubmit: (values: PostValues, aspectRatio: number, rotation: number) => Promise<boolean>;
  getSubmitError?: () => string;
  onCancel: () => void;
};

type FormValues = Omit<PostValues, 'category'> & { category: Category | null };
const MAX_IMAGE_SIZE_BYTES = 15 * 1024 * 1024;
const FILE_REQUIREMENTS = 'Supported file types: JPEG, PNG, WebP, AVIF · Maximum file size: 15 MB.';
const EMPTY_VALUES: FormValues = {
  imageUri: '',
  imageAssetId: undefined,
  title: '',
  description: '',
  category: null as Category | null,
  cameraMake: '',
  cameraModel: '',
  lensMake: '',
  lensModel: '',
};

// One form for both creating and editing a post.
export default function PostForm({
  initialValues,
  initialAspectRatio = 1,
  initialRotation = 0,
  initialVerifiedMetadata = {},
  submitLabel,
  onSubmit,
  onCancel,
  getSubmitError,
}: PostFormProps) {
  const { inspectPhoto } = useApp();
  const [values, setValues] = useState<FormValues>({ ...EMPTY_VALUES, ...initialValues });
  const [verifiedMetadata, setVerifiedMetadata] = useState(initialVerifiedMetadata);
  const [aspectRatio, setAspectRatio] = useState(initialAspectRatio);
  const [rotation, setRotation] = useState(initialRotation);
  const [previewBaseRotation, setPreviewBaseRotation] = useState(initialRotation);
  const [rotationEnabled, setRotationEnabled] = useState(
    !initialValues || Boolean(initialValues.imageAssetId),
  );
  const [photoFrame, setPhotoFrame] = useState({ width: 0, height: 0 });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [uploading, setUploading] = useState(false);

  // Updates one field and clears its error once the user starts fixing it.
  function setField<K extends keyof FormValues>(field: K, value: FormValues[K]) {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: '' }));
  }

  async function pickPhoto() {
    if (uploading) return;
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: false,
        exif: true,
        quality: 1,
      });
      if (result.canceled) return;

      const asset = result.assets[0];
      if (asset.fileSize !== undefined && asset.fileSize > MAX_IMAGE_SIZE_BYTES) {
        setSubmitError('This image exceeds the 15 MB file size limit.');
        return;
      }
      setUploading(true);
      setSubmitError(null);
      const metadata = await inspectPhoto(asset.uri);
      setUploading(false);
      if (!metadata) {
        setSubmitError(getSubmitError?.() || 'Could not inspect this photo. Please try again.');
        return;
      }

      setValues((current) => ({
        ...current,
        imageUri: asset.uri,
        imageAssetId: undefined,
        cameraMake: metadata.cameraMake ?? '',
        cameraModel: metadata.cameraModel ?? '',
        lensMake: metadata.lensMake ?? '',
        lensModel: metadata.lensIdNumber ?? metadata.lensModel ?? '',
      }));
      setVerifiedMetadata(metadata);
      setErrors({});
      setRotation(0);
      setPreviewBaseRotation(0);
      setRotationEnabled(true);
      setAspectRatio(asset.width > 0 && asset.height > 0 ? asset.width / asset.height : 1);
    } catch (error) {
      setUploading(false);
      setSubmitError(error instanceof Error
        ? error.message
        : 'Could not open your photos. Check that Aperture has permission.');
    }
  }

  function updateEquipment(selection: EquipmentSelection) {
    setValues((current) => ({ ...current, ...selection }));
    setErrors((current) => ({
      ...current,
      cameraMake: '',
      cameraModel: '',
      lensModel: '',
    }));
  }

  async function handleSubmit() {
    setSubmitError(null);

    const result = postSchema.safeParse(values);
    if (!result.success) {
      setErrors(getFieldErrors(result.error));
      return;
    }

    setSubmitting(true);
    const finalAspectRatio = rotation % 180 === 0 ? aspectRatio : 1 / aspectRatio;
    const saved = await onSubmit(result.data, finalAspectRatio, rotation);
    setSubmitting(false);
    if (!saved) setSubmitError(getSubmitError?.() || 'Your post could not be saved. Please try again.');
  }

  const displayAspectRatio = rotation % 180 === 0 ? aspectRatio : 1 / aspectRatio;
  const previewRotation = (rotation - previewBaseRotation + 360) % 360;
  const rotatedFrame = previewRotation % 180 !== 0;
  const imageWidth = rotatedFrame ? photoFrame.height : photoFrame.width;
  const imageHeight = rotatedFrame ? photoFrame.width : photoFrame.height;
  const previewStyle = photoFrame.width > 0
    ? {
      position: 'absolute' as const,
      width: imageWidth,
      height: imageHeight,
      left: (photoFrame.width - imageWidth) / 2,
      top: (photoFrame.height - imageHeight) / 2,
      transform: [{ rotate: `${previewRotation}deg` }],
    }
    : styles.preview;
  const needsCameraSelection = Boolean(values.imageUri) &&
    !(verifiedMetadata.cameraMake && verifiedMetadata.cameraModel) &&
    !(values.cameraMake && values.cameraModel);

  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View
          onLayout={(event) => {
            const { width, height } = event.nativeEvent.layout;
            setPhotoFrame({ width, height });
          }}
          style={[
            styles.photo,
            values.imageUri ? styles.photoFrame : styles.emptyPhotoFrame,
            values.imageUri ? { aspectRatio: displayAspectRatio } : null,
            errors.imageUri ? styles.photoError : null,
          ]}>
          {values.imageUri ? (
            <>
              <Image source={{ uri: getReachableImageUri(values.imageUri) }} style={previewStyle} contentFit="contain" />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Rotate photo clockwise"
                disabled={!rotationEnabled || uploading || submitting}
                onPress={() => setRotation((current) => (current + 90) % 360)}
                style={[styles.rotateBadge, !rotationEnabled && styles.disabledBadge]}>
                <Ionicons name="refresh" size={16} color={colors.text} />
                <Text style={styles.changeText}>{rotationEnabled ? 'Rotate 90°' : 'Choose a new photo to rotate'}</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Change photo"
                onPress={pickPhoto}
                disabled={uploading || submitting}
                style={styles.changeBadge}>
                <Ionicons name="swap-horizontal" size={14} color={colors.text} />
                <Text style={styles.changeText}>{uploading ? 'Checking…' : 'Change photo'}</Text>
              </Pressable>
            </>
          ) : (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Choose a photo"
              onPress={pickPhoto}
              disabled={uploading}
              style={styles.placeholder}>
              <Ionicons name="image-outline" size={40} color={colors.textMuted} />
              <Text style={styles.placeholderText}>{uploading ? 'Checking photo metadata…' : 'Tap to choose a photo'}</Text>
              <Text style={styles.placeholderHint}>Your photo is checked against the camera and lens catalog</Text>
            </Pressable>
          )}
        </View>
        {errors.imageUri ? <Text style={styles.error}>{errors.imageUri}</Text> : null}
        <Text style={styles.fileRequirements}>{FILE_REQUIREMENTS}</Text>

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

        <DropdownSelect<Category>
          label="Category"
          options={CATEGORIES}
          selected={values.category}
          onSelect={(option) => setField('category', option)}
          error={errors.category}
        />

        <View style={styles.field}>
          <CaptureMetadataSummary metadata={verifiedMetadata} />
          {values.imageUri && needsCameraSelection ? (
            <Text style={styles.cameraPrompt}>
              Camera details were not found in this photo. Choose or type the camera below if you know it.
            </Text>
          ) : null}
          <EquipmentFields
            value={{
              cameraMake: values.cameraMake,
              cameraModel: values.cameraModel,
              lensMake: values.lensMake,
              lensModel: values.lensModel,
            }}
            onChange={updateEquipment}
            verifiedMetadata={verifiedMetadata}
            errors={errors}
            highlightCamera={needsCameraSelection}
          />
        </View>

        {submitError && (
          <Text style={styles.submitError} accessibilityLiveRegion="polite">
            {submitError}
          </Text>
        )}

        <View style={styles.actions}>
          <View style={styles.action}>
            <Button label="Cancel" variant="secondary" onPress={onCancel} disabled={submitting || uploading} />
          </View>
          <View style={styles.action}>
            <Button label={submitLabel} onPress={handleSubmit} loading={submitting || uploading} disabled={uploading} />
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
  photoFrame: {
    width: '100%',
    maxHeight: 520,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyPhotoFrame: {
    height: 220,
  },
  photoError: {
    borderColor: colors.danger,
  },
  preview: {
    width: '100%',
    height: '100%',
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
  rotateBadge: {
    position: 'absolute',
    left: spacing.sm,
    top: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(0, 0, 0, 0.72)',
  },
  disabledBadge: {
    opacity: 0.65,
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
    paddingHorizontal: spacing.lg,
    textAlign: 'center',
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
  fileRequirements: {
    color: colors.textMuted,
    fontSize: fontSize.caption,
    marginTop: -spacing.md,
  },
  cameraPrompt: {
    color: colors.accent,
    fontSize: fontSize.caption,
    fontWeight: '600',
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
