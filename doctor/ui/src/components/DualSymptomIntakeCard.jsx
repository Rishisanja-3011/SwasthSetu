import React, { useState } from 'react';
import { Calendar, ChevronDown, ChevronUp, FileText, ShieldCheck, Sparkles, Volume2 } from 'lucide-react';

const EMPTY_VALUE = '— Not available yet —';

function displayValue(value) {
  if (Array.isArray(value)) return value.length ? value.join(', ') : EMPTY_VALUE;
  return value === undefined || value === null || String(value).trim() === '' ? EMPTY_VALUE : value;
}

function Field({ label, value, highlight = false }) {
  const shown = displayValue(value);
  return (
    <div style={{ minWidth: 0 }}>
      <div
        style={{
          fontSize: '0.68rem',
          fontWeight: 800,
          color: 'var(--muted-text)',
          textTransform: 'uppercase',
          letterSpacing: '0.04em',
          marginBottom: 3,
        }}
      >
        {label}
      </div>
      <div
        style={{
          fontSize: '0.86rem',
          fontWeight: highlight ? 750 : 650,
          color: shown === EMPTY_VALUE ? 'var(--slate-400)' : highlight ? 'var(--hospital-blue)' : 'var(--main-text)',
          lineHeight: 1.4,
        }}
      >
        {shown}
      </div>
    </div>
  );
}

