import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import en from './locales/en.json';
import hi from './locales/hi.json';
import gu from './locales/gu.json';
import mr from './locales/mr.json';

export const languages = { en: 'English', hi: 'हिन्दी', gu: 'ગુજરાતી', mr: 'मराठी' };
const storageKey = 'swasthsetu_ui_language';

function rememberLanguage(language) {
  document.documentElement.lang = language;
  try {
    localStorage.setItem(storageKey, language);
  } catch {
    // Switching languages also works when browser storage is disabled.
  }
}

function savedLanguage() {
  try {
    return localStorage.getItem(storageKey);
  } catch {
    return null;
  }
}

const url = new URL(window.location.href);
const requestedLanguage = url.searchParams.get('lang');
const initialLanguage = [requestedLanguage, savedLanguage()].find(
  (language) => Object.hasOwn(languages, language),
) || 'en';

if (Object.hasOwn(languages, requestedLanguage)) {
  rememberLanguage(initialLanguage);
  url.searchParams.delete('lang');
  window.history.replaceState(window.history.state, '', url);
}

i18n.on('languageChanged', rememberLanguage);

export const translationsReady = i18n.use(initReactI18next).init({
  lng: initialLanguage,
  supportedLngs: Object.keys(languages),
  fallbackLng: 'en',
  resources: {
    en: { translation: en },
    hi: { translation: hi },
    gu: { translation: gu },
    mr: { translation: mr },
  },
  interpolation: { escapeValue: false },
});
