import { Ionicons } from '@expo/vector-icons';
import { ComponentProps, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import Button from '@/components/Button';
import { colors, fontSize, radius, spacing } from '@/constants/theme';

type Tip = {
  icon: ComponentProps<typeof Ionicons>['name'];
  title: string;
  text: string;
};

const TIPS: Tip[] = [
  {
    icon: 'aperture',
    title: 'Welcome to Aperture',
    text: 'A friendly place to share your photos and get real feedback, whatever camera you use.',
  },
  {
    icon: 'home-outline',
    title: 'Your home feed',
    text: 'Photos from people you follow, mixed with suggestions. Like, comment or save as you scroll, and tap Follow on anyone new.',
  },
  {
    icon: 'search-outline',
    title: 'Explore and search',
    text: 'Tap the search icon to browse every photo. Filter by category, and scroll up anytime to bring back the search bar.',
  },
  {
    icon: 'add-circle-outline',
    title: 'Share your work',
    text: 'Tap the round yellow + in the bottom bar to post a photo. Say what feedback you are looking for.',
  },
  {
    icon: 'person-circle-outline',
    title: 'Make it yours',
    text: 'Tap your photo in the bottom bar to see your posts and saved photos. The gear opens Settings for your profile photo and details.',
  },
];

type TipsTourProps = {
  visible: boolean;
  onFinish: () => void; // called when the user skips or reaches the end
};

// A short step-by-step introduction shown to new users.
export default function TipsTour({ visible, onFinish }: TipsTourProps) {
  const [step, setStep] = useState(0);

  const tip = TIPS[step];
  const isLast = step === TIPS.length - 1;

  function finish() {
    onFinish();
    setStep(0); // start from the first tip if the tour is opened again
  }

  function next() {
    if (isLast) finish();
    else setStep(step + 1);
  }

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={finish}>
      <View style={styles.backdrop}>
        <View style={styles.card} accessibilityViewIsModal>
          <Pressable accessibilityRole="button" accessibilityLabel="Skip tips" hitSlop={10} onPress={finish} style={styles.skip}>
            <Text style={styles.skipText}>Skip</Text>
          </Pressable>

          <View style={styles.iconCircle}>
            <Ionicons name={tip.icon} size={40} color={colors.accent} />
          </View>
          <Text style={styles.title}>{tip.title}</Text>
          <Text style={styles.text}>{tip.text}</Text>

          {/* One dot per tip; the current one is yellow. */}
          <View style={styles.dots} accessibilityLabel={`Tip ${step + 1} of ${TIPS.length}`}>
            {TIPS.map((item, index) => (
              <View key={item.title} style={[styles.dot, index === step && styles.dotActive]} />
            ))}
          </View>

          <View style={styles.actions}>
            {step > 0 && (
              <View style={styles.action}>
                <Button label="Back" variant="secondary" onPress={() => setStep(step - 1)} />
              </View>
            )}
            <View style={styles.action}>
              <Button label={isLast ? 'Start exploring' : 'Next'} onPress={next} />
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'center',
    padding: spacing.xl,
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
  },
  card: {
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.xl,
    paddingTop: spacing.xxl,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceRaised,
  },
  skip: {
    position: 'absolute',
    top: spacing.lg,
    right: spacing.lg,
  },
  skipText: {
    color: colors.textMuted,
    fontSize: fontSize.small,
    fontWeight: '600',
  },
  iconCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
  },
  title: {
    color: colors.text,
    fontSize: fontSize.title,
    fontWeight: '700',
    textAlign: 'center',
  },
  text: {
    color: colors.textMuted,
    fontSize: fontSize.body,
    lineHeight: 22,
    textAlign: 'center',
  },
  dots: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginVertical: spacing.sm,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.border,
  },
  dotActive: {
    width: 20,
    backgroundColor: colors.accent,
  },
  actions: {
    flexDirection: 'row',
    gap: spacing.md,
    alignSelf: 'stretch',
  },
  action: {
    flex: 1,
  },
});
