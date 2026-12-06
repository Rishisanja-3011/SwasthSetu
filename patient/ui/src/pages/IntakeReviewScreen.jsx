import { useTranslation } from 'react-i18next';
import React, { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Edit3, ShieldCheck, AlertTriangle } from 'lucide-react';
import { usePatient } from '../context/PatientContext';
import { patientApi } from '../services/patientApi';
import { intakeLanguageNames } from '../services/intakeLanguages';
import { intakeListFields, intakeTextFields, localIntakeValue, restoreReviewValue, reviewEntries } from '../utils/intakeReviewValues';

const listText = (value) => (Array.isArray(value) ? value.join(', ') : '');
const EMPTY_CLINICAL = {};

function Field({ label, value }) {
  const { t } = useTranslation();
  const displayValue = Array.isArray(value) ? listText(value) : String(value ?? '').trim();
  return <div><div style={{ fontSize: '0.68rem', fontWeight: 800, color: 'var(--slate-500)', textTransform: 'uppercase', marginBottom: 3 }}>{label}</div><div style={{ fontSize: '0.86rem', color: !displayValue ? 'var(--slate-400)' : 'var(--navy-900)', lineHeight: 1.45 }}>{displayValue || t('intakeReviewScreen.notRecorded')}</div></div>;
}

