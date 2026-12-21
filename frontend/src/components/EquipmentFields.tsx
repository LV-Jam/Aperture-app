import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { colors, fontSize, radius, spacing } from '@/constants/theme';
import { useApp } from '@/context/AppContext';
import { CaptureMetadata } from '@/types/models';

export type EquipmentSelection = {
  cameraMake: string;
  cameraModel: string;
  lensMake: string;
  lensModel: string;
};

type CatalogOption = {
  label: string;
  value: string;
};

type CatalogPickerProps = {
  label: string;
  value: string;
  displayValue?: string;
  options: CatalogOption[];
  disabled?: boolean;
  highlight?: boolean;
  hint?: string;
  error?: string;
  onSelect: (value: string) => void;
};

function normalized(value: string) {
  return value.toLocaleLowerCase().replace(/[^a-z0-9]/g, '');
}

function editDistance(left: string, right: string): number {
  const row = Array.from({ length: right.length + 1 }, (_, index) => index);
  for (let i = 1; i <= left.length; i += 1) {
    let previous = row[0];
    row[0] = i;
    for (let j = 1; j <= right.length; j += 1) {
      const current = row[j];
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, previous + (left[i - 1] === right[j - 1] ? 0 : 1));
      previous = current;
    }
  }
  return row[right.length];
}

function CatalogPicker({
  label,
  value,
  displayValue,
  options,
  disabled,
  highlight,
  hint,
  error,
  onSelect,
}: CatalogPickerProps) {
  const selectedLabel = displayValue ?? options.find((option) => option.value === value)?.label ?? value;
  const [query, setQuery] = useState('');
  const [focused, setFocused] = useState(false);
  const committedSelection = useRef(false);

  const suggestions = useMemo(() => {
    const search = normalized(query.trim());
    if (!search) return options.slice(0, 30);
    return options
      .map((option) => {
        const labelKey = normalized(option.label);
        const valueKey = normalized(option.value);
        const indexes = [labelKey.indexOf(search), valueKey.indexOf(search)].filter((index) => index >= 0);
        const index = indexes.length > 0 ? Math.min(...indexes) : -1;
        const rank = index === 0 ? 0 : index > 0 ? 1 : 2;
        const distance = Math.min(editDistance(search, labelKey), editDistance(search, valueKey));
        return { option, rank, distance };
      })
      .sort((left, right) => left.rank - right.rank || left.distance - right.distance)
      .slice(0, 8)
      .map(({ option }) => option);
  }, [options, query]);

  return (
    <View style={styles.picker}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        value={focused ? query : selectedLabel}
        onChangeText={setQuery}
        onFocus={() => {
          committedSelection.current = false;
          setQuery('');
          setFocused(true);
        }}
        onBlur={() => setTimeout(() => {
          if (!committedSelection.current && query.trim()) onSelect(query.trim());
          committedSelection.current = false;
          setFocused(false);
        }, 120)}
        onSubmitEditing={() => {
          if (query.trim()) {
            committedSelection.current = true;
            onSelect(query.trim());
          }
          setQuery('');
          setFocused(false);
        }}
        editable={!disabled}
        placeholder={`Choose ${label.toLowerCase()}`}
        placeholderTextColor={colors.textMuted}
        autoCorrect={false}
        style={[
          styles.input,
          disabled && styles.disabledInput,
          highlight && styles.highlightInput,
          error && styles.errorInput,
        ]}
      />
      {hint ? <Text style={styles.hint}>{hint}</Text> : null}
      {error ? <Text style={styles.error}>{error}</Text> : null}
      {!disabled && focused && suggestions.length > 0 ? (
        <ScrollView
          keyboardShouldPersistTaps="always"
          nestedScrollEnabled
          style={styles.suggestions}
          contentContainerStyle={styles.suggestionsContent}>
          {suggestions.map((option) => (
            <Pressable
              key={option.value}
              accessibilityRole="button"
              onPress={() => {
                committedSelection.current = true;
                onSelect(option.value);
                setQuery('');
                setFocused(false);
              }}
              style={styles.suggestion}>
              <Text style={styles.suggestionText}>{option.label}</Text>
            </Pressable>
          ))}
        </ScrollView>
      ) : null}
    </View>
  );
}

