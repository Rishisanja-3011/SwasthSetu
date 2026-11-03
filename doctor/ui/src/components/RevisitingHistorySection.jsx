import React from 'react';
import { History, FileText, FlaskConical, Shield, Calendar, UserCheck, ShieldCheck } from 'lucide-react';
import { doctorApi } from '../services/doctorApi';

const EMPTY_VALUE = '— Not available yet —';

function valueOrBlank(value) {
  if (Array.isArray(value)) return value.length ? value.join(', ') : EMPTY_VALUE;
  return value === undefined || value === null || String(value).trim() === '' ? EMPTY_VALUE : value;
}

function IntakeField({ label, value }) {
  return (
    <div>
      <div style={{ fontSize: '0.68rem', fontWeight: 800, color: 'var(--muted-text)', textTransform: 'uppercase', marginBottom: 3 }}>
        {label}
      </div>
      <div style={{ fontSize: '0.84rem', fontWeight: 650, color: valueOrBlank(value) === EMPTY_VALUE ? 'var(--slate-400)' : 'var(--main-text)' }}>
        {valueOrBlank(value)}
      </div>
    </div>
  );
}

export const RevisitingHistorySection = ({
  priorNotes = [],
  priorIntakes = [],
  priorSummaries = [],
  publishedReports = [],
  doctorName = 'Dr. Ramesh Mehta',
  encounterId,
}) => {
  const downloadOriginal = async (report) => {
    try {
      const blob = await doctorApi.downloadOriginalReport(encounterId, report.id || report._id);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = report.original_file_name || `report-${report.id || report._id}.pdf`;
      link.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      window.alert(error.message || 'Original report is unavailable.');
    }
  };

  return (
    <div id="doctor-reports" style={{ marginBottom: 28 }}>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: 16,
          flexWrap: 'wrap',
          gap: 12,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <h3 style={{ fontSize: '1.15rem', fontWeight: 800, color: 'var(--main-text)', margin: 0 }}>
            Revisiting Bounded Records (Unlocked by Patient)
          </h3>
          <span className="badge badge-revisiting">
            REVISITING ACCESS
          </span>
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            fontSize: '0.76rem',
            color: '#0D9488',
            fontWeight: 700,
            backgroundColor: '#E6F7F2',
            padding: '5px 12px',
            borderRadius: 'var(--radius-full)',
            border: '1px solid rgba(255, 255, 255, 0.9)',
            boxShadow: 'var(--neo-inset-sm)',
          }}
        >
          <ShieldCheck size={14} color="#0D9488" />
          <span>Patient Granted Bounded Historical Access</span>
        </div>
      </div>

      {priorSummaries.length > 0 && (
        <div className="v-card" style={{ marginBottom: 20, borderLeft: '5px solid #0D9488' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
            <ShieldCheck size={17} color="#0D9488" />
            <strong style={{ fontSize: '0.98rem', color: 'var(--main-text)' }}>Unified Summary from Previous Consultation</strong>
            <span style={{ marginLeft: 'auto', fontSize: '0.7rem', fontWeight: 800, color: '#0D9488', background: '#E6F7F2', padding: '3px 8px', borderRadius: 8 }}>DOCTOR CONFIRMED</span>
          </div>
          <p style={{ margin: 0, whiteSpace: 'pre-wrap', fontSize: '0.86rem', lineHeight: 1.6, color: 'var(--main-text)' }}>
            {priorSummaries[0].summary_text}
          </p>
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: 20 }}>
        {/* 1. Prior Consultation Notes (Author: THIS Doctor ONLY) */}
        <div className="v-card">
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: 12,
              paddingBottom: 10,
              borderBottom: '1px solid var(--border-subtle)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <div style={{ width: 28, height: 28, borderRadius: 8, background: 'var(--lavender-soft)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <History size={16} color="var(--hospital-blue)" />
              </div>
              <span style={{ fontSize: '0.94rem', fontWeight: 700, color: 'var(--main-text)' }}>
                Your Previous Consultation Notes
              </span>
            </div>
            <span style={{ fontSize: '0.74rem', color: 'var(--muted-text)', fontWeight: 600 }}>
              {priorNotes.length} note{priorNotes.length === 1 ? '' : 's'} found
            </span>
          </div>

          <div
            style={{
              fontSize: '0.76rem',
              color: 'var(--muted-text)',
              marginBottom: 14,
              backgroundColor: 'var(--surface-inset)',
              padding: '8px 12px',
              borderRadius: 'var(--radius-sm)',
              border: '1px solid var(--border-inset)',
            }}
          >
            <UserCheck size={13} style={{ display: 'inline', marginRight: 4, verticalAlign: -2, color: 'var(--hospital-blue)' }} />
            Exclusively authored by {doctorName}. Notes by other doctors remain strictly sealed.
          </div>

          {priorNotes.length > 0 ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {priorNotes.map((note, idx) => (
                <div
                  key={note._id || idx}
                  style={{
                    padding: 14,
                    borderRadius: 'var(--radius-md)',
                    backgroundColor: 'var(--surface-inset)',
                    border: '1px solid var(--border-inset)',
                    boxShadow: 'var(--neo-inset-sm)',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      fontSize: '0.75rem',
                      color: 'var(--muted-text)',
                      marginBottom: 8,
                    }}
                  >
                    <span style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                      <Calendar size={13} color="var(--hospital-blue)" />
                      {new Date(note.created_at).toLocaleDateString(undefined, {
                        year: 'numeric',
                        month: 'short',
                        day: 'numeric',
                      })}
                    </span>
                    <span
                      style={{
                        fontWeight: 700,
                        color: 'var(--deep-indigo)',
                        backgroundColor: 'var(--lavender-soft)',
                        padding: '2px 7px',
                        borderRadius: 6,
                        fontFamily: 'var(--font-mono)',
                      }}
                    >
                      DOCTOR_ENTERED
                    </span>
                  </div>
                  <p style={{ fontSize: '0.88rem', color: 'var(--main-text)', whiteSpace: 'pre-wrap', lineHeight: 1.6 }}>
                    {note.notes_text}
                  </p>
                </div>
              ))}
            </div>
          ) : (
            <div style={{ padding: '24px 0', textAlign: 'center', color: 'var(--muted-text)', fontSize: '0.85rem' }}>
              No prior notes authored by you for this patient.
            </div>
          )}
        </div>

        {/* 2. All Published Diagnostic Reports */}
        <div className="v-card">
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: 12,
              paddingBottom: 10,
              borderBottom: '1px solid var(--border-subtle)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <div style={{ width: 28, height: 28, borderRadius: 8, background: '#E6F7F2', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <FlaskConical size={16} color="#0D9488" />
              </div>
              <span style={{ fontSize: '0.94rem', fontWeight: 700, color: 'var(--main-text)' }}>
                Published Diagnostic Reports (All Labs)
              </span>
            </div>
            <span style={{ fontSize: '0.74rem', color: 'var(--muted-text)', fontWeight: 600 }}>
              {publishedReports.length} report{publishedReports.length === 1 ? '' : 's'}
            </span>
          </div>

          <div
            style={{
              fontSize: '0.76rem',
              color: 'var(--muted-text)',
              marginBottom: 14,
              backgroundColor: 'var(--surface-inset)',
              padding: '8px 12px',
              borderRadius: 'var(--radius-sm)',
              border: '1px solid var(--border-inset)',
            }}
          >
            Cross-laboratory diagnostic visibility permitted under patient-authorized REVISITING consultation.
          </div>

          {publishedReports.length > 0 ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {publishedReports.map((rep, idx) => (
                <div
                  key={rep.id || rep._id || idx}
                  style={{
                    padding: 16,
                    borderRadius: 'var(--radius-md)',
                    backgroundColor: 'var(--white)',
                    border: '1px solid var(--border-subtle)',
                    boxShadow: 'var(--neo-raised-sm)',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10, flexWrap: 'wrap', gap: 8 }}>
                    <div>
                      <div style={{ fontSize: '0.92rem', fontWeight: 800, color: 'var(--main-text)' }}>
                        {rep.test_type || 'Complete Blood Count (CBC)'}
                      </div>
                      <div style={{ fontSize: '0.76rem', color: 'var(--muted-text)', marginTop: 2 }}>
                        {rep.laboratory_name || 'Laboratory'} ({rep.laboratory_code || 'LAB'}) • {rep.published_at ? new Date(rep.published_at).toLocaleDateString() : 'Published'}
                      </div>
                    </div>
                    <span
                      style={{
                        backgroundColor: '#E6F7F2',
                        color: '#0D9488',
                        fontSize: '0.72rem',
                        fontWeight: 700,
                        padding: '3px 9px',
                        borderRadius: 'var(--radius-full)',
                        border: '1px solid rgba(255, 255, 255, 0.9)',
                      }}
                    >
                      ● PUBLISHED
                    </span>
                  </div>

                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => downloadOriginal(rep)}
                    style={{ marginTop: 6, padding: '6px 12px', fontSize: '0.76rem' }}
                  >
                    <FileText size={14} />
                    <span>View original PDF</span>
                  </button>

                  {/* Observations Table Preview */}
                  {rep.observations && rep.observations.length > 0 && (
                    <div style={{ marginTop: 12, borderTop: '1px solid var(--border-subtle)', paddingTop: 10 }}>
                      <table style={{ width: '100%', fontSize: '0.76rem', borderCollapse: 'collapse' }}>
                        <thead>
                          <tr style={{ color: 'var(--muted-text)', textAlign: 'left', borderBottom: '1px solid var(--border-subtle)' }}>
                            <th style={{ paddingBottom: 6 }}>Parameter</th>
                            <th style={{ paddingBottom: 6 }}>Value</th>
                            <th style={{ paddingBottom: 6 }}>Ref Range</th>
                            <th style={{ paddingBottom: 6 }}>Flag</th>
                          </tr>
                        </thead>
                        <tbody>
                          {rep.observations.slice(0, 5).map((obs, oIdx) => (
                            <tr key={oIdx} style={{ borderBottom: '1px solid var(--surface-inset)' }}>
                              <td style={{ padding: '6px 0', fontWeight: 600, color: 'var(--main-text)' }}>
                                {obs.test_name_normalized || obs.test_name_original}
                              </td>
                              <td
                                style={{
                                  padding: '6px 0',
                                  fontWeight: 700,
                                  fontFamily: 'var(--font-mono)',
                                  color: obs.flag === 'LOW' ? 'var(--hospital-blue)' : (obs.flag === 'HIGH' ? '#EA580C' : '#0D9488'),
                                }}
                              >
                                {obs.value} {obs.unit}
                              </td>
                              <td style={{ padding: '6px 0', color: 'var(--muted-text)', fontFamily: 'var(--font-mono)' }}>
                                {obs.reference_low} - {obs.reference_high} {obs.unit}
                              </td>
                              <td style={{ padding: '6px 0' }}>
                                <span
                                  style={{
                                    fontSize: '0.68rem',
                                    fontWeight: 700,
                                    padding: '2px 7px',
                                    borderRadius: 6,
                                    backgroundColor: obs.flag === 'LOW' ? '#EFF6FF' : (obs.flag === 'HIGH' ? '#FEF8EC' : '#E6F7F2'),
                                    color: obs.flag === 'LOW' ? '#1D4ED8' : (obs.flag === 'HIGH' ? '#B45309' : '#0D9488'),
                                  }}
                                >
                                  {obs.flag}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <div style={{ padding: '24px 0', textAlign: 'center', color: 'var(--muted-text)', fontSize: '0.85rem' }}>
              No published reports found for this patient.
            </div>
          )}
        </div>
      </div>

      {/* 3. Previous structured clinical intake, limited to this doctor's encounters */}
      <div className="v-card" style={{ marginTop: 22 }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: 12,
            paddingBottom: 10,
            borderBottom: '1px solid var(--border-subtle)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <div style={{ width: 28, height: 28, borderRadius: 8, background: 'var(--lavender-soft)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <History size={16} color="var(--hospital-blue)" />
            </div>
            <span style={{ fontSize: '0.94rem', fontWeight: 700, color: 'var(--main-text)' }}>
              Previous Clinical Intake History
            </span>
          </div>
          <span style={{ fontSize: '0.74rem', color: 'var(--muted-text)', fontWeight: 600 }}>
            {priorIntakes.length} previous session{priorIntakes.length === 1 ? '' : 's'}
          </span>
        </div>
        <div
          style={{
            fontSize: '0.76rem',
            color: 'var(--muted-text)',
            marginBottom: 14,
            backgroundColor: 'var(--surface-inset)',
            padding: '8px 12px',
            borderRadius: 'var(--radius-sm)',
            border: '1px solid var(--border-inset)',
          }}
        >
          Structured intake from previous consultations with {doctorName}. Missing extraction fields are intentionally blank.
        </div>
        {priorIntakes.length > 0 ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {priorIntakes.map((item, index) => {
              const itemIntake = item.intake || {};
              return (
                <div
                  key={item.encounter_id || index}
                  style={{
                    padding: 16,
                    borderRadius: 'var(--radius-md)',
                    backgroundColor: 'var(--surface-inset)',
                    border: '1px solid var(--border-inset)',
                    boxShadow: 'var(--neo-inset-sm)',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      marginBottom: 12,
                      fontSize: '0.75rem',
                      color: 'var(--muted-text)',
                    }}
                  >
                    <span>{item.created_at ? new Date(item.created_at).toLocaleString() : EMPTY_VALUE}</span>
                    <span
                      style={{
                        fontWeight: 800,
                        color: 'var(--deep-indigo)',
                        backgroundColor: 'var(--lavender-soft)',
                        padding: '2px 8px',
                        borderRadius: 6,
                        fontFamily: 'var(--font-mono)',
                      }}
                    >
                      {item.visit_type || 'CONSULTATION'}
                    </span>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 14 }}>
                    <IntakeField label="Original language" value={itemIntake.language} />
                    <IntakeField label="Chief complaint" value={itemIntake.chief_complaint} />
                    <IntakeField label="Duration" value={itemIntake.duration} />
                    <IntakeField label="Possible category" value={itemIntake.possible_symptom_categories} />
                    <IntakeField label="Symptoms" value={itemIntake.symptoms} />
                    <IntakeField label="Allergies" value={itemIntake.allergies} />
                    <IntakeField label="Input mode" value={itemIntake.input_mode ? String(itemIntake.input_mode).toUpperCase() : ''} />
                    <IntakeField label="Session created" value={itemIntake.session_created_at ? new Date(itemIntake.session_created_at).toLocaleString() : item.created_at ? new Date(item.created_at).toLocaleString() : ''} />
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div style={{ padding: '24px 0', textAlign: 'center', color: 'var(--muted-text)', fontSize: '0.85rem' }}>
            {EMPTY_VALUE}
          </div>
        )}
      </div>
    </div>
  );
};
