/**
 * LAYERS — Onboarding Types
 * ==========================================
 * Types for the story-mode onboarding flow.
 *
 * FLOW:
 *   StoryIntro → LayerChoice → Permissions → FirstMission → Main app
 *
 * The flow runs ONCE per device (flag persisted via SecureStore).
 */

import { Layer } from "./index";

// ============================================================
// NAVIGATION
// ============================================================

export type OnboardingStackParamList = {
  StoryIntro: undefined;
  LayerChoice: undefined;
  Permissions: undefined;
  FirstMission: undefined;
};

// ============================================================
// STORY PAGES
// ============================================================

export interface StoryPage {
  /** Stem for onboarding.story.<key>_title / _body */
  key: "city" | "light" | "shadow" | "fog";
  emoji: string;
  /** Which theme this page previews. Drives background + accent colors. */
  theme: "light" | "shadow" | "neutral";
}

/**
 * Text lives in i18n/locales: a module-level string would be frozen in
 * whatever language was active at import time.
 *
 * The story-mode script — grounded in the masterplan philosophy:
 * "The city isn't flat. It's a stack of parallel worlds."
 */
export const STORY_PAGES: StoryPage[] = [
  {
    key: "city",
    emoji: "🌆",
    theme: "neutral",
  },
  {
    key: "light",
    emoji: "☀️",
    theme: "light",
  },
  {
    key: "shadow",
    emoji: "🌙",
    theme: "shadow",
  },
  {
    key: "fog",
    emoji: "🗺️",
    theme: "neutral",
  },
];

// ============================================================
// PERMISSIONS
// ============================================================

export type PermissionKey = "location" | "notifications";

export type PermissionStatus = "unknown" | "granted" | "denied";

export interface PermissionItem {
  key: PermissionKey;
  icon: string;
  /** Location is required for the core loop; notifications are optional. */
  required: boolean;
}

export const PERMISSION_ITEMS: PermissionItem[] = [
  {
    key: "location",
    icon: "📍",
    required: true,
  },
  {
    key: "notifications",
    icon: "🔔",
    required: false,
  },
];

// ============================================================
// FIRST MISSION
// ============================================================

export interface FirstMission {
  /** Stem for onboarding.first_mission.<key>_title / _desc */
  key: "mission1" | "mission2";
  icon: string;
  xpReward: number;
}

export const FIRST_MISSIONS: FirstMission[] = [
  {
    key: "mission1",
    icon: "🌫️",
    xpReward: 15, // XPEventType.EXPLORE_NEW_CHUNK — must match backend XP_VALUES
  },
  {
    key: "mission2",
    icon: "📍",
    xpReward: 25, // XPEventType.FIRST_CHECK_IN
  },
];

// Re-export for convenience in onboarding screens
export type { Layer };
