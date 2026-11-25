import React from 'react';
import { useTranslation } from 'react-i18next';
import { languages } from '../i18n';

export function LanguageSelector() {
  const { i18n, t } = useTranslation();

  return (
    <select
      className="language-selector"
      aria-label={t('language')}
      value={i18n.resolvedLanguage || 'en'}
      onChange={(event) => i18n.changeLanguage(event.target.value)}
    >
      {Object.entries(languages).map(([code, name]) => (
        <option key={code} value={code} lang={code}>{name}</option>
      ))}
    </select>
  );
}
