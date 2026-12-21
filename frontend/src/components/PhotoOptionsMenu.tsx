import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, fontSize, radius, spacing } from '@/constants/theme';

type Props = {
  loading?: boolean;
  onDownload: () => void;
};

export default function PhotoOptionsMenu({ loading = false, onDownload }: Props) {
  const [visible, setVisible] = useState(false);

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Photo options"
        accessibilityState={{ disabled: loading }}
        disabled={loading}
        onPress={() => setVisible(true)}
        style={styles.trigger}>
        <Ionicons name="ellipsis-horizontal" size={22} color={colors.text} />
      </Pressable>
      <Modal
        visible={visible}
        transparent
        animationType="fade"
        onRequestClose={() => setVisible(false)}>
        <View style={styles.overlay}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close photo options"
            onPress={() => setVisible(false)}
            style={StyleSheet.absoluteFill}
          />
          <View style={styles.menu}>
            <Pressable
              accessibilityRole="button"
              disabled={loading}
              onPress={() => {
                setVisible(false);
                onDownload();
              }}
              style={styles.item}>
              <Ionicons name="download-outline" size={20} color={colors.text} />
              <Text style={styles.label}>{loading ? 'Saving photo…' : 'Download photo'}</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={() => setVisible(false)}
              style={styles.cancel}>
              <Text style={styles.cancelLabel}>Cancel</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  trigger: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.56)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
  },
  menu: {
    width: '100%',
    maxWidth: 360,
    padding: spacing.md,
    gap: spacing.xs,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
  },
  item: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.md,
  },
  label: {
    color: colors.text,
    fontSize: fontSize.body,
    fontWeight: '600',
  },
  cancel: {
    alignItems: 'center',
    padding: spacing.md,
  },
  cancelLabel: {
    color: colors.textMuted,
    fontSize: fontSize.body,
  },
});
