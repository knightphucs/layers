/**
 * LAYERS - Haptic Feedback Utility
 * Adds physical feedback to important interactions
 *
 * WHY: Location-based apps feel MORE real with haptics.
 * When you unlock an artifact within 50m → BUZZ! Dopamine hit.
 *
 * USAGE:
 *   import { haptics } from '../utils/haptics';
 *   haptics.impact();        // Button press
 *   haptics.success();       // Artifact unlocked!
 *   haptics.error();         // Something failed
 *   haptics.selection();     // Tab change, toggle
 */

import * as Haptics from "expo-haptics";

const safe = (fn: () => Promise<void>) => {
  fn().catch(() => {
    /* fail open — no haptic engine, no problem */
  });
};

export const haptics = {
  /** Light tap - for button presses, toggles */
  impact: () => {
    safe(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium));
  },

  /** Light impact - subtle feedback */
  light: () => {
    safe(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light));
  },

  /** Heavy impact - important actions (artifact found!) */
  heavy: () => {
    safe(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy));
  },

  select: () => safe(() => Haptics.selectionAsync()),

  /** Medium thump — the Proof of Presence unlock moment. */
  unlock: () =>
    safe(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)),

  /** Success pattern - artifact unlocked, letter sent */
  success: () => {
    safe(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success));
  },

  /** Heavy + success double-tap — level-ups and badge unlocks. */
  levelUp: () =>
    safe(async () => {
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
      // a breath, then the confirmation — feels like "TA-da"
      await new Promise((r) => setTimeout(r, 120));
      await Haptics.notificationAsync(
        Haptics.NotificationFeedbackType.Success,
      );
    }),

  /** Error pattern - action failed */
  error: () => {
    safe(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error));
  },

  /** Warning pattern - approaching geo boundary */
  warning: () => {
    safe(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning));
  },

  /** Selection tick - tab changes, picker scrolling */
  selection: () => {
    safe(() => Haptics.selectionAsync());
  },

  /**
   * Custom pattern - for special moments
   * E.g., when entering a Glitch Zone in Shadow Layer
   */
  glitchZone: async () => {
    // Quick triple buzz - feels eerie!
    safe(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy));
    await new Promise((r) => setTimeout(r, 100));
    safe(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light));
    await new Promise((r) => setTimeout(r, 80));
    safe(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy));
  },

  /**
   * Heartbeat pattern - for emotional moments
   * E.g., when reading a letter from someone
   */
  heartbeat: async () => {
    safe(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium));
    await new Promise((r) => setTimeout(r, 150));
    safe(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy));
    await new Promise((r) => setTimeout(r, 400));
    safe(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium));
    await new Promise((r) => setTimeout(r, 150));
    safe(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy));
  },
};
