import { router, useFocusEffect, useNavigation } from "expo-router";
import { useCallback, useEffect, useLayoutEffect, useState } from "react";
import { View, Text } from "react-native";

import HeaderButton from "@/components/HeaderButton";
import PhotoGrid from "@/components/PhotoGrid";
import ProfileHeader from "@/components/ProfileHeader";
import SegmentedTabs, { SegmentOption } from "@/components/SegmentedTabs";
import StateMessage from "@/components/StateMessage";
import { useApp } from "@/context/AppContext";
import { Post } from "@/types/models";
import { colors, fontSize } from "@/constants/theme";

type ProfileSection = "posts" | "saved";

const SECTIONS: SegmentOption<ProfileSection>[] = [
  { key: "posts", label: "My posts", icon: "grid-outline" },
  { key: "saved", label: "Saved", icon: "bookmark-outline" },
];

export default function ProfileScreen() {
  const { data, currentUser, getFollowerCount, loadUserPosts, loadSavedPosts } = useApp();
  const navigation = useNavigation();

  const [section, setSection] = useState<ProfileSection>("posts");
  const [myPosts, setMyPosts] = useState<Post[]>([]);
  const [savedPosts, setSavedPosts] = useState<Post[]>([]);
  const [loadError, setLoadError] = useState("");

  useFocusEffect(useCallback(() => {
    let active = true;
    Promise.all([loadUserPosts(currentUser.id), loadSavedPosts()])
      .then(([posts, saved]) => { if (active) { setMyPosts(posts); setSavedPosts(saved); setLoadError(""); } })
      .catch((error) => { if (active) setLoadError(error instanceof Error ? error.message : 'Could not load your profile.'); });
    return () => { active = false; };
  }, [currentUser.id, loadUserPosts, loadSavedPosts]));
  useEffect(() => {
    if (section !== "saved") return;
    loadSavedPosts().then((posts) => { setSavedPosts(posts); setLoadError(""); })
      .catch((error) => setLoadError(error instanceof Error ? error.message : 'Could not load saved photos.'));
  }, [section, loadSavedPosts]);
  const visibleMyPosts = myPosts.filter((post) => data.posts.some((item) => item.id === post.id));
  const visibleSavedPosts = savedPosts.filter((post) => data.savedPostIds.includes(post.id));

  // Settings button in the header (profile details, photo, tips tour and logout).
  useLayoutEffect(() => {
    navigation.setOptions({
      headerRight: () => (
        <HeaderButton
          icon="settings-outline"
          label="Settings"
          onPress={() => router.push("/settings")}
        />
      ),
    });
  });

  const header = (
    <View>
      <ProfileHeader
        user={currentUser}
        postCount={visibleMyPosts.length}
        followerCount={getFollowerCount(currentUser)}
        followingCount={currentUser.followingCount ?? data.followingUserIds.length}
        isOwnProfile
      />
      <SegmentedTabs
        options={SECTIONS}
        selected={section}
        onSelect={setSection}
      />
    </View>
  );

  if (loadError) return <View style={{ padding: 24 }}><Text style={{ color: colors.danger, fontSize: fontSize.small }}>{loadError}</Text></View>;

  if (section === "saved") {
    return (
      <PhotoGrid
        posts={visibleSavedPosts}
        header={header}
        emptyState={
          <StateMessage
            icon="bookmark-outline"
            title="Nothing saved yet"
            message="Tap the bookmark on any photo to keep it here for inspiration."
            actionLabel="Browse the feed"
            onAction={() => router.navigate("/")}
          />
        }
      />
    );
  }

  return (
    <PhotoGrid
      posts={visibleMyPosts}
      header={header}
      emptyState={
        <StateMessage
          icon="camera-outline"
          title="You have not posted yet"
          message="Share your first photo and get feedback from the community."
          actionLabel="Share a photo"
          onAction={() => router.push("/post/new")}
        />
      }
    />
  );
}
