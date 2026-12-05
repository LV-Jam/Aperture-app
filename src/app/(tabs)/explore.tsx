import { router } from 'expo-router';
import { useState } from 'react';
import { Animated, Platform, StyleSheet, Text, View } from 'react-native';

import { ChipRow } from '@/components/ChipRow';
import { PhotoGrid } from '@/components/PhotoGrid';
import { SearchBar } from '@/components/SearchBar';
import { StateMessage } from '@/components/StateMessage';
import { colors, fontSize, spacing } from '@/constants/theme';
import { useApp } from '@/context/AppContext';
import { CATEGORIES } from '@/types/models';
import { FeedFilter, filterPosts, rankFeed } from '@/utils/feed';
import AppScreen from '@/components/AppScreen';

const FILTERS: FeedFilter[] = ['All', 'Following', ...CATEGORIES];

// Builds the animation that slides the search bar away when scrolling down
// and brings it back as soon as the user scrolls up.
function createSearchBarAnimation() {
  const scrollY = new Animated.Value(0);

  // Ignore the "bounce" past the top on iOS (negative scroll values).
  const scrollYFromTop = scrollY.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 1],
    extrapolateLeft: 'clamp',
  });

  // Copies the scroll position into scrollY on every scroll event.
  const onScroll = Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], {
    useNativeDriver: Platform.OS !== 'web',
  });

  return { onScroll };
}

export default function ExploreScreen() {
  const { data, getUser, getLikeCount } = useApp();

  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<FeedFilter>('All');

  // Created once, so the animation keeps its values between renders.
  const [searchBarAnimation] = useState(createSearchBarAnimation);

  // Explore is for discovering: rank by trending only, without the follow boost.
  const ranked = rankFeed(data.posts, [], getLikeCount);
  const visible = filterPosts(ranked, filter, query, data.followingUserIds, getUser);

  function clearFilters() {
    setQuery('');
    setFilter('All');
  }

  let emptyState;
  if (data.posts.length === 0) {
    emptyState = (
      <StateMessage
        icon="images-outline"
        title="No photos yet"
        message="Be the first to share something."
        actionLabel="Share a photo"
        onAction={() => router.push('/post/new')}
      />
    );
  } else if (filter === 'Following' && data.followingUserIds.length === 0 && !query) {
    emptyState = (
      <StateMessage
        icon="people-outline"
        title="You are not following anyone"
        message="Open a photographer's profile and tap Follow to see their photos here."
        actionLabel="Show all photos"
        onAction={clearFilters}
      />
    );
  } else {
    emptyState = (
      <StateMessage
        icon="search-outline"
        title="No matching photos"
        message={query ? `Nothing found for "${query.trim()}" in ${filter}.` : `No ${filter.toLowerCase()} photos yet.`}
        actionLabel="Clear search and filters"
        onAction={clearFilters}
      />
    );
  }

  const header = (
    <View style={styles.header}>
      <ChipRow options={FILTERS} selected={filter} onSelect={setFilter} />
      {visible.length > 0 && (
        <Text style={styles.count}>
          {visible.length} {visible.length === 1 ? 'photo' : 'photos'}
          {filter === 'All' && !query ? ' · trending first' : ''}
        </Text>
      )}
    </View>
  );

  return (
    <AppScreen style={styles.screen}>
      <View style={styles.searchArea}>
        <SearchBar value={query} onChangeText={setQuery} placeholder="Search titles, people, cameras…" />
      </View>
      <PhotoGrid
        posts={visible}
        header={header}
        emptyState={emptyState}
        onScroll={searchBarAnimation.onScroll}
      />
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  screen: {
    backgroundColor: colors.background,
  },
  searchArea: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.md,
  },
  header: {
    gap: spacing.md,
    paddingBottom: spacing.md,
  },
  count: {
    color: colors.textMuted,
    fontSize: fontSize.caption,
    paddingHorizontal: spacing.lg,
  },
});
