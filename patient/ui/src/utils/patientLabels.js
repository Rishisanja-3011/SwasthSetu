import i18n from 'i18next';

export function statusLabel(t, code) {
  const status = typeof code === 'string' ? code.toLowerCase() : '';
  if (!status) return t('statusLabels.unknown');
  return t('statusLabels.' + status, { defaultValue: code.replaceAll('_', ' ') });
}

export function reportTypeLabel(t, code, fallback = code) {
  return code ? t('reportTypes.' + code.toUpperCase(), { defaultValue: fallback }) : fallback;
}

export function patientLocale() {
  return i18n.resolvedLanguage === 'en' ? undefined : i18n.resolvedLanguage;
}

export function patientGenderLabel(t, gender) {
  const keys = { male: 'male', female: 'female', other: 'other', 'prefer not to say': 'decline' };
  const normalized = gender?.toLowerCase();
  return Object.hasOwn(keys, normalized) ? t(keys[normalized]) : gender;
}

const observationKeys = {
  'WBC (Total Leucocyte Count)': 'wbc',
  'RBC Count': 'rbc',
  'Platelet Count': 'platelets',
  'PCV / Hematocrit': 'hematocrit',
  pcv: 'hematocrit',
};

export function observationLabel(t, name) {
  if (!name || !patientLocale()) return name;
  const key = Object.hasOwn(observationKeys, name) ? observationKeys[name] : name.toLowerCase();
  return t('observationNames.' + key, { defaultValue: name });
}

export function orderingDoctorLabel(t, report) {
  if (report.ordering_doctor === 'Patient-initiated request') return t('reportDetailScreen.patientRequest');
  if (report.ordering_doctor === 'Ordering doctor unavailable') return t('reportDetailScreen.doctorUnavailable');
  return report.ordering_doctor;
}