export function IntakeReviewScreen() {
  const { t, i18n } = useTranslation();
  const location = useLocation();
  const navigate = useNavigate();
  const { updateActiveEncounter } = usePatient();
  const doctor = location.state?.doctor;
  const encounter = location.state?.encounter;
  const visitType = location.state?.visitType || 'NEW';
  const inputMode = location.state?.inputMode || 'TEXT';
  const intake = location.state?.intake;
  const structuredRoot = intake?.structured_data || intake || {};
  const initialClinical = structuredRoot.clinical_intake || EMPTY_CLINICAL;
  const transcript = intake?.transcript || structuredRoot.transcript?.text || '';
  const [isEditing, setIsEditing] = useState(false);
  const [edits, setEdits] = useState({});
  const [allergyStatus, setAllergyStatus] = useState(initialClinical.allergy_status || 'UNKNOWN');
  const [urgency, setUrgency] = useState(initialClinical.urgency || '');
  const [translation, setTranslation] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const language = i18n.resolvedLanguage || 'en';
  const encounterId = encounter?.id;
  const termsToTranslate = useMemo(() => {
    if (language === 'en') return [];
    const terms = new Set();
    for (const field of intakeTextFields) {
      const entries = reviewEntries(initialClinical[field], field, (value) => localIntakeValue(value, field, t, language));
      entries.filter((entry) => !entry.label).forEach((entry) => terms.add(entry.original));
    }
    return [...terms];
  }, [initialClinical, language, t]);

  useEffect(() => {
    if (!doctor || !encounter || !intake) navigate('/');
  }, [doctor, encounter, intake, navigate]);

  useEffect(() => {
    if (!encounterId || !termsToTranslate.length) return;
    const controller = new AbortController();
    const showTranslations = (values) => {
      if (controller.signal.aborted) return;
      const labels = new Map(termsToTranslate.map((term, index) => [term, values?.[index] || '']));
      setTranslation({ language, terms: termsToTranslate, labels });
    };
    patientApi.translateIntake({ encounterId, language, terms: termsToTranslate, signal: controller.signal })
      .then(showTranslations)
      .catch(() => showTranslations());
    return () => controller.abort();
  }, [encounterId, language, termsToTranslate]);

  if (!doctor || !encounter || !intake) return null;

  const currentTranslation = translation?.language === language && translation.terms === termsToTranslate ? translation.labels : null;
  const editableEntries = (field) => reviewEntries(initialClinical[field], field, (value) => (
    localIntakeValue(value, field, t, language) || currentTranslation?.get(value) || value
  ));
  const updateField = (field, text) => {
    const entries = editableEntries(field);
    setEdits((current) => ({ ...current, [field]: { text, entries: current[field]?.entries || entries } }));
  };
  const editValue = (field) => edits[field]?.text ?? editableEntries(field).map((entry) => entry.label).join('\n');
  const reviewValue = (field) => {
    const isList = intakeListFields.includes(field);
    const original = initialClinical[field] ?? (isList ? [] : '');
    return edits[field] ? restoreReviewValue(edits[field], isList) : original;
  };
  const clinicalData = {
    ...Object.fromEntries(intakeTextFields.map((field) => [field, reviewValue(field)])),
    allergy_status: allergyStatus,
    urgency,
  };
  const hasClinicalInformation = Boolean(
    clinicalData.chief_complaint || clinicalData.duration || clinicalData.symptoms.length
      || clinicalData.negative_symptoms.length || clinicalData.relevant_history.length
      || clinicalData.medications.length || clinicalData.allergies.length
      || allergyStatus === 'NONE_REPORTED' || urgency,
  );
  const displayField = (field) => reviewEntries(clinicalData[field], field, (value) => (
    localIntakeValue(value, field, t, language) || currentTranslation?.get(value) || value
  )).map((entry) => entry.label);

  const handleConfirm = async () => {
    if (visitType === 'NEW' && !hasClinicalInformation) {
      setErrorMessage('intakeReviewScreen.empty');
      return;
    }
    setSubmitting(true);
    setErrorMessage('');
    try {
      const confirmed = await patientApi.confirmIntake({
        encounterId,
        inputMode,
        structuredData: { clinical_intake: clinicalData, transcript: { created_at: structuredRoot.transcript?.created_at } },
      });
      updateActiveEncounter({ ...encounter, ...confirmed.encounter, intake: confirmed.intake });
      navigate('/waiting', { replace: true });
    } catch {
      setErrorMessage('intakeReviewScreen.confirmFailed');
    } finally {
      setSubmitting(false);
    }
  };

  const notRecorded = t('intakeReviewScreen.notRecorded');
  const transcriptSource = structuredRoot.transcript?.source || intake.transcription_source;
  const selectedLanguage = structuredRoot.selected_language || intake.language;
  const detectedLanguage = structuredRoot.detected_language || intake.detected_language;
  const inputLanguage = transcriptSource === 'AZURE_SPEECH_CLIENT'
    ? t('symptomIntakeScreen.autoLanguage')
    : intakeLanguageNames[selectedLanguage] || selectedLanguage;
  const intakeCode = (value) => value ? t('intakeCodes.' + value, { defaultValue: value.replaceAll('_', ' ') }) : '';
  const confidence = structuredRoot.confidence || {};
  const provenance = structuredRoot.provenance || {};
  const reviewWarning = structuredRoot.extraction_status === 'REVIEW_REQUIRED'
    ? 'emptyReview'
    : provenance.structured_fields === 'DETERMINISTIC_FALLBACK' ? 'limitedReview' : '';
  const confidenceRows = [
    [t('intakeReviewScreen.overall'), confidence.overall], [t('intakeReviewScreen.transcription'), confidence.transcription], [t('intakeReviewScreen.language'), confidence.language],
    [t('intakeReviewScreen.complaint'), confidence.chief_complaint], [t('intakeReviewScreen.symptoms'), confidence.symptoms], [t('intakeReviewScreen.duration'), confidence.duration],
    [t('intakeReviewScreen.categories'), confidence.category], [t('intakeReviewScreen.allergies'), confidence.allergies], [t('intakeReviewScreen.urgency'), confidence.urgency],
  ];

  return (
    <div className="fade-in page-centered-container" style={{ maxWidth: 1040, padding: '8px 0' }}>
      <button onClick={() => navigate(-1)} className="btn btn-secondary" style={{ padding: '6px 12px', fontSize: '0.8rem', marginBottom: 16 }}><ArrowLeft size={14} />{' '}{t('intakeReviewScreen.back')}</button>
      <div className="page-heading" style={{ textAlign: 'center', marginBottom: 22 }}>
        <span style={{ fontSize: '0.74rem', fontWeight: 700, color: 'var(--teal-700)', backgroundColor: 'var(--teal-50)', padding: '4px 12px', borderRadius: 20, display: 'inline-block', marginBottom: 8 }}>{t('intakeReviewScreen.reviewRequired')}</span>
        <h2 style={{ fontSize: '1.4rem', color: 'var(--navy-900)', marginBottom: 4 }}>{t('intakeReviewScreen.title')}</h2>
        <p style={{ fontSize: '0.86rem', color: 'var(--slate-600)' }}>{t('intakeReviewScreen.instructions', { doctor: doctor.name })}</p>
      </div>

      <div className="intake-review-grid">
        <div>
          <div className="v-card" style={{ padding: 18, marginBottom: 16, borderLeft: '4px solid #3b82f6' }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 10, marginBottom: 10 }}><strong>{t('intakeReviewScreen.original')}</strong><span className="provenance-tag patient">{intakeCode(structuredRoot.transcript?.source) || t('intakeReviewScreen.reported')}</span></div>
            <div style={{ padding: '14px 16px', minHeight: 100, borderRadius: 9, backgroundColor: '#f8fafc', border: '1px dashed var(--slate-300)', fontSize: '0.92rem', lineHeight: 1.55, fontStyle: transcript ? 'italic' : 'normal' }} lang={detectedLanguage || undefined}>{transcript ? `“${transcript}”` : notRecorded}</div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginTop: 14 }}>
              <Field label={t('intakeReviewScreen.inputLanguage')} value={inputLanguage} />
              <Field label={t('intakeReviewScreen.detectedLanguage')} value={intakeLanguageNames[detectedLanguage] || detectedLanguage} />
              <Field label={t('intakeReviewScreen.languageMatch')} value={structuredRoot.language_match === null || structuredRoot.language_match === undefined ? '' : (structuredRoot.language_match ? t('intakeReviewScreen.yes') : t('intakeReviewScreen.no'))} />
              <Field label={t('intakeReviewScreen.inputMode')} value={intakeCode(inputMode)} />
              <Field label={t('intakeReviewScreen.transcriptSource')} value={intakeCode(transcriptSource)} />
              <Field label={t('intakeReviewScreen.pipeline')} value={structuredRoot.pipeline_version || intake.pipeline_version} />
            </div>
          </div>
          <div style={{ padding: '14px 16px', backgroundColor: '#f8fafc', borderRadius: 12, border: '1px solid var(--border-subtle)', fontSize: '0.8rem', color: 'var(--slate-600)', lineHeight: 1.45 }}><ShieldCheck size={18} color="var(--teal-600)" style={{ display: 'inline', marginRight: 6, verticalAlign: 'middle' }} />{t('intakeReviewScreen.whatIsShared')}</div>
        </div>

        <div className="v-card" style={{ padding: 20, border: '2px solid var(--teal-300)' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 16 }}><div><span className="provenance-tag ai">{t('intakeReviewScreen.structured')}</span><div style={{ fontSize: '0.76rem', color: 'var(--slate-500)', marginTop: 6 }}>{t('intakeReviewScreen.explicitOnly')}</div></div><button type="button" className="btn btn-secondary" onClick={() => setIsEditing((value) => !value)} style={{ padding: '4px 10px', fontSize: '0.78rem' }}><Edit3 size={14} />{isEditing ? t('intakeReviewScreen.done') : t('intakeReviewScreen.edit')}</button></div>
          {reviewWarning && <div role="alert" style={{ padding: '10px 12px', marginBottom: 14, borderRadius: 8, backgroundColor: '#fff7ed', border: '1px solid #fed7aa', color: '#9a3412', fontSize: '0.8rem' }}><AlertTriangle size={15} style={{ verticalAlign: 'middle', marginRight: 5 }} />{t('intakeReviewScreen.' + reviewWarning)}</div>}
          {termsToTranslate.length > 0 && (!currentTranslation || termsToTranslate.some((term) => !currentTranslation.get(term))) && (
            <p role="status" style={{ fontSize: '0.8rem', color: 'var(--slate-600)', marginBottom: 12 }}>
              {t(currentTranslation ? 'intakeValues.translationUnavailable' : 'intakeValues.translating')}
            </p>
          )}
          {!isEditing ? <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px 20px' }}>
            {intakeTextFields.map((field) => (
              <Field key={field} label={t('intakeReviewScreen.' + (field === 'chief_complaint' ? 'complaint' : field))} value={displayField(field)} />
            ))}
            <Field label={t('intakeReviewScreen.allergyStatus')} value={intakeCode(allergyStatus)} />
            <Field label={t('intakeReviewScreen.urgency')} value={intakeCode(urgency)} />
          </div> : <div style={{ display: 'grid', gap: 11 }}>
            <label>{t('intakeReviewScreen.complaint')}<input value={editValue('chief_complaint')} onChange={(event) => updateField('chief_complaint', event.target.value)} /></label>
            <label>{t('intakeReviewScreen.duration')}<input value={editValue('duration')} onChange={(event) => updateField('duration', event.target.value)} /></label>
            {intakeListFields.map((field) => <label key={field}>{t('intakeReviewScreen.' + field)}<textarea rows={2} value={editValue(field)} onChange={(event) => updateField(field, event.target.value)} placeholder={t('intakeReviewScreen.listPlaceholder')} /></label>)}
            <label>{t('intakeReviewScreen.allergyStatus')}<select value={allergyStatus} onChange={(event) => setAllergyStatus(event.target.value)}><option value="UNKNOWN">{t('intakeReviewScreen.allergyUnknown')}</option><option value="NONE_REPORTED">{t('intakeReviewScreen.noAllergy')}</option><option value="REPORTED">{t('intakeReviewScreen.hasAllergy')}</option></select></label>
            <label>{t('intakeReviewScreen.urgency')}<select value={urgency} onChange={(event) => setUrgency(event.target.value)}><option value="">{t('intakeReviewScreen.notStated')}</option><option value="LOW">{t('intakeReviewScreen.low')}</option><option value="MODERATE">{t('intakeReviewScreen.moderate')}</option><option value="HIGH">{t('intakeReviewScreen.high')}</option><option value="EMERGENCY">{t('intakeReviewScreen.emergency')}</option></select></label>
          </div>}

          <div style={{ marginTop: 18, paddingTop: 12, borderTop: '1px solid var(--slate-100)' }}><strong style={{ fontSize: '0.78rem' }}>{t('intakeReviewScreen.confidence')}</strong><div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>{confidenceRows.map(([label, value]) => <span key={label} style={{ padding: '3px 7px', borderRadius: 5, backgroundColor: 'var(--slate-50)', color: 'var(--slate-600)', fontSize: '0.7rem' }}>{label}: {Number.isFinite(Number(value)) && Number(value) > 0 ? `${Math.round(Number(value) * 100)}%` : notRecorded}</span>)}</div><div style={{ fontSize: '0.72rem', color: 'var(--slate-500)', marginTop: 8 }}>{t('intakeReviewScreen.provenance', { original: intakeCode(provenance.original_text) || notRecorded, language: intakeCode(provenance.detected_language) || notRecorded, fields: intakeCode(provenance.structured_fields) || notRecorded })}</div></div>
        </div>
      </div>

      {errorMessage && <div role="alert" style={{ marginTop: 16, padding: '12px 14px', borderRadius: 10, backgroundColor: '#fff7ed', border: '1px solid #fed7aa', color: '#9a3412', fontSize: '0.84rem' }}><AlertTriangle size={16} style={{ verticalAlign: 'middle', marginRight: 6 }} />{t(errorMessage)}</div>}
      <button type="button" className="btn btn-primary btn-block btn-lg" disabled={submitting || (visitType === 'NEW' && !hasClinicalInformation)} onClick={handleConfirm} style={{ marginTop: 18 }}><CheckCircle2 size={20} />{submitting ? t('intakeReviewScreen.confirming') : t('intakeReviewScreen.confirm')}</button>
      <p style={{ textAlign: 'center', fontSize: '0.78rem', color: 'var(--slate-500)', lineHeight: 1.4, marginTop: 10 }}>{t('intakeReviewScreen.afterConfirmation')}</p>
    </div>
  );
}
