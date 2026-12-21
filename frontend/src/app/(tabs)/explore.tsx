import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Animated, Platform, StyleSheet, Text, View } from 'react-native';

import ChipRow from '@/components/ChipRow';
import PhotoGrid from '@/components/PhotoGrid';
import SearchBar from '@/components/SearchBar';
import StateMessage from '@/components/StateMessage';
import { colors, fontSize, spacing } from '@/constants/theme';
import { FeedFilter, useApp } from '@/context/AppContext';
import { CATEGORIES, Post } from '@/types/models';
import AppScreen from '@/components/AppScreen';

const FILTERS: FeedFilter[] = ['All', 'Following', ...CATEGORIES];

// Builds the animation that slides the search bar away when scrolling down
// and brings it back as soon as the user scrolls up.
function createSearchBarAnimation() {
  const scrollY = new Animated.Value(0);

  // Copies the scroll position into scrollY on every scroll event.
  const onScroll = Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], {
    useNativeDriver: Platform.OS !== 'web',
  });

  return { onScroll };
}

export default function ExploreScreen() {
  const { loadPosts } = useApp();

  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<FeedFilter>('All');
  const [visible, setVisible] = useState<Post[]>([]);
  const [loadingError, setLoadingError] = useState('');
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  useFocusEffect(useCallback(() => {
    let active = true;
    const timer = setTimeout(() => {
      setLoading(true);
      loadPosts(filter, query)
        .then((posts) => { if (active) { setVisible(posts); setLoadingError(''); } })
        .catch((error) => { if (active) setLoadingError(error instanceof Error ? error.message : 'Could not load photos.'); })
        .finally(() => { if (active) setLoading(false); });
    }, 250);
    return () => { active = false; clearTimeout(timer); };
  }, [filter, query, loadPosts]));

  // Created once, so the animation keeps its values between renders.
  const [searchBarAnimation] = useState(createSearchBarAnimation);

  function clearFilters() {
    setQuery('');
    setFilter('All');
  }
  function retryLoad() {
    setLoading(true);
    loadPosts(filter, query)
      .then((posts) => { setVisible(posts); setLoadingError(''); })
      .catch((error) => setLoadingError(error instanceof Error ? error.message : 'Could not load photos.'))
      .finally(() => setLoading(false));
  }

  const refreshResults = useCallback(async () => {
    setRefreshing(true);
    try {
      const posts = await loadPosts(filter, query);
      setVisible(posts);
      setLoadingError('');
    } catch (error) {
      setLoadingError(error instanceof Error ? error.message : 'Could not refresh photos.');
    } finally {
      setRefreshing(false);
    }
  }, [filter, loadPosts, query]);

  let emptyState;
  if (loadingError) {
    emptyState = <StateMessage icon="cloud-offline-outline" title="Could not load photos" message={loadingError} actionLabel="Try again" onAction={retryLoad} />;
  } else if (loading) {
    emptyState = <StateMessage loading title="Searching photos…" />;
  } else if (visible.length === 0 && filter === 'Following' && !query.trim()) {
    emptyState = (
      <StateMessage icon="people-outline" title="No photos from followed photographers"
        message="Follow photographers to see their photos here." actionLabel="Show all photos" onAction={clearFilters} />
    );
  } else if (visible.length === 0 && filter === 'All' && !query.trim()) {
    emptyState = <StateMessage icon="images-outline" title="No photos yet" message="Be the first to share something."
      actionLabel="Share a photo" onAction={() => router.push('/post/new')} />;
  } else if (visible.length === 0) {
    emptyState = (
      <StateMessage icon="search-outline" title="No matching photos"
        message={query ? `Nothing found for "${query.trim()}" in ${filter}.` : `No ${filter.toLowerCase()} photos yet.`}
        actionLabel="Clear search and filters" onAction={clearFilters} />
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
        refreshing={refreshing}
        onRefresh={refreshResults}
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
