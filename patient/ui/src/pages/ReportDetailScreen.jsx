import { useTranslation } from 'react-i18next';
import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  FileText,
  Building2,
  Calendar,
  ShieldCheck,
  Download,
  AlertCircle,
  HelpCircle,
  ChevronDown,
  ChevronUp,
  Activity,
  CheckCircle2,
  Lock,
} from 'lucide-react';
import { patientApi } from '../services/patientApi';
import { observationLabel, orderingDoctorLabel, patientLocale, reportTypeLabel, statusLabel } from '../utils/patientLabels';
import { StatusBadge } from '../components/StatusBadge';
import { OriginalPdfModal } from '../components/OriginalPdfModal';
import { ReportInsightsPanel } from '../components/ReportInsightsPanel';

export function ReportDetailScreen() {
  const { t } = useTranslation();
  const { reportId } = useParams();
  const navigate = useNavigate();

  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showOriginalModal, setShowOriginalModal] = useState(false);
  const [expandedExplanation, setExpandedExplanation] = useState(null);
  const [activeTab, setActiveTab] = useState('results');

  useEffect(() => {
    let current = true;
    setLoading(true);
    setReport(null);
    setShowOriginalModal(false);
    setExpandedExplanation(null);
    setActiveTab('results');
    patientApi.getReportById(reportId)
      .then((data) => { if (current) setReport(data); })
      .catch((error) => { if (current) console.warn('Error loading report:', error); })
      .finally(() => { if (current) setLoading(false); });
    return () => { current = false; };
  }, [reportId]);

  if (loading || (report && String(report._id) !== reportId.toLowerCase())) {
    return (
      <div style={{ textAlign: 'center', padding: '60px 0', color: 'var(--slate-500)' }}>
        <div style={{ display: 'inline-block', width: 28, height: 28, border: '3px solid var(--teal-200)', borderTopColor: 'var(--teal-600)', borderRadius: '50%', animation: 'spin 1s linear infinite' }} />
        <p style={{ marginTop: 12, fontSize: '0.86rem' }}>{t('reportDetailScreen.loading')}</p>
      </div>
    );
  }

  if (!report) {
    return (
      <div className="v-card" style={{ padding: 30, textAlign: 'center' }}>
        <AlertCircle size={40} color="#dc2626" style={{ margin: '0 auto 12px auto' }} />
        <h3 style={{ fontSize: '1.2rem', marginBottom: 6 }}>{t('reportDetailScreen.missing')}</h3>
        <p style={{ fontSize: '0.86rem', color: 'var(--slate-600)', marginBottom: 16 }}>
          {t('reportDetailScreen.missingId', { id: reportId })}
        </p>
        <button className="btn btn-primary" onClick={() => navigate('/reports')}>
          {t('reportDetailScreen.backToList')}
        </button>
      </div>
    );
  }

  return (
    <div className="fade-in page-centered-container" style={{ maxWidth: 980, padding: '8px 0' }}>
      <button
        onClick={() => navigate('/reports')}
        className="btn btn-secondary"
        style={{ padding: '6px 12px', fontSize: '0.8rem', marginBottom: 16 }}
      >
        <ArrowLeft size={14} />{' '}{t('reportDetailScreen.back')}
      </button>

      {/* Report Header Card */}
      <div className="v-card" style={{ padding: 20, marginBottom: 20, border: '2px solid var(--border-subtle)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
              <h2 style={{ fontSize: '1.35rem', color: 'var(--navy-900)' }}>{reportTypeLabel(t, report.test_type)}</h2>
              <StatusBadge status={report.status} />
            </div>
            <div style={{ fontSize: '0.82rem', color: 'var(--teal-700)', fontWeight: 600, display: 'flex', alignItems: 'center', gap: 6 }}>
              <Building2 size={15} />
              {report.laboratory_name} ({report.laboratory_code})
            </div>
          </div>

          <span style={{ fontSize: '0.74rem', fontFamily: 'var(--font-mono)', color: 'var(--slate-500)', backgroundColor: 'var(--slate-100)', padding: '3px 8px', borderRadius: 6 }}>
            {report.report_identifier}
          </span>
        </div>

        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
          gap: 10,
          padding: '12px 14px',
          backgroundColor: '#f8fafc',
          borderRadius: 10,
          fontSize: '0.8rem',
          color: 'var(--slate-600)',
          marginBottom: 16,
        }}>
          <div><strong>{t('reportDetailScreen.patient')}</strong> {report.patient_name}</div>
          <div><strong>{t('reportDetailScreen.patientId')}</strong> {report.patient_identifier}</div>
          <div><strong>{t('reportDetailScreen.orderingDoctor')}</strong> {orderingDoctorLabel(t, report)}</div>
          <div><strong>{t('reportDetailScreen.published')}</strong> {new Date(report.published_at || report.created_at).toLocaleDateString(patientLocale())}</div>
        </div>

        {/* View Original Laboratory PDF Action */}
        <div style={{ display: 'flex', gap: 10 }}>
          <button
            type="button"
            className="btn btn-outline-teal btn-block"
            onClick={() => setShowOriginalModal(true)}
            style={{ fontSize: '0.84rem' }}
          >
            <FileText size={16} />
            {t('reportDetailScreen.viewPdf')}
          </button>
        </div>
      </div>

      {report.insights && (
        <div className="report-view-tabs" role="tablist" aria-label={t('reports')}>
          {['results', 'insights'].map((tab) => (
            <button
              key={tab}
              type="button"
              role="tab"
              id={`report-tab-${tab}`}
              aria-controls={`report-view-${tab}`}
              aria-selected={activeTab === tab}
              tabIndex={activeTab === tab ? 0 : -1}
              onClick={() => setActiveTab(tab)}
              onKeyDown={(event) => {
                if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
                event.preventDefault();
                const next = event.key === 'Home' || (event.key !== 'End' && tab === 'insights') ? 'results' : 'insights';
                setActiveTab(next);
                document.getElementById(`report-tab-${next}`)?.focus();
              }}
            >
              {tab === 'results' ? t('reportDetailScreen.results') : t('reportInsights.title')}
            </button>
          ))}
        </div>
      )}
      <div id="report-view-results" hidden={activeTab !== 'results'} role={report.insights ? 'tabpanel' : undefined} aria-labelledby={report.insights ? 'report-tab-results' : undefined}>
      {/* Structured Observations Table (Section 30) */}
      <div className="v-card" style={{ padding: '20px 18px', marginBottom: 20 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
          <h3 style={{ fontSize: '1.1rem', color: 'var(--navy-900)' }}>
            {t('reportDetailScreen.results')}
          </h3>
          <span style={{ fontSize: '0.72rem', color: 'var(--slate-500)' }}>
            {(report.observations || []).length}{' '}{t('reportDetailScreen.verified')}
          </span>
        </div>

        <div className="observations-grid">
          {(report.observations || []).map((obs, idx) => {
            const isExpanded = expandedExplanation === idx;
            return (
              <div
                key={idx}
                style={{
                  border: '1px solid var(--border-subtle)',
                  borderRadius: 12,
                  padding: '12px 14px',
                  backgroundColor: '#ffffff',
                  transition: 'border-color 0.15s ease',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <strong style={{ fontSize: '0.94rem', color: 'var(--navy-900)', display: 'block' }}>
                      {observationLabel(t, obs.test_name_normalized)}
                    </strong>
                    <span style={{ fontSize: '0.74rem', color: 'var(--slate-500)' }}>
                      {t('reportDetailScreen.reference')}{' '}{obs.reference_low != null && obs.reference_high != null ? `${obs.reference_low}–${obs.reference_high} ${obs.unit}` : t('reportDetailScreen.unspecified')}
                    </span>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <div style={{ textAlign: 'right' }}>
                      <span style={{ fontSize: '1.05rem', fontWeight: 800, color: 'var(--navy-900)' }}>
                        {obs.value}
                      </span>
                      <span style={{ fontSize: '0.74rem', color: 'var(--slate-500)', marginLeft: 4 }}>
                        {obs.unit}
                      </span>
                    </div>

                    <StatusBadge status={obs.flag} />

                    <button
                      type="button"
                      onClick={() => setExpandedExplanation(isExpanded ? null : idx)}
                      style={{
                        background: 'none',
                        border: 'none',
                        color: 'var(--slate-400)',
                        cursor: 'pointer',
                        padding: 4,
                        display: 'flex',
                        alignItems: 'center',
                      }}
                      title={t('reportDetailScreen.explain')}
                    >
                      {isExpanded ? <ChevronUp size={16} /> : <HelpCircle size={16} />}
                    </button>
                  </div>
                </div>

                {/* Deterministic Explanation (Section 32) */}
                {isExpanded && (
                  <div style={{
                    marginTop: 10,
                    paddingTop: 10,
                    borderTop: '1px dashed var(--border-subtle)',
                    fontSize: '0.8rem',
                    color: 'var(--slate-700)',
                    lineHeight: 1.5,
                    backgroundColor: 'var(--slate-50)',
                    padding: '8px 10px',
                    borderRadius: 8,
                  }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: 'var(--teal-700)', fontWeight: 700, marginBottom: 2 }}>
                      <CheckCircle2 size={14} />{' '}{t('reportDetailScreen.interpretation')}
                    </div>

                    {!patientLocale() && obs.explanation ? obs.explanation : (
                      <>
                        {t('reportDetailScreen.resultValue', { test: observationLabel(t, obs.test_name_normalized), value: obs.value, unit: obs.unit || '' })}{' '}
                        {obs.reference_low == null || obs.reference_high == null ? t('reportDetailScreen.noRange') : t('reportDetailScreen.resultRange', {
                          unit: obs.unit || '', low: obs.reference_low, high: obs.reference_high, status: statusLabel(t, obs.flag),
                        })}
                      </>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
      </div>
      {report.insights && (
        <div id="report-view-insights" hidden={activeTab !== 'insights'} role="tabpanel" aria-labelledby="report-tab-insights">
          <ReportInsightsPanel key={report._id} report={report} />
        </div>
      )}

      {/* Non-Diagnostic Clinical Safety Notice (Section 32) */}
      <div style={{
        padding: '14px 16px',
        backgroundColor: '#f8fafc',
        borderRadius: 12,
        border: '1px solid var(--border-subtle)',
        marginBottom: 20,
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--navy-900)', fontWeight: 700, fontSize: '0.84rem', marginBottom: 4 }}>
          <ShieldCheck size={16} color="var(--teal-600)" />
          {t('reportDetailScreen.education')}
        </div>
        <p style={{ fontSize: '0.78rem', color: 'var(--slate-600)', margin: 0, lineHeight: 1.45 }}>
          {t('reportDetailScreen.educationDetails', { doctor: report.request_source === 'DOCTOR_ORDER' ? report.ordering_doctor || t('timelineScreen.doctor') : t('waitingRoomScreen.doctor') })}
        </p>
      </div>

      {/* Preserved Original Document Modal */}
      <OriginalPdfModal
        report={report}
        isOpen={showOriginalModal}
        onClose={() => setShowOriginalModal(false)}
      />
    </div>
  );
}
