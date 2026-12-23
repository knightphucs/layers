// ===========================================
// LAYERS Profile Screen (Unified Version)
// ===========================================

import { useTranslation } from "react-i18next";
import React, { useState, useEffect, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  RefreshControl,
  Alert,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAuthStore } from "../../store/authStore";
import { Colors } from "../../constants/colors";
import { User } from "../../types";
import { profileService, ProfileStats } from "../../services/profile";
import {
  EditProfileModal,
  ProfileHeader,
  StatsGrid,
} from "../../components/profile";
import { BadgeGrid } from "../../components/gamification/BadgeGrid";
import NotificationPreferencesScreen from "./NotificationPreferencesScreen";
import ConnectionsScreen from "./ConnectionsScreen";
import PaperPlaneScreen from "./PaperPlaneScreen";
import TimeCapsuleScreen from "./TimeCapsuleScreen";
import MessagesContainer from "./MessagesContainer";
import AchievementsScreen from "./AchievementsScreen";
import PrivacySafetyScreen from "./PrivacySafetyScreen";
import { ProfileStatsSkeleton } from "../../components/common";

// ============================================================
// MENU ITEMS
// ============================================================

/** Labels are profile.menu_<key> / menu_<key>_desc. */
interface MenuItem {
  key: string;
  icon: string;
  action: "navigate" | "toggle" | "danger";
}

const MENU_ITEMS: MenuItem[] = [
  {
    key: "edit",
    icon: "✏️",
    action: "navigate",
  },
  {
    key: "connections",
    icon: "🤝",
    action: "navigate",
  },
  {
    key: "messages",
    icon: "💬",
    action: "navigate",
  },
  {
    key: "paper_plane",
    icon: "✈️",
    action: "navigate",
  },
  {
    key: "time_capsule",
    icon: "⏰",
    action: "navigate",
  },
  {
    key: "notifications",
    icon: "🔔",
    action: "navigate",
  },
  {
    key: "inventory",
    icon: "📦",
    action: "navigate",
  },
  {
    key: "achievements",
    icon: "🏆",
    action: "navigate",
  },
  {
    key: "privacy",
    icon: "🔒",
    action: "navigate",
  },
  {
    key: "logout",
    icon: "🚪",
    action: "danger",
  },
];

// ============================================================
// SCREEN
// ============================================================

