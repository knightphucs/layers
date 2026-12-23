/**
 * LAYERS — PrivacySafetyScreen
 * ==========================================
 * Closes the "Coming in Week 8!" alert. Three sections:
 *
 *   1. BLOCKED USERS — list + unblock (GET/DELETE /users/.../block)
 *   2. YOUR DATA — what we store, in plain language
 *   3. DANGER ZONE — permanent account deletion (App Store requirement!)
 *      Flow: Delete button → warning → type password → POST /auth/me/delete
 *      → logout(). Deliberately slow — deletion should never be one tap.
 *
 * PATTERN: render-guard sub-screen with onBack prop (like ConnectionsScreen).
 */

import { useTranslation } from "react-i18next";
import React, { useEffect, useState, useCallback } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Modal,
  ActivityIndicator,
  Alert,
  StyleSheet,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { useAuthStore } from "../../store/authStore";
import { usersService, BlockedUser } from "../../services/users";
import { getErrorMessage } from "../../services";
import { Colors } from "../../constants/colors";
import LanguagePicker from "../../components/common/LanguagePicker";
import { getDateLocale } from "../../i18n";
import { haptics } from "../../utils/haptics";

interface Props {
  onBack: () => void;
}

export default function PrivacySafetyScreen({ onBack }: Props) {
  const { layer, logout } = useAuthStore();
  const { t } = useTranslation();
  const colors = Colors[layer.toLowerCase() as "light" | "shadow"];

  // Block list state
  const [blocks, setBlocks] = useState<BlockedUser[]>([]);
  const [isLoadingBlocks, setIsLoadingBlocks] = useState(true);

  // Delete account state
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deletePassword, setDeletePassword] = useState("");
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  // ========================================================
  // BLOCK LIST
  // ========================================================

  const loadBlocks = useCallback(async () => {
    setIsLoadingBlocks(true);
    try {
      const data = await usersService.getBlocks();
      setBlocks(data.items);
    } catch (error) {
      console.error("Failed to load blocks:", error);
    } finally {
      setIsLoadingBlocks(false);
    }
  }, []);

  useEffect(() => {
    loadBlocks();
  }, [loadBlocks]);

  const handleUnblock = useCallback(
    (user: BlockedUser) => {
      Alert.alert(
        t("privacy.unblock_confirm_title"),
        t("privacy.unblock_confirm_body", { username: user.username }),
        [
          { text: t("common.cancel"), style: "cancel" },
          {
            text: t("privacy.unblock"),
            onPress: async () => {
              try {
                await usersService.unblockUser(user.user_id);
                // Optimistic removal
                setBlocks((prev) =>
                  prev.filter((b) => b.user_id !== user.user_id),
                );
              } catch (error) {
                Alert.alert(t("privacy.error_title"), getErrorMessage(error));
              }
            },
          },
        ],
      );
    },
    [t],
  );

  // ========================================================
  // DELETE ACCOUNT
  // ========================================================

  const handleDeleteConfirm = useCallback(async () => {
    if (deletePassword.length === 0) return;
    setIsDeleting(true);
    setDeleteError(null);
    try {
      await usersService.deleteAccount(deletePassword);
      // Account is gone — clear local session. No goodbye screen needed;
      // RootNavigator drops to Auth automatically.
      await logout();
    } catch (error) {
      haptics.error();
      const message = getErrorMessage(error);
      setDeleteError(
        message === "Password is incorrect"
          ? t("privacy.delete_wrong_password")
          : message,
      );
      setIsDeleting(false);
    }
  }, [deletePassword, logout, t]);

  return (
    <SafeAreaView
      style={[styles.container, { backgroundColor: colors.background }]}
      edges={["top"]}
    >
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={onBack}
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
          accessibilityRole="button"
          accessibilityLabel={t("a11y.go_back")}
        >
          <Text style={[styles.backArrow, { color: colors.text }]}>←</Text>
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: colors.text }]}>
          {t("privacy.title")}
        </Text>
        <View style={styles.headerSpacer} />
      </View>

      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        {/* ============ BLOCKED USERS ============ */}
        <Text style={[styles.sectionTitle, { color: colors.text }]}>
          {t("privacy.blocked_title")}
        </Text>
        <Text style={[styles.sectionDesc, { color: colors.textSecondary }]}>
          {t("privacy.blocked_desc")}
        </Text>

        {isLoadingBlocks ? (
          <ActivityIndicator
            size="small"
            color={colors.primary}
            style={styles.blockSpinner}
          />
        ) : blocks.length === 0 ? (
          <View
            style={[
              styles.emptyCard,
              { backgroundColor: colors.surface ?? colors.background },
            ]}
          >
            <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
              {t("privacy.blocked_empty")}
            </Text>
          </View>
        ) : (
          blocks.map((user) => (
            <View
              key={user.user_id}
              style={[
                styles.blockRow,
                {
                  backgroundColor: colors.surface ?? colors.background,
                  borderColor: colors.border ?? "rgba(128,128,128,0.25)",
                },
              ]}
            >
              <Text style={styles.blockAvatar}>👤</Text>
              <View style={styles.blockInfo}>
                <Text style={[styles.blockName, { color: colors.text }]}>
                  {user.username}
                </Text>
                <Text
                  style={[styles.blockDate, { color: colors.textSecondary }]}
                >
                  {t("privacy.blocked_on", {
                    date: new Date(user.blocked_at).toLocaleDateString(
                      getDateLocale(),
                    ),
                  })}
                </Text>
              </View>
              <TouchableOpacity
                style={[styles.unblockButton, { borderColor: colors.primary }]}
                onPress={() => handleUnblock(user)}
                accessibilityRole="button"
                accessibilityLabel={t("a11y.unblock", { username: user.username })}
              >
                <Text style={[styles.unblockText, { color: colors.primary }]}>
                  {t("privacy.unblock")}
                </Text>
              </TouchableOpacity>
            </View>
          ))
        )}

        {/* ============ YOUR DATA ============ */}
        <Text style={[styles.sectionTitle, { color: colors.text }]}>
          {t("privacy.data_title")}
        </Text>
        <View
          style={[
            styles.dataCard,
            { backgroundColor: colors.surface ?? colors.background },
          ]}
        >
          <Text style={[styles.dataText, { color: colors.textSecondary }]}>
            {t("privacy.data_body")}
          </Text>
        </View>

        <LanguagePicker />

        {/* ============ DANGER ZONE ============ */}
        <Text style={[styles.sectionTitle, { color: "#EF4444" }]}>
          {t("privacy.danger_title")}
        </Text>
        <TouchableOpacity
          style={styles.deleteButton}
          onPress={() => setShowDeleteModal(true)}
          accessibilityRole="button"
          accessibilityLabel={t("a11y.delete_account")}
        >
          <Text style={styles.deleteButtonText}>
            {t("privacy.delete_button")}
          </Text>
        </TouchableOpacity>
        <Text style={[styles.deleteHint, { color: colors.textSecondary }]}>
          {t("privacy.delete_hint")}
        </Text>
      </ScrollView>

      {/* ============ DELETE CONFIRM MODAL ============ */}
      <Modal
        visible={showDeleteModal}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!isDeleting) setShowDeleteModal(false);
        }}
      >
        <View style={styles.modalBackdrop}>
          <ScrollView
            style={[styles.modalFrame, { backgroundColor: colors.background }]}
            contentContainerStyle={styles.modalCard}
            keyboardShouldPersistTaps="handled"
          >
            <Text style={styles.modalEmoji}>⚠️</Text>
            <Text style={[styles.modalTitle, { color: colors.text }]}>
              {t("privacy.delete_modal_title")}
            </Text>
            <Text style={[styles.modalBody, { color: colors.textSecondary }]}>
              {t("privacy.delete_modal_body")}
            </Text>

            <TextInput
              style={[
                styles.modalInput,
                {
                  color: colors.text,
                  borderColor: colors.border ?? "rgba(128,128,128,0.4)",
                  backgroundColor: colors.surface ?? colors.background,
                },
              ]}
              placeholder={t("privacy.delete_password_placeholder")}
              placeholderTextColor={colors.textSecondary}
              secureTextEntry
              value={deletePassword}
              onChangeText={setDeletePassword}
              editable={!isDeleting}
              accessibilityLabel={t("a11y.password_confirm")}
            />

            {deleteError && (
              <Text style={styles.modalError}>{deleteError}</Text>
            )}

            <TouchableOpacity
              style={[
                styles.modalDeleteButton,
                { opacity: deletePassword.length === 0 || isDeleting ? 0.5 : 1 },
              ]}
              onPress={handleDeleteConfirm}
              disabled={deletePassword.length === 0 || isDeleting}
              accessibilityRole="button"
              accessibilityLabel={t("a11y.confirm_delete")}
            >
              {isDeleting ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Text style={styles.modalDeleteText}>
                  {t("privacy.delete_forever")}
                </Text>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.modalCancel}
              onPress={() => {
                setShowDeleteModal(false);
                setDeletePassword("");
                setDeleteError(null);
              }}
              disabled={isDeleting}
              accessibilityRole="button"
              accessibilityLabel={t("a11y.cancel_delete")}
            >
              <Text
                style={[styles.modalCancelText, { color: colors.textSecondary }]}
              >
                {t("common.cancel")}
              </Text>
            </TouchableOpacity>
          </ScrollView>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

