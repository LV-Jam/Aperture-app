import { Ionicons } from '@expo/vector-icons';
import { router, Tabs } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Avatar } from '@/components/Avatar';
import { TabIcon } from '@/components/TabIcon';
import { TipsTour } from '@/components/TipsTour';
import { colors } from '@/constants/theme';
import { useApp } from '@/context/AppContext';

// Bottom bar, left to right: Home, Search (Explore), Create (+), your profile photo.
export default function TabsLayout() {
  const { currentUser, isTourVisible, finishTour } = useApp();
  const insets = useSafeAreaInsets();

  return (
    <>
      {/* Shown over the tabs for new users, and again from Settings on request. */}
      <TipsTour visible={isTourVisible} onFinish={finishTour} />
      <Tabs
        screenOptions={{
          headerStyle: { backgroundColor: colors.background },
          headerTintColor: colors.text,
          headerShadowVisible: false,
          headerTitleStyle: { fontWeight: '700' },
          sceneStyle: { backgroundColor: colors.background },
          // Grow by the size of the phone's own navigation bar so it never covers the icons.
          // Tabs already adds the matching padding at the bottom.
          tabBarStyle: [styles.tabBar, { height: TAB_BAR_HEIGHT + insets.bottom }],
          tabBarItemStyle: styles.tabItem,
          tabBarActiveTintColor: colors.text,
          tabBarInactiveTintColor: TAB_ICON_INACTIVE,
          tabBarShowLabel: false, // icons only; screen readers still read each tab's title
        }}>
        <Tabs.Screen
          name="index"
          options={{
            title: 'Home',
            headerTitle: 'Aperture',
            tabBarIcon: ({ color, focused }) => (
              <TabIcon focused={focused}>
                <Ionicons name={focused ? 'home' : 'home-outline'} size={TAB_ICON_SIZE} color={color as string} />
              </TabIcon>
            ),
          }}
        />
        <Tabs.Screen
          name="explore"
          options={{
            title: 'Explore',
            tabBarAccessibilityLabel: 'Search and explore',
            tabBarIcon: ({ color, focused }) => (
              <TabIcon focused={focused}>
                <Ionicons name={focused ? 'search' : 'search-outline'} size={TAB_ICON_SIZE} color={color as string} />
              </TabIcon>
            ),
          }}
        />
        {/* The round "+" opens the New post form instead of switching tabs. */}
        <Tabs.Screen
          name="create"
          options={{
            title: 'Create',
            tabBarAccessibilityLabel: 'Create a new post',
            tabBarIcon: () => (
              <TabIcon focused={false}>
                <View style={styles.createButton}>
                  <Ionicons name="add" size={20} color={colors.text} />
                </View>
              </TabIcon>
            ),
          }}
          listeners={{
            tabPress: (event) => {
              event.preventDefault();
              router.push('/post/new');
            },
          }}
        />
        <Tabs.Screen
          name="profile"
          options={{
            title: 'Profile',
            tabBarIcon: ({ focused }) => (
              <TabIcon focused={focused}>
                <Avatar user={currentUser} size={TAB_ICON_SIZE} />
              </TabIcon>
            ),
          }}
        />
      </Tabs>
    </>
  );
}

const TAB_BAR_HEIGHT = 64; // without the phone's own navigation bar
const TAB_ICON_SIZE = 26;
const TAB_ICON_INACTIVE = '#8A8A8A';

const styles = StyleSheet.create({
  tabBar: {
    backgroundColor: colors.background,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  tabItem: {
    paddingTop: 10,
  },
  // A quiet outlined circle, the same size as the other icons.
  createButton: {
    width: TAB_ICON_SIZE,
    height: TAB_ICON_SIZE,
    borderRadius: TAB_ICON_SIZE / 2,
    borderWidth: 1.75,
    borderColor: colors.text,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