export const DualSymptomIntakeCard = ({ intake }) => {
  const [showTechnicalDetails, setShowTechnicalDetails] = useState(false);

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
    <section style={{ marginBottom: 20 }} aria-label="Clinical intake">
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
          marginBottom: 10,
          flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <h3 style={{ fontSize: '1.08rem', fontWeight: 800, color: 'var(--main-text)', margin: 0 }}>
            Today's Patient Intake Summary
          </h3>
          <span
            style={{
              fontSize: '0.7rem',
              fontWeight: 700,
              padding: '2px 9px',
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
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span style={{ fontSize: '0.74rem', color: data.audio_deleted ? '#0D9488' : 'var(--muted-text)', fontWeight: 600 }}>
            {data.audio_deleted ? '✓ Raw audio deleted' : isVoice ? 'Transient audio (deleted after visit)' : 'No audio retained'}
          </span>
          <button
            type="button"
            onClick={() => setShowTechnicalDetails(!showTechnicalDetails)}
            className="btn-secondary"
            style={{
              padding: '4px 10px',
              fontSize: '0.72rem',
              borderRadius: 'var(--radius-full)',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 4,
            }}
          >
            <span>{showTechnicalDetails ? 'Compact View' : 'Full Provenance'}</span>
            {showTechnicalDetails ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
          </button>
        </div>
      </div>

      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: '22px',
        }}
      >
        {/* Card 1: Original Patient Intake */}
        <div
          className="v-card"
          style={{
            borderLeft: '4px solid var(--hospital-blue)',
            padding: '16px 20px',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
              marginBottom: 10,
              paddingBottom: 8,
              borderBottom: '1px solid var(--border-subtle)',
              flexWrap: 'wrap',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <div
                style={{
                  width: 26,
                  height: 26,
                  borderRadius: 6,
                  background: 'var(--lavender-soft)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                {isVoice ? <Volume2 size={15} color="var(--hospital-blue)" /> : <FileText size={15} color="var(--hospital-blue)" />}
              </div>
              <strong style={{ fontSize: '0.92rem', color: 'var(--main-text)' }}>
                Patient Verbatim Statement
              </strong>
            </div>
            <span
              style={{
                fontSize: '0.68rem',
                fontWeight: 800,
                color: 'var(--deep-indigo)',
                backgroundColor: 'var(--lavender-soft)',
                padding: '2px 7px',
                borderRadius: 6,
                fontFamily: 'var(--font-mono)',
              }}
            >
              {data.transcription_source || structuredData.transcript?.source || (isVoice ? 'VOICE' : 'TYPED')}
            </span>
          </div>

          <div
            style={{
              padding: '10px 14px',
              minHeight: 52,
              borderRadius: 'var(--radius-md)',
              backgroundColor: 'var(--surface-inset)',
              boxShadow: 'var(--neo-inset-sm)',
              border: '1px dashed var(--border-inset)',
              color: transcript ? 'var(--main-text)' : 'var(--slate-400)',
              fontSize: '0.9rem',
              lineHeight: 1.5,
              fontStyle: transcript ? 'italic' : 'normal',
            }}
          >
            {transcript ? `“${transcript}”` : EMPTY_VALUE}
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
              gap: 10,
              marginTop: 12,
            }}
          >
            <Field label="Language" value={data.selected_language || data.language || structuredData.selected_language} />
            <Field label="Input mode" value={data.input_mode ? String(data.input_mode).toUpperCase() : ''} />
            <Field label="Session Time" value={sessionDate ? new Date(sessionDate).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''} />
          </div>

          {showTechnicalDetails && (
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                gap: 10,
                marginTop: 12,
                paddingTop: 10,
                borderTop: '1px solid var(--border-subtle)',
              }}
            >
              <Field label="Detected language" value={data.detected_language || structuredData.detected_language} />
              <Field label="Language match" value={structuredData.language_match === null || structuredData.language_match === undefined ? '' : (structuredData.language_match ? 'Yes' : 'No')} />
              <Field label="Transcription confidence" value={confidence.transcription ? `${Math.round(confidence.transcription * 100)}%` : ''} />
              <Field label="Full created timestamp" value={sessionDate ? new Date(sessionDate).toLocaleString() : ''} />
            </div>
          )}
        </div>

        {/* Card 2: Structured Clinical Intake */}
        <div
          className="v-card"
          style={{
            borderLeft: '4px solid #0D9488',
            padding: '16px 20px',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
              marginBottom: 10,
              paddingBottom: 8,
              borderBottom: '1px solid var(--border-subtle)',
              flexWrap: 'wrap',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <div
                style={{
                  width: 26,
                  height: 26,
                  borderRadius: 6,
                  background: '#E6F7F2',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Sparkles size={15} color="#0D9488" />
              </div>
              <strong style={{ fontSize: '0.92rem', color: 'var(--main-text)' }}>
                Extracted Clinical Details
              </strong>
            </div>
            <span
              style={{
                fontSize: '0.68rem',
                fontWeight: 800,
                color: '#0D9488',
                backgroundColor: '#E6F7F2',
                padding: '2px 7px',
                borderRadius: 6,
                fontFamily: 'var(--font-mono)',
              }}
            >
              CONFIRMED
            </span>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
              gap: '12px 16px',
            }}
          >
            <Field label="Chief complaint" value={data.chief_complaint || clinical.chief_complaint} highlight />
            <Field label="Duration" value={data.duration || clinical.duration} />
            <Field label="Associated symptoms" value={data.symptoms?.length ? data.symptoms : clinical.symptoms} />
            <Field label="Allergies" value={data.allergies || clinical.allergies} />
          </div>

          {showTechnicalDetails && (
            <>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                  gap: '10px 14px',
                  marginTop: 12,
                  paddingTop: 10,
                  borderTop: '1px solid var(--border-subtle)',
                }}
              >
                <Field label="Possible categories" value={data.possible_symptom_categories || clinical.possible_symptom_categories} />
                <Field label="Negative symptoms" value={data.negative_symptoms || clinical.negative_symptoms} />
                <Field label="Allergy status" value={data.allergy_status || clinical.allergy_status} />
                <Field label="Relevant history" value={data.relevant_history || clinical.relevant_history} />
                <Field label="Medications" value={data.medications || clinical.medications} />
                <Field label="Urgency flag" value={data.urgency || clinical.urgency} />
                <Field label="Overall confidence" value={confidencePercent > 0 ? `${Math.round(confidencePercent * 100)}%` : ''} />
                <Field label="Pipeline version" value={data.pipeline_version || structuredData.pipeline_version} />
              </div>

              <div
                style={{
                  marginTop: 12,
                  paddingTop: 8,
                  borderTop: '1px solid var(--border-subtle)',
                  display: 'flex',
                  gap: 6,
                  alignItems: 'flex-start',
                  color: 'var(--muted-text)',
                  fontSize: '0.72rem',
                }}
              >
                <ShieldCheck size={14} color="var(--hospital-blue)" style={{ flexShrink: 0, marginTop: 1 }} />
                <span>
                  Provenance: original {provenance.original_text || EMPTY_VALUE}; language {provenance.detected_language || EMPTY_VALUE}; fields {provenance.structured_fields || EMPTY_VALUE}.
                </span>
              </div>
            </>
          )}
        </div>
      </div>
    </section>
  );
};
