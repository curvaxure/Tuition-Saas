import { createInstance } from 'i18next';
import { initReactI18next } from 'react-i18next';

import en from '../../locales/en.json';

// English only for now (architecture.md); every UI string lives in
// locales/en.json so another language can be added later.
export const resources = { en: { translation: en } } as const;

const i18n = createInstance();

void i18n.use(initReactI18next).init({
  resources,
  lng: 'en',
  fallbackLng: 'en',
  initAsync: false,
  interpolation: { escapeValue: false },
});

export default i18n;