export default function ProfileScreen() {
  const { layer, user, logout, updateUser } = useAuthStore();
  const { t } = useTranslation();
  const colors = Colors[layer.toLowerCase() as "light" | "shadow"];

  const [statsData, setStatsData] = useState<ProfileStats | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showNotificationPrefs, setShowNotificationPrefs] = useState(false);
  const [showConnections, setShowConnections] = useState(false);
  const [showPaperPlane, setShowPaperPlane] = useState(false);
  const [showTimeCapsule, setShowTimeCapsule] = useState(false);
  const [showMessages, setShowMessages] = useState(false);
  const [showAchievements, setShowAchievements] = useState(false);
  const [showPrivacySafety, setShowPrivacySafety] = useState(false);

  // ========================================================
  // LOAD DATA
  // ========================================================

  const loadProfileData = useCallback(async () => {
    try {
      const [profileRes, statsRes] = await Promise.allSettled([
        profileService.getProfile(),
        profileService.getStats(),
      ]);

      if (profileRes.status === "fulfilled") {
        updateUser(profileRes.value);
      }

      if (statsRes.status === "fulfilled") {
        setStatsData(statsRes.value);
      }
    } catch (error) {
      console.error("Failed to load profile data:", error);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [updateUser]);

  useEffect(() => {
    loadProfileData();
  }, [loadProfileData]);

  const handleRefresh = useCallback(() => {
    setIsRefreshing(true);
    loadProfileData();
  }, [loadProfileData]);

  // ========================================================
  // MENU HANDLERS
  // ========================================================

  const handleMenuPress = useCallback(
    (item: MenuItem) => {
      switch (item.key) {
        case "edit":
          setShowEditModal(true);
          break;
        case "connections":
          setShowConnections(true);
          break;
        case "messages":
          setShowMessages(true);
          break;
        case "paper_plane":
          setShowPaperPlane(true);
          break;
        case "time_capsule":
          setShowTimeCapsule(true);
          break;
        case "notifications":
          setShowNotificationPrefs(true);
          break;
        case "inventory":
          Alert.alert(
            `📦 ${t("profile.menu_inventory")}`,
            t("profile.inventory_soon"),
            [{ text: "OK" }],
          );
          break;
        case "achievements":
          setShowAchievements(true);
          break;
        case "privacy":
          setShowPrivacySafety(true);
          break;
        case "logout":
          Alert.alert(t("profile.menu_logout"), t("profile.logout_confirm"), [
            { text: t("common.cancel"), style: "cancel" },
            {
              text: t("profile.menu_logout"),
              style: "destructive",
              onPress: async () => {
                try {
                  await logout();
                } catch (error) {
                  console.error("Logout failed:", error);
                }
              },
            },
          ]);
          break;
      }
    },
    [logout, t],
  );

  const handleAvatarPress = useCallback(() => {
    setShowEditModal(true);
  }, []);

  // ========================================================
  // PROFILE SAVED
  // ========================================================

  const handleProfileSaved = useCallback(
    (updatedUser: User) => {
      updateUser(updatedUser);
    },
    [updateUser],
  );

  // ========================================================
  // RENDER GUARDS — SUB-SCREENS
  // ========================================================

  if (showTimeCapsule) {
    return <TimeCapsuleScreen onBack={() => setShowTimeCapsule(false)} />;
  }

  if (showPaperPlane) {
    return <PaperPlaneScreen onBack={() => setShowPaperPlane(false)} />;
  }

  if (showConnections) {
    return (
      <ConnectionsScreen
        onBack={() => setShowConnections(false)}
        onOpenMessages={() => {
          setShowConnections(false);
          setShowMessages(true);
        }}
      />
    );
  }

  if (showMessages) {
    return <MessagesContainer onBack={() => setShowMessages(false)} />;
  }

  if (showNotificationPrefs) {
    return (
      <NotificationPreferencesScreen
        onBack={() => setShowNotificationPrefs(false)}
      />
    );
  }

  if (showAchievements) {
    return <AchievementsScreen onBack={() => setShowAchievements(false)} />;
  }

  if (showPrivacySafety) {
    return <PrivacySafetyScreen onBack={() => setShowPrivacySafety(false)} />;
  }

  // ========================================================
  // LOADING STATE
  // ========================================================

  if (isLoading && !user) {
    return (
      <SafeAreaView
        style={[styles.container, { backgroundColor: colors.background }]}
      >
        <ProfileStatsSkeleton />
      </SafeAreaView>
    );
  }

  // ========================================================
  // MAIN RENDER
  // ========================================================

  const currentUser: User = user || {
    id: "",
    email: "",
    username: "anonymous",
    xp: 0,
    level: 1,
    reputation_score: 100,
    role: "USER" as const,
    is_active: true,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };

  return (
    <SafeAreaView
      style={[styles.container, { backgroundColor: colors.background }]}
      edges={["top"]}
    >
      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={handleRefresh}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
      >
        <ProfileHeader
          user={currentUser}
          onAvatarPress={handleAvatarPress}
          onEditPress={() => setShowEditModal(true)}
        />

        {statsData ? (
          <StatsGrid stats={statsData} />
        ) : isLoading ? (
          <ProfileStatsSkeleton />
        ) : null}

        <BadgeGrid />

        <View style={styles.menuContainer}>
          {MENU_ITEMS.map((item) => (
            <TouchableOpacity accessibilityRole="button"
              key={item.key}
              onPress={() => handleMenuPress(item)}
              style={[
                styles.menuItem,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border || "transparent",
                },
                item.action === "danger" && styles.menuItemDanger,
              ]}
              activeOpacity={0.7}
            >
              <Text style={styles.menuIcon}>{item.icon}</Text>
              <View style={styles.menuContent}>
                <Text
                  style={[
                    styles.menuTitle,
                    {
                      color: item.action === "danger" ? "#EF4444" : colors.text,
                    },
                  ]}
                >
                  {t(`profile.menu_${item.key}`)}
                </Text>
                <Text
                  style={[
                    styles.menuDescription,
                    { color: colors.textSecondary },
                  ]}
                >
                  {t(`profile.menu_${item.key}_desc`)}
                </Text>
              </View>
              {item.action !== "danger" && (
                <Text
                  style={[styles.menuChevron, { color: colors.textSecondary }]}
                >
                  ›
                </Text>
              )}
            </TouchableOpacity>
          ))}
        </View>

        <Text style={[styles.version, { color: colors.textSecondary }]}>
          LAYERS v1.0.0 — Founded by @Kazyy
        </Text>
      </ScrollView>

      {showEditModal && (
        <EditProfileModal
          visible={showEditModal}
          onClose={() => setShowEditModal(false)}
          user={currentUser}
          onSaved={handleProfileSaved}
        />
      )}
    </SafeAreaView>
  );
}

// ============================================================
// STYLES
// ============================================================

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
  },
  statsLoading: {
    paddingVertical: 40,
    alignItems: "center",
  },
  menuContainer: {
    paddingHorizontal: 16,
    paddingTop: 8,
    gap: 8,
  },
  menuItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingVertical: 14,
    borderRadius: 14,
    borderWidth: 1,
    gap: 12,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  menuItemDanger: {
    marginTop: 8,
  },
  menuIcon: {
    fontSize: 22,
    width: 32,
    textAlign: "center",
  },
  menuContent: {
    flex: 1,
  },
  menuTitle: {
    fontSize: 16,
    fontWeight: "600",
    marginBottom: 2,
  },
  menuDescription: {
    fontSize: 13,
    marginTop: 2,
  },
  menuChevron: {
    fontSize: 24,
    fontWeight: "300",
  },
  version: {
    textAlign: "center",
    fontSize: 12,
    paddingVertical: 32,
    marginBottom: 40,
  },
});
