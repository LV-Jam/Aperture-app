import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { FlatList, Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import Button from '@/components/Button';
import { EquipmentFields } from '@/components/EquipmentFields';
import TextField from '@/components/TextField';
import { colors, fontSize, radius, spacing } from '@/constants/theme';
import { CameraGear } from '@/types/models';

type GearOption = {
  index: number;
  label: string;
};

function GearDropdown({
  label,
  options,
  selectedIndex,
  onSelect,
}: {
  label: string;
  options: GearOption[];
  selectedIndex: number | null;
  onSelect: (index: number) => void;
}) {
  const [visible, setVisible] = useState(false);
  const selected = options.find((option) => option.index === selectedIndex);

  return (
    <View style={styles.dropdownField}>
      <Text style={styles.sectionTitle}>{label}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ expanded: visible }}
        onPress={() => setVisible(true)}
        style={styles.dropdownTrigger}>
        <Text style={[styles.dropdownValue, !selected && styles.placeholder]}>
          {selected?.label ?? `Choose ${label.toLowerCase()}`}
        </Text>
        <Ionicons name="chevron-down" size={18} color={colors.textMuted} />
      </Pressable>
      <Modal visible={visible} transparent animationType="fade" onRequestClose={() => setVisible(false)}>
        <Pressable style={styles.backdrop} onPress={() => setVisible(false)}>
          <Pressable style={styles.menu} onPress={(event) => event.stopPropagation()}>
            <Text style={styles.menuTitle}>{label}</Text>
            {options.length > 0 ? (
              <FlatList
                data={options}
                keyExtractor={(option) => String(option.index)}
                keyboardShouldPersistTaps="handled"
                renderItem={({ item }) => (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ selected: item.index === selectedIndex }}
                    onPress={() => {
                      onSelect(item.index);
                      setVisible(false);
                    }}
                    style={[styles.option, item.index === selectedIndex && styles.selectedOption]}>
                    <Text style={[styles.optionText, item.index === selectedIndex && styles.selectedOptionText]}>
                      {item.label}
                    </Text>
                  </Pressable>
                )}
              />
            ) : (
              <Text style={styles.emptyMessage}>No {label.toLowerCase()} saved yet.</Text>
            )}
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