// ============================================================
// STYLES
// ============================================================

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  backArrow: { fontSize: 24, fontWeight: "600" },
  headerTitle: {
    flex: 1,
    fontSize: 20,
    fontWeight: "800",
    textAlign: "center",
  },
  headerSpacer: { width: 24 },
  scroll: { paddingHorizontal: 20, paddingBottom: 32 },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "800",
    marginTop: 20,
    marginBottom: 6,
  },
  sectionDesc: { fontSize: 13, lineHeight: 19, marginBottom: 12 },
  blockSpinner: { marginVertical: 16 },
  emptyCard: { borderRadius: 14, padding: 18, alignItems: "center" },
  emptyText: { fontSize: 13 },
  blockRow: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderRadius: 14,
    padding: 12,
    marginBottom: 8,
    gap: 10,
  },
  blockAvatar: { fontSize: 24 },
  blockInfo: { flex: 1 },
  blockName: { fontSize: 14, fontWeight: "700" },
  blockDate: { fontSize: 11, marginTop: 2 },
  unblockButton: {
    borderWidth: 1.5,
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  unblockText: { fontSize: 12, fontWeight: "700" },
  dataCard: { borderRadius: 14, padding: 16 },
  dataText: { fontSize: 13, lineHeight: 20 },
  deleteButton: {
    backgroundColor: "#EF4444",
    borderRadius: 24,
    paddingVertical: 14,
    alignItems: "center",
    marginBottom: 8,
  },
  deleteButtonText: { color: "#FFFFFF", fontSize: 15, fontWeight: "700" },
  deleteHint: { fontSize: 12, lineHeight: 18, textAlign: "center" },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.6)",
    justifyContent: "center",
    padding: 24,
  },
  modalFrame: { flexGrow: 0, borderRadius: 20 },
  modalCard: { padding: 24, alignItems: "center" },
  modalEmoji: { fontSize: 44, marginBottom: 8 },
  modalTitle: { fontSize: 20, fontWeight: "800", marginBottom: 8 },
  modalBody: { fontSize: 14, lineHeight: 21, textAlign: "center" },
  modalInput: {
    alignSelf: "stretch",
    borderWidth: 1,
    borderRadius: 12,
    padding: 14,
    fontSize: 15,
    marginTop: 16,
  },
  modalError: {
    color: "#F87171",
    fontSize: 13,
    marginTop: 10,
    textAlign: "center",
  },
  modalDeleteButton: {
    alignSelf: "stretch",
    backgroundColor: "#EF4444",
    borderRadius: 22,
    paddingVertical: 14,
    alignItems: "center",
    marginTop: 16,
  },
  modalDeleteText: { color: "#FFFFFF", fontSize: 15, fontWeight: "800" },
  modalCancel: { marginTop: 12, padding: 8 },
  modalCancelText: { fontSize: 14, fontWeight: "600" },
});
