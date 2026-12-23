/**
 * LAYERS — i18n Setup (Week 9 Day 5)
 * ==========================================
 * i18next + react-i18next with:
 *   - Device locale auto-detection (expo-localization)
 *   - Manual override persisted in SecureStore (same store as auth/onboarding)
 *   - vi is FIRST-CLASS: LAYERS targets Gen Z HCMC. en is the fallback.
 *
 * Requires:
 *   npm install i18next react-i18next
 *   npx expo install expo-localization
 *
 * WIRING (App.tsx — see SETUP.md):
 *   const [i18nReady, setI18nReady] = useState(false);
 *   useEffect(() => { initI18n().then(() => setI18nReady(true)); }, []);
 *   if (!i18nReady) return null; // splash is still visible — no flash
 *
 * USAGE in components:
 *   const { t } = useTranslation();
 *   <Text>{t("inbox.reply.send")}</Text>
 */

import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import * as Localization from "expo-localization";
import * as SecureStore from "expo-secure-store";

import en from "./locales/en.json";
import vi from "./locales/vi.json";

const LANGUAGE_KEY = "layers_language";

export type AppLanguage = "vi" | "en";
export const SUPPORTED_LANGUAGES: AppLanguage[] = ["vi", "en"];

// ============================================================
// INIT — call once from App.tsx before first render
// ============================================================

export async function initI18n(): Promise<void> {
  // 1. Saved preference wins
  let saved: string | null = null;
  try {
    saved = await SecureStore.getItemAsync(LANGUAGE_KEY);
  } catch {
    // fail open — fall through to device detection
  }

  // 2. Else: device language (vi devices get vi, everyone else en)
  const deviceLang = Localization.getLocales()[0]?.languageCode ?? "en";
  const initialLang: AppLanguage =
    saved === "vi" || saved === "en"
      ? (saved as AppLanguage)
      : deviceLang === "vi"
        ? "vi"
        : "en";

  await i18n.use(initReactI18next).init({
    resources: {
      en: { translation: en },
      vi: { translation: vi },
    },
    lng: initialLang,
    fallbackLng: "en",
    interpolation: {
      // React already escapes — double-escaping garbles Vietnamese diacritics
      escapeValue: false,
    },
    returnNull: false,
  });
}

// ============================================================
// SWITCH — used by LanguagePicker
// ============================================================

export async function setLanguage(lang: AppLanguage): Promise<void> {
  await i18n.changeLanguage(lang);
  try {
    await SecureStore.setItemAsync(LANGUAGE_KEY, lang);
  } catch {
    // fail open — worst case: device default on next launch
  }
}

export function getCurrentLanguage(): AppLanguage {
  return (i18n.language as AppLanguage) || "en";
}

/** BCP-47 locale for toLocaleDateString, following the app language. */
export function getDateLocale(): string {
  return i18n.language === "vi" ? "vi-VN" : "en-US";
}

export default i18n;
