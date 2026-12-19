import { router, useNavigation } from "expo-router";
import { useLayoutEffect, useState } from "react";
import { View } from "react-native";

import HeaderButton from "@/components/HeaderButton";
import PhotoGrid from "@/components/PhotoGrid";
import ProfileHeader from "@/components/ProfileHeader";
import SegmentedTabs, { SegmentOption } from "@/components/SegmentedTabs";
import StateMessage from "@/components/StateMessage";
import { useApp } from "@/context/AppContext";

type ProfileSection = "posts" | "saved";

const SECTIONS: SegmentOption<ProfileSection>[] = [
  { key: "posts", label: "My posts", icon: "grid-outline" },
  { key: "saved", label: "Saved", icon: "bookmark-outline" },
];

export default function ProfileScreen() {
  const { data, currentUser, getFollowerCount } = useApp();
  const navigation = useNavigation();

  const [section, setSection] = useState<ProfileSection>("posts");

  const myPosts = data.posts
    .filter((post) => post.authorId === currentUser.id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  // Newest save first.
  const savedPosts = [...data.savedPostIds]
    .reverse()
    .map((postId) => data.posts.find((post) => post.id === postId))
    .filter((post) => post !== undefined);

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
        postCount={myPosts.length}
        followerCount={getFollowerCount(currentUser)}
        followingCount={data.followingUserIds.length}
        isOwnProfile
      />
      <SegmentedTabs
        options={SECTIONS}
        selected={section}
        onSelect={setSection}
      />
    </View>
  );

  if (section === "saved") {
    return (
      <PhotoGrid
        posts={savedPosts}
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
      posts={myPosts}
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