export default function CameraGearList({
  cameras,
  lenses,
  onCamerasChange,
  onLensesChange,
  errors,
}: {
  cameras: CameraGear[];
  lenses: string[];
  onCamerasChange: (items: CameraGear[]) => void;
  onLensesChange: (items: string[]) => void;
  errors: Record<string, string>;
}) {
  const [selectedCameraIndex, setSelectedCameraIndex] = useState<number | null>(null);
  const [cameraDraft, setCameraDraft] = useState<CameraGear | null>(null);
  const [addingCamera, setAddingCamera] = useState(false);
  const [selectedLensIndex, setSelectedLensIndex] = useState<number | null>(null);
  const [lensDraft, setLensDraft] = useState<string | null>(null);
  const [addingLens, setAddingLens] = useState(false);

  const cameraOptions = cameras
    .map((camera, index) => ({
      index,
      label: [camera.cameraMake.trim(), camera.cameraModel.trim()].filter(Boolean).join(' ') || 'Unnamed camera',
    }))
    .sort((left, right) => left.label.localeCompare(right.label, undefined, { sensitivity: 'base' }));
  const lensOptions = lenses
    .map((lens, index) => ({ index, label: lens.trim() || 'Unnamed lens' }))
    .sort((left, right) => left.label.localeCompare(right.label, undefined, { sensitivity: 'base' }));
  const selectedCamera = selectedCameraIndex === null ? undefined : cameras[selectedCameraIndex];
  const selectedLens = selectedLensIndex === null ? undefined : lenses[selectedLensIndex];

  function uniqueCameras(items: CameraGear[]) {
    const seen = new Set<string>();
    return items.filter((camera) => {
      const key = camera.cameraModel.trim().normalize('NFKC').toLocaleLowerCase();
      if (!key) return true;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }

  function uniqueLenses(items: string[]) {
    const seen = new Set<string>();
    return items.filter((lens) => {
      const key = lens.trim().normalize('NFKC').toLocaleLowerCase();
      if (!key) return true;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }

  function saveCamera() {
    if (!cameraDraft?.cameraModel.trim()) return;
    const updated = uniqueCameras(addingCamera
      ? [...cameras, cameraDraft]
      : cameras.map((camera, index) => index === selectedCameraIndex ? cameraDraft : camera));
    const cameraKey = cameraDraft.cameraModel.trim().normalize('NFKC').toLocaleLowerCase();
    const nextIndex = updated.findIndex((camera) =>
      camera.cameraModel.trim().normalize('NFKC').toLocaleLowerCase() === cameraKey,
    );
    onCamerasChange(updated);
    setSelectedCameraIndex(nextIndex >= 0 ? nextIndex : null);
    setCameraDraft(null);
    setAddingCamera(false);
  }

  function saveLens() {
    const value = lensDraft?.trim();
    if (!value) return;
    const updated = uniqueLenses(addingLens
      ? [...lenses, value]
      : lenses.map((lens, index) => index === selectedLensIndex ? value : lens));
    const lensKey = value.normalize('NFKC').toLocaleLowerCase();
    const nextIndex = updated.findIndex((lens) =>
      lens.trim().normalize('NFKC').toLocaleLowerCase() === lensKey,
    );
    onLensesChange(updated);
    setSelectedLensIndex(nextIndex >= 0 ? nextIndex : null);
    setLensDraft(null);
    setAddingLens(false);
  }

  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>Cameras</Text>
      <Text style={styles.hint}>Select a camera to edit it.</Text>
      <GearDropdown
        label="Camera"
        options={cameraOptions}
        selectedIndex={selectedCameraIndex}
        onSelect={(index) => {
          setSelectedCameraIndex(index);
          setCameraDraft(null);
          setAddingCamera(false);
        }}
      />
      {selectedCamera && !cameraDraft ? (
        <View style={styles.actions}>
          <Button
            small
            label="Edit camera"
            variant="secondary"
            icon="create-outline"
            onPress={() => {
              setCameraDraft({ ...selectedCamera });
              setAddingCamera(false);
            }}
          />
          <Button
            small
            label="Remove"
            variant="ghost"
            icon="trash-outline"
            onPress={() => {
              onCamerasChange(cameras.filter((_, index) => index !== selectedCameraIndex));
              setSelectedCameraIndex(null);
            }}
          />
        </View>
      ) : null}
      <View style={styles.actions}>
        <Button
          small
          label="Add a camera"
          variant="secondary"
          icon="add"
          onPress={() => {
            setSelectedCameraIndex(null);
            setCameraDraft({ cameraMake: '', cameraModel: '' });
            setAddingCamera(true);
          }}
        />
      </View>
      {cameraDraft ? (
        <View style={styles.editor}>
          <EquipmentFields
            value={{ ...cameraDraft, lensMake: '', lensModel: '' }}
            hideLens
            onChange={(selection) => setCameraDraft({
              cameraMake: selection.cameraMake,
              cameraModel: selection.cameraModel,
            })}
            errors={{
              cameraMake: selectedCameraIndex === null
                ? ''
                : errors[`gearCameras.${selectedCameraIndex}.cameraMake`] ?? '',
              cameraModel: selectedCameraIndex === null
                ? ''
                : errors[`gearCameras.${selectedCameraIndex}.cameraModel`] ?? '',
            }}
          />
          <View style={styles.actions}>
            <Button
              small
              label={addingCamera ? 'Add camera' : 'Save camera'}
              icon="checkmark"
              onPress={saveCamera}
              disabled={!cameraDraft.cameraModel.trim()}
            />
            <Button
              small
              label="Cancel"
              variant="ghost"
              onPress={() => {
                setCameraDraft(null);
                setAddingCamera(false);
              }}
            />
          </View>
        </View>
      ) : null}
      {errors.gearCameras ? <Text style={styles.error}>{errors.gearCameras}</Text> : null}

      <Text style={styles.sectionTitle}>Lenses</Text>
      <Text style={styles.hint}>Select a lens to edit it.</Text>
      <GearDropdown
        label="Lens"
        options={lensOptions}
        selectedIndex={selectedLensIndex}
        onSelect={(index) => {
          setSelectedLensIndex(index);
          setLensDraft(null);
          setAddingLens(false);
        }}
      />
      {selectedLens !== undefined && lensDraft === null ? (
        <View style={styles.actions}>
          <Button
            small
            label="Edit lens"
            variant="secondary"
            icon="create-outline"
            onPress={() => {
              setLensDraft(selectedLens);
              setAddingLens(false);
            }}
          />
          <Button
            small
            label="Remove"
            variant="ghost"
            icon="trash-outline"
            onPress={() => {
              onLensesChange(lenses.filter((_, index) => index !== selectedLensIndex));
              setSelectedLensIndex(null);
            }}
          />
        </View>
      ) : null}
      <View style={styles.actions}>
        <Button
          small
          label="Add a lens"
          variant="secondary"
          icon="add"
          onPress={() => {
            setSelectedLensIndex(null);
            setLensDraft('');
            setAddingLens(true);
          }}
        />
      </View>
      {lensDraft !== null ? (
        <View style={styles.editor}>
          <TextField
            label="Lens"
            value={lensDraft}
            onChangeText={setLensDraft}
            maxLength={160}
            error={selectedLensIndex === null ? undefined : errors[`gearLenses.${selectedLensIndex}`]}
          />
          <View style={styles.actions}>
            <Button
              small
              label={addingLens ? 'Add lens' : 'Save lens'}
              icon="checkmark"
              onPress={saveLens}
              disabled={!lensDraft.trim()}
            />
            <Button
              small
              label="Cancel"
              variant="ghost"
              onPress={() => {
                setLensDraft(null);
                setAddingLens(false);
              }}
            />
          </View>
        </View>
      ) : null}
      {errors.gearLenses ? <Text style={styles.error}>{errors.gearLenses}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: spacing.sm,
  },
  sectionTitle: {
    color: colors.text,
    fontSize: fontSize.small,
    fontWeight: '600',
  },
  hint: {
    color: colors.textMuted,
    fontSize: fontSize.caption,
  },
  dropdownField: {
    gap: spacing.sm,
  },
  dropdownTrigger: {
    minHeight: 50,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  dropdownValue: {
    color: colors.text,
    fontSize: fontSize.body,
  },
  placeholder: {
    color: colors.textMuted,
  },
  backdrop: {
    flex: 1,
    justifyContent: 'center',
    padding: spacing.lg,
    backgroundColor: 'rgba(0,0,0,0.65)',
  },
  menu: {
    maxHeight: '80%',
    borderRadius: radius.lg,
    padding: spacing.md,
    backgroundColor: colors.background,
  },
  menuTitle: {
    padding: spacing.md,
    color: colors.text,
    fontSize: fontSize.title,
    fontWeight: '700',
  },
  option: {
    minHeight: 48,
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    borderRadius: radius.sm,
  },
  selectedOption: {
    backgroundColor: colors.surfaceRaised,
  },
  optionText: {
    color: colors.text,
    fontSize: fontSize.body,
  },
  selectedOptionText: {
    color: colors.accent,
    fontWeight: '700',
  },
  emptyMessage: {
    padding: spacing.md,
    color: colors.textMuted,
    fontSize: fontSize.small,
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  editor: {
    gap: spacing.md,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
  },
  error: {
    color: colors.danger,
    fontSize: fontSize.caption,
  },
});
