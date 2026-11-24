import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { colors, fontSize, spacing } from '@/constants/theme';

const HIGHLIGHTS = [
  { icon: 'chatbubbles-outline', text: 'Get real feedback from people who shoot' },
  { icon: 'camera-outline', text: 'Phone, mirrorless or DSLR: all gear welcome' },
  { icon: 'shield-checkmark-outline', text: 'Your name stays on your work' },
] as const;

// Welcome screen: the first thing a logged-out user sees.
export default function WelcomeScreen() {
  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.hero}>
        <View style={styles.logo}>
          <Ionicons name="aperture" size={64} color={colors.accent} />
        </View>
        <Text style={styles.name}>Aperture</Text>
        <Text style={styles.tagline}>A friendly place to share photos and grow as a photographer.</Text>
      </View>

      <View style={styles.highlights}>
        {HIGHLIGHTS.map((item) => (
          <View key={item.text} style={styles.highlight}>
            <Ionicons name={item.icon} size={22} color={colors.accent} />
            <Text style={styles.highlightText}>{item.text}</Text>
          </View>
        ))}
      </View>

      <Button label="Get started" icon="arrow-forward" onPress={() => router.push('/login')} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
    padding: spacing.xl,
    justifyContent: 'space-between',
  },
  hero: {
    alignItems: 'center',
    marginTop: spacing.xxl * 2,
    gap: spacing.md,
  },
  logo: {
    width: 112,
    height: 112,
    borderRadius: 56,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.sm,
  },
  name: {
    color: colors.text,
    fontSize: fontSize.display,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  tagline: {
    color: colors.textMuted,
    fontSize: fontSize.body,
    textAlign: 'center',
    lineHeight: 24,
    maxWidth: 300,
  },
  highlights: {
    gap: spacing.lg,
  },
  highlight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  highlightText: {
    flex: 1,
    color: colors.text,
    fontSize: fontSize.body,
  },
});
