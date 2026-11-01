import React from 'react';
import { Calendar, FileText, ShieldCheck, Sparkles, Volume2 } from 'lucide-react';

const EMPTY_VALUE = '— Not available yet —';

function displayValue(value) {
  if (Array.isArray(value)) return value.length ? value.join(', ') : EMPTY_VALUE;
  return value === undefined || value === null || String(value).trim() === '' ? EMPTY_VALUE : value;
}

function Field({ label, value }) {
  const shown = displayValue(value);
  return (
    <div style={{ minWidth: 0 }}>
      <div
        style={{
          fontSize: '0.7rem',
          fontWeight: 800,
          color: 'var(--muted-text)',
          textTransform: 'uppercase',
          letterSpacing: '0.04em',
          marginBottom: 4,
        }}
      >
        {label}
      </div>
      <div
        style={{
          fontSize: '0.88rem',
          fontWeight: 650,
          color: shown === EMPTY_VALUE ? 'var(--slate-400)' : 'var(--main-text)',
          lineHeight: 1.4,
        }}
      >
        {shown}
      </div>
    </div>
  );
}

export const DualSymptomIntakeCard = ({ intake }) => {
  const data = intake || {};
  const structuredData = data.structured_data && typeof data.structured_data === 'object' ? data.structured_data : {};
  const clinical = structuredData.clinical_intake && typeof structuredData.clinical_intake === 'object' ? structuredData.clinical_intake : structuredData;
  const transcript = data.raw_transcript || data.transcript || structuredData.transcript?.text || '';
  const confidence = structuredData.confidence && typeof structuredData.confidence === 'object' ? structuredData.confidence : {};
  const provenance = structuredData.provenance && typeof structuredData.provenance === 'object' ? structuredData.provenance : data.provenance || {};
  const sessionDate = data.session_created_at || data.created_at;
  const isVoice = data.input_mode === 'VOICE' || data.input_mode === 'voice';
  const confidencePercent = Number(confidence.overall ?? data.confidence);

  return (
    <section style={{ marginBottom: 24 }} aria-label="Clinical intake">
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
          marginBottom: 14,
          flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <h3 style={{ fontSize: '1.15rem', fontWeight: 800, color: 'var(--main-text)', margin: 0 }}>
            Dual Clinical Intake
          </h3>
          <span
            style={{
              fontSize: '0.72rem',
              fontWeight: 700,
              padding: '3px 10px',
              borderRadius: 'var(--radius-full)',
              backgroundColor: '#E6F7F2',
              color: '#0D9488',
              border: '1px solid rgba(255, 255, 255, 0.9)',
              boxShadow: 'var(--neo-inset-sm)',
            }}
          >
            ● Patient-Confirmed
          </span>
        </div>
        <span style={{ fontSize: '0.78rem', color: data.audio_deleted ? '#0D9488' : 'var(--muted-text)', fontWeight: 600 }}>
          {data.audio_deleted ? '✓ Raw audio deleted' : isVoice ? 'Transient raw audio (deleted upon encounter end)' : 'No audio retained'}
        </span>
      </div>

      <div className="dual-intake-grid">
        {/* Card 1: Original Patient Intake */}
        <div
          className="v-card"
          style={{
            borderLeft: '4px solid var(--hospital-blue)',
            padding: 24,
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
              marginBottom: 14,
              paddingBottom: 10,
              borderBottom: '1px solid var(--border-subtle)',
              flexWrap: 'wrap',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              {isVoice ? (
                <div style={{ width: 28, height: 28, borderRadius: 8, background: 'var(--lavender-soft)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Volume2 size={16} color="var(--hospital-blue)" />
                </div>
              ) : (
                <div style={{ width: 28, height: 28, borderRadius: 8, background: 'var(--lavender-soft)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <FileText size={16} color="var(--hospital-blue)" />
                </div>
              )}
              <strong style={{ fontSize: '0.98rem', color: 'var(--main-text)' }}>
                Original Patient Intake
              </strong>
            </div>
            <span
              style={{
                fontSize: '0.7rem',
                fontWeight: 800,
                color: 'var(--deep-indigo)',
                backgroundColor: 'var(--lavender-soft)',
                padding: '3px 8px',
                borderRadius: 8,
                fontFamily: 'var(--font-mono)',
              }}
            >
              {data.transcription_source || structuredData.transcript?.source || 'PATIENT_REPORTED'}
            </span>
          </div>

          <div
            style={{
              padding: '16px 18px',
              minHeight: 80,
              borderRadius: 'var(--radius-md)',
              backgroundColor: 'var(--surface-inset)',
              boxShadow: 'var(--neo-inset-sm)',
              border: '1px dashed var(--border-inset)',
              color: transcript ? 'var(--main-text)' : 'var(--slate-400)',
              fontSize: '0.95rem',
              lineHeight: 1.6,
              fontStyle: transcript ? 'italic' : 'normal',
            }}
          >
            {transcript ? `“${transcript}”` : EMPTY_VALUE}
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
              gap: 14,
              marginTop: 16,
            }}
          >
            <Field label="Selected language" value={data.selected_language || data.language || structuredData.selected_language} />
            <Field label="Detected language" value={data.detected_language || structuredData.detected_language} />
            <Field label="Language match" value={structuredData.language_match === null || structuredData.language_match === undefined ? '' : (structuredData.language_match ? 'Yes' : 'No')} />
            <Field label="Transcription confidence" value={confidence.transcription ? `${Math.round(confidence.transcription * 100)}%` : ''} />
            <Field label="Input mode" value={data.input_mode ? String(data.input_mode).toUpperCase() : ''} />
            <Field label="Session created" value={sessionDate ? new Date(sessionDate).toLocaleString() : ''} />
          </div>
        </div>

        {/* Card 2: Structured Clinical Intake */}
        <div
          className="v-card"
          style={{
            borderLeft: '4px solid #0D9488',
            padding: 24,
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
              marginBottom: 14,
              paddingBottom: 10,
              borderBottom: '1px solid var(--border-subtle)',
              flexWrap: 'wrap',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <div style={{ width: 28, height: 28, borderRadius: 8, background: '#E6F7F2', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Sparkles size={16} color="#0D9488" />
              </div>
              <strong style={{ fontSize: '0.98rem', color: 'var(--main-text)' }}>
                Structured Clinical Intake
              </strong>
            </div>
            <span
              style={{
                fontSize: '0.7rem',
                fontWeight: 800,
                color: '#0D9488',
                backgroundColor: '#E6F7F2',
                padding: '3px 8px',
                borderRadius: 8,
                fontFamily: 'var(--font-mono)',
              }}
            >
              CONFIRMED BY PATIENT
            </span>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
              gap: '16px 20px',
            }}
          >
            <Field label="Chief complaint" value={data.chief_complaint || clinical.chief_complaint} />
            <Field label="Duration" value={data.duration || clinical.duration} />
            <Field label="Possible categories" value={data.possible_symptom_categories || clinical.possible_symptom_categories} />
            <Field label="Associated symptoms" value={data.symptoms?.length ? data.symptoms : clinical.symptoms} />
            <Field label="Negative symptoms" value={data.negative_symptoms || clinical.negative_symptoms} />
            <Field label="Allergies" value={data.allergies || clinical.allergies} />
            <Field label="Allergy status" value={data.allergy_status || clinical.allergy_status} />
            <Field label="Relevant history" value={data.relevant_history || clinical.relevant_history} />
            <Field label="Medications" value={data.medications || clinical.medications} />
            <Field label="Urgency flag" value={data.urgency || clinical.urgency} />
            <Field label="Overall confidence" value={confidencePercent > 0 ? `${Math.round(confidencePercent * 100)}%` : ''} />
            <Field label="Pipeline version" value={data.pipeline_version || structuredData.pipeline_version} />
          </div>

          <div
            style={{
              marginTop: 18,
              paddingTop: 12,
              borderTop: '1px solid var(--border-subtle)',
              display: 'flex',
              gap: 8,
              alignItems: 'flex-start',
              color: 'var(--muted-text)',
              fontSize: '0.75rem',
            }}
          >
            <ShieldCheck size={15} color="var(--hospital-blue)" style={{ flexShrink: 0, marginTop: 1 }} />
            <span>
              Provenance: original {provenance.original_text || EMPTY_VALUE}; language {provenance.detected_language || EMPTY_VALUE}; fields {provenance.structured_fields || EMPTY_VALUE}. Only explicit patient statements are parsed.
            </span>
          </div>

          {provenance.field_provenance && (
            <div style={{ marginTop: 10, display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {Object.entries(provenance.field_provenance).map(([field, detail]) => {
                const source = typeof detail === 'string' ? detail : detail?.source;
                return (
                  <span
                    key={field}
                    style={{
                      fontSize: '0.7rem',
                      fontFamily: 'var(--font-mono)',
                      padding: '2px 8px',
                      background: 'var(--surface-inset)',
                      borderRadius: 6,
                      color: 'var(--muted-text)',
                      border: '1px solid var(--border-subtle)',
                    }}
                  >
                    {field}: {source || EMPTY_VALUE}
                  </span>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
