import React, { useState, useCallback } from "react";
import { View, Text, TouchableOpacity, StyleSheet } from "react-native";
import { useTranslation } from "react-i18next";

import { useAuthStore } from "../../store/authStore";
import { Colors } from "../../constants/colors";
import {
  setLanguage,
  getCurrentLanguage,
  AppLanguage,
} from "../../i18n";
import { haptics } from "../../utils/haptics";

const OPTIONS: { code: AppLanguage; label: string; flag: string }[] = [
  { code: "vi", label: "Tiếng Việt", flag: "🇻🇳" },
  { code: "en", label: "English", flag: "🇬🇧" },
];

function LanguagePicker() {
  const { t } = useTranslation();
  const { layer } = useAuthStore();
  const colors = Colors[layer.toLowerCase() as "light" | "shadow"];

  const [current, setCurrent] = useState<AppLanguage>(getCurrentLanguage());

  const handleSelect = useCallback(async (code: AppLanguage) => {
    if (code === getCurrentLanguage()) return;
    haptics.select();
    setCurrent(code);
    await setLanguage(code);
  }, []);

  return (
    <View>
      <Text style={[styles.sectionTitle, { color: colors.text }]}>
        {t("privacy.language_title")}
      </Text>
      <View style={styles.row}>
        {OPTIONS.map((option) => {
          const isActive = current === option.code;
          return (
            <TouchableOpacity
              key={option.code}
              style={[
                styles.option,
                {
                  backgroundColor: isActive
                    ? colors.primary
                    : (colors.surface ?? "rgba(128,128,128,0.08)"),
                  borderColor: isActive
                    ? colors.primary
                    : (colors.border ?? "rgba(128,128,128,0.25)"),
                },
              ]}
              onPress={() => handleSelect(option.code)}
              accessibilityRole="button"
              accessibilityLabel={t("a11y.switch_language", {
                language: option.label,
              })}
              accessibilityState={{ selected: isActive }}
            >
              <Text style={styles.flag}>{option.flag}</Text>
              <Text
                style={[
                  styles.label,
                  { color: isActive ? "#FFFFFF" : colors.text },
                ]}
              >
                {option.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  sectionTitle: {
    fontSize: 16,
    fontWeight: "800",
    marginTop: 20,
    marginBottom: 10,
  },
  row: {
    flexDirection: "row",
    gap: 10,
  },
  option: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1.5,
    borderRadius: 14,
    paddingVertical: 12,
    gap: 8,
  },
  flag: { fontSize: 18 },
  label: { fontSize: 14, fontWeight: "700" },
});

export default React.memo(LanguagePicker);