export function EquipmentFields({
  value,
  onChange,
  verifiedMetadata,
  errors = {},
  highlightCamera = false,
  hideLens = false,
}: {
  value: EquipmentSelection;
  onChange: (selection: EquipmentSelection) => void;
  verifiedMetadata?: CaptureMetadata;
  errors?: Record<string, string>;
  highlightCamera?: boolean;
  hideLens?: boolean;
}) {
  const { loadEquipmentManufacturers, loadEquipmentCameras, loadEquipmentLenses } = useApp();
  const [manufacturers, setManufacturers] = useState<string[]>([]);
  const [cameraCatalog, setCameraCatalog] = useState<{ manufacturer: string; models: string[] } | null>(null);
  const [lensCatalog, setLensCatalog] = useState<{
    manufacturer: string;
    model: string;
    lenses: { manufacturer: string; model: string }[];
  } | null>(null);
  const [catalogError, setCatalogError] = useState('');

  useEffect(() => {
    let active = true;
    loadEquipmentManufacturers()
      .then((items) => { if (active) setManufacturers(items); })
      .catch((error: unknown) => {
        if (active) setCatalogError(error instanceof Error ? error.message : 'Camera catalog unavailable.');
      });
    return () => { active = false; };
  }, [loadEquipmentManufacturers]);

  useEffect(() => {
    let active = true;
    if (!value.cameraMake) return () => { active = false; };
    loadEquipmentCameras(value.cameraMake)
      .then((items) => {
        if (active) setCameraCatalog({ manufacturer: value.cameraMake, models: items.map((item) => item.model) });
      })
      .catch((error: unknown) => {
        if (active) setCatalogError(error instanceof Error ? error.message : 'Camera models unavailable.');
      });
    return () => { active = false; };
  }, [loadEquipmentCameras, value.cameraMake]);

  useEffect(() => {
    let active = true;
    if (hideLens || !value.cameraMake || !value.cameraModel) return () => { active = false; };
    loadEquipmentLenses(value.cameraMake, value.cameraModel)
      .then((items) => {
        if (active) setLensCatalog({
          manufacturer: value.cameraMake,
          model: value.cameraModel,
          lenses: items,
        });
      })
      .catch((error: unknown) => {
        if (active) setCatalogError(error instanceof Error ? error.message : 'Compatible lenses unavailable.');
      });
    return () => { active = false; };
  }, [hideLens, loadEquipmentLenses, value.cameraMake, value.cameraModel]);

  const cameraLocked = Boolean(verifiedMetadata?.cameraMake && verifiedMetadata.cameraModel);
  const lensLocked = Boolean(verifiedMetadata?.lensModel);
  const cameraModels = cameraCatalog?.manufacturer === value.cameraMake ? cameraCatalog.models : [];
  const lenses = lensCatalog?.manufacturer === value.cameraMake && lensCatalog.model === value.cameraModel
    ? lensCatalog.lenses
    : [];
  const manufacturerOptions = manufacturers.map((manufacturer) => ({ label: manufacturer, value: manufacturer }));
  const cameraOptions = cameraModels.map((model) => ({ label: model, value: model }));
  const lensOptions = lenses.map((lens) => ({
    label: `${lens.manufacturer} · ${lens.model}`,
    value: `${lens.manufacturer}\t${lens.model}`,
  }));
  const selectedLens = value.lensMake && value.lensModel
    ? `${value.lensMake}\t${value.lensModel}`
    : '';
  const fixedLens = lensLocked
    ? {
      lensMake: verifiedMetadata?.lensMake ?? value.lensMake,
      lensModel: verifiedMetadata?.lensModel ?? value.lensModel,
    }
    : { lensMake: '', lensModel: '' };
  const lensCompatibilityChecked = lensCatalog?.manufacturer === value.cameraMake &&
    lensCatalog.model === value.cameraModel;
  const fixedLensCompatible = lenses.some((lens) =>
    normalized(lens.manufacturer) === normalized(fixedLens.lensMake) &&
    normalized(lens.model) === normalized(fixedLens.lensModel),
  );
  const lensMountError = lensLocked && !cameraLocked && lensCompatibilityChecked && !fixedLensCompatible
    ? 'The camera and photo lens have incompatible mounts. Choose a compatible camera.'
    : undefined;

  return (
    <View style={styles.fields}>
      <CatalogPicker
        label="Camera manufacturer"
        value={value.cameraMake}
        options={manufacturerOptions}
        disabled={cameraLocked}
        highlight={highlightCamera && !cameraLocked}
        hint={cameraLocked
          ? 'Read from photo metadata'
          : highlightCamera
            ? 'Not found in photo; select or type a camera manufacturer'
            : undefined}
        error={errors.cameraMake}
        onSelect={(cameraMake) => onChange({
          cameraMake,
          cameraModel: '',
          ...fixedLens,
        })}
      />
      <CatalogPicker
        label="Camera model"
        value={value.cameraModel}
        options={cameraOptions}
        disabled={cameraLocked || (!value.cameraMake && !value.cameraModel)}
        highlight={highlightCamera && !cameraLocked}
        hint={cameraLocked
          ? 'Read from photo metadata'
          : highlightCamera
            ? 'Not found in photo; select or type a camera model'
            : undefined}
        error={errors.cameraModel}
        onSelect={(cameraModel) => onChange({
          ...value,
          cameraModel,
          ...fixedLens,
        })}
      />
      {!hideLens ? (
        <CatalogPicker
          label="Lens (optional)"
          value={selectedLens}
          displayValue={value.lensMake && value.lensModel
            ? `${value.lensMake} · ${value.lensModel}`
            : undefined}
          options={lensOptions}
          disabled={lensLocked || !value.cameraModel}
          hint={lensLocked
            ? cameraLocked
              ? 'Read from photo metadata'
              : 'Read from photo metadata; camera mount compatibility is checked'
            : value.cameraModel
              ? 'Only lenses with a compatible mount are shown'
              : 'Choose a camera first'}
          error={errors.lensModel ?? lensMountError}
          onSelect={(selection) => {
            const lens = lenses.find((item) => `${item.manufacturer}\t${item.model}` === selection);
            onChange({
              ...value,
              lensMake: lens?.manufacturer ?? '',
              lensModel: lens?.model ?? selection,
            });
          }}
        />
      ) : null}
      {catalogError ? <Text style={styles.error}>{catalogError}</Text> : null}
    </View>
  );
}

