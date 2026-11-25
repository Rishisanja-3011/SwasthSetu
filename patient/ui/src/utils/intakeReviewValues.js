export const intakeListFields = [
  'symptoms', 'negative_symptoms', 'possible_symptom_categories',
  'relevant_history', 'medications', 'allergies',
];

export const intakeTextFields = ['chief_complaint', 'duration', ...intakeListFields];

export function localIntakeValue(value, field, t, language) {
  if (field === 'possible_symptom_categories') {
    return t('intakeValues.' + value, { defaultValue: value });
  }
  if (language === 'en') return value;

  const normalized = value.trim().toLowerCase();
  if (field === 'duration') {
    const match = /^(\d+) (hour|day|week|month|year)s?$/.exec(normalized);
    if (match) {
      const count = Number(match[1]);
      return t('intakeValues.duration.' + match[2], {
        count,
        number: new Intl.NumberFormat(language, { useGrouping: false }).format(count),
      });
    }
  }

  return t('intakeValues.' + normalized, { defaultValue: '' });
}

export function reviewEntries(value, field, translateValue) {
  const values = Array.isArray(value) ? value : [value];
  return values.filter(Boolean).map((original) => ({
    original,
    label: translateValue(original, field),
  }));
}

export function restoreReviewValue(edit, isList) {
  const values = isList ? edit.text.split(/\r?\n/).map((item) => item.trim()).filter(Boolean) : [edit.text.trim()];
  const originals = values.flatMap((value) => {
    const matches = edit.entries.filter((entry) => entry.label === value);
    return matches.length ? [...new Set(matches.map((entry) => entry.original))] : [value];
  });
  return isList ? [...new Set(originals)] : originals[0];
}