export function CaptureMetadataSummary({
  metadata,
  verified = true,
}: {
  metadata: CaptureMetadata;
  verified?: boolean;
}) {
  const lines = [
    metadata.cameraModel
      ? `Camera: ${metadata.cameraModel}`
      : '',
    metadata.lensModel || metadata.lensIdNumber
      ? `Lens: ${metadata.lensModel || metadata.lensIdNumber}`
      : '',
    [
      metadata.focalLengthMm === undefined ? '' : `${metadata.focalLengthMm} mm`,
      metadata.iso === undefined ? '' : `ISO ${metadata.iso}`,
      metadata.shutterSeconds === undefined ? '' : formatShutter(metadata.shutterSeconds),
      metadata.apertureFNumber === undefined ? '' : `f/${metadata.apertureFNumber}`,
    ].filter(Boolean).join(' · '),
  ].filter(Boolean);

  if (lines.length === 0) return null;
  return (
    <View style={styles.verifiedBox} accessibilityLabel="Capture metadata from the photo">
      <Text style={styles.verifiedTitle}>
        {verified ? 'Camera and settings · read from photo' : 'Camera and settings'}
      </Text>
      {lines.map((line) => <Text key={line} style={styles.verifiedText}>{line}</Text>)}
    </View>
  );
}

function formatShutter(seconds: number) {
  const reciprocal = Math.round(1 / seconds);
  return seconds < 1 && reciprocal > 0 && Math.abs(1 / reciprocal - seconds) <= seconds * 0.02
    ? `1/${reciprocal} s`
    : `${Number(seconds.toFixed(2))} s`;
}

const styles = StyleSheet.create({
  fields: {
    gap: spacing.md,
  },
  picker: {
    gap: spacing.xs,
    zIndex: 2,
  },
  label: {
    color: colors.text,
    fontSize: fontSize.small,
    fontWeight: '600',
  },
  input: {
    minHeight: 50,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    color: colors.text,
    fontSize: fontSize.body,
  },
  disabledInput: {
    backgroundColor: colors.surfaceRaised,
    color: colors.textMuted,
    borderColor: colors.border,
  },
  highlightInput: {
    borderColor: colors.accent,
    backgroundColor: colors.surfaceRaised,
  },
  errorInput: {
    borderColor: colors.danger,
  },
  suggestions: {
    maxHeight: 210,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
  },
  suggestionsContent: {
    paddingVertical: spacing.xs,
  },
  suggestion: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
  },
  suggestionText: {
    color: colors.text,
    fontSize: fontSize.small,
  },
  hint: {
    color: colors.textMuted,
    fontSize: fontSize.caption,
  },
  error: {
    color: colors.danger,
    fontSize: fontSize.caption,
  },
  verifiedBox: {
    gap: spacing.xs,
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceRaised,
  },
  verifiedTitle: {
    color: colors.textMuted,
    fontSize: fontSize.caption,
    fontWeight: '700',
  },
  verifiedText: {
    color: colors.textMuted,
    fontSize: fontSize.small,
  },
});
