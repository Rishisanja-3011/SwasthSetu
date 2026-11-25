import { observationLabel, orderingDoctorLabel, patientLocale, statusLabel } from '../utils/patientLabels';
import { useTranslation } from 'react-i18next';
import React from 'react';
import { X, Download, ShieldCheck } from 'lucide-react';
import { patientApi } from '../services/patientApi';

export function OriginalPdfModal({ report, isOpen, onClose }) {
  const { t } = useTranslation();
  if (!isOpen || !report) return null;

  const handleDownload = async () => {
    if (report.original_file_available) {
      try {
        const blob = await patientApi.downloadOriginalReport(report._id);
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = report.original_file_name || 'Original_Preserved_Report.pdf';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
        return;
      } catch (error) {
        window.alert(t('originalPdfModal.downloadUnavailable'));
        return;
      }
    }

    window.alert(t('originalPdfModal.noOriginal'));
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content fade-in" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 540 }}>
        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
          <div>
            <h3 style={{ fontSize: '1.15rem', color: 'var(--navy-900)' }}>{t('originalPdfModal.title')}</h3>
            <p style={{ fontSize: '0.8rem', color: 'var(--slate-500)' }}>
              {t('originalPdfModal.subtitle')}
            </p>
          </div>
          <button
            onClick={onClose}
            style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--slate-400)' }}
          >
            <X size={20} />
          </button>
        </div>

        {/* SHA-256 Cryptographic Preservation Badge */}
        <div style={{
          backgroundColor: '#ecfdf5',
          border: '1px solid #a7f3d0',
          borderRadius: 10,
          padding: '10px 14px',
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          marginBottom: 16,
        }}>
          <ShieldCheck size={20} color="#059669" style={{ flexShrink: 0 }} />
          <div>
            <div style={{ fontSize: '0.82rem', fontWeight: 700, color: '#065f46' }}>
              {t('originalPdfModal.verified')}
            </div>
            <div style={{ fontSize: '0.7rem', fontFamily: 'var(--font-mono)', color: '#047857', wordBreak: 'break-all' }}>
              {report.report_hash || t('originalPdfModal.unavailable')}
            </div>
          </div>
        </div>

        {/* Report metadata preview; the immutable source PDF is downloaded below. */}
        <div style={{
          backgroundColor: '#f8fafc',
          border: '1px solid var(--border-medium)',
          borderRadius: 12,
          padding: 16,
          fontFamily: 'var(--font-mono)',
          fontSize: '0.78rem',
          color: 'var(--slate-800)',
          maxHeight: 320,
          overflowY: 'auto',
          lineHeight: 1.6,
          boxShadow: 'inset 0 2px 6px rgba(0,0,0,0.03)',
          marginBottom: 18,
        }}>
          <div style={{ textAlign: 'center', borderBottom: '1px solid #cbd5e1', paddingBottom: 8, marginBottom: 10 }}>
            <strong style={{ fontSize: '0.9rem', color: 'var(--navy-900)' }}>
              {report.laboratory_name || 'LIFELINE DIAGNOSTIC CENTRE'}
            </strong>
            <div style={{ fontSize: '0.72rem', color: 'var(--slate-600)' }}>
              {t('originalPdfModal.heading')}
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, marginBottom: 12, fontSize: '0.74rem' }}>
            <div><strong>{t('originalPdfModal.patient')}</strong> {report.patient_name}</div>
            <div><strong>{t('originalPdfModal.id')}</strong> {report.patient_identifier}</div>
            <div><strong>{t('originalPdfModal.doctor')}</strong> {orderingDoctorLabel(t, report)}</div>
            <div><strong>{t('originalPdfModal.date')}</strong> {new Date(report.created_at).toLocaleDateString(patientLocale())}</div>
          </div>

          <div style={{ borderTop: '1px dashed #cbd5e1', paddingTop: 8 }}>
            <div style={{ fontWeight: 700, marginBottom: 6, color: 'var(--navy-900)' }}>
              {t('originalPdfModal.cbc')}
            </div>
            {(report.observations || []).map((obs, idx) => (
              <div
                key={idx}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  padding: '3px 0',
                  borderBottom: '1px dotted #e2e8f0',
                }}
              >
                <span>{observationLabel(t, obs.test_name_normalized)}</span>
                <span style={{ fontWeight: 600 }}>
                  {obs.value} {obs.unit}
                  {obs.flag && obs.flag !== 'NORMAL' ? ` [${statusLabel(t, obs.flag)}]` : ''}
                </span>
              </div>
            ))}
          </div>

          <div style={{ marginTop: 14, textAlign: 'right', fontSize: '0.72rem', color: '#059669' }}>
            {t('originalPdfModal.signed')}
          </div>
        </div>

        {/* Action Buttons */}
        <div style={{ display: 'flex', gap: 10 }}>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={onClose}
            style={{ flex: 1 }}
          >
            {t('originalPdfModal.close')}
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={handleDownload}
            style={{ flex: 2 }}
          >
            <Download size={16} />
            {t('originalPdfModal.download')}
          </button>
        </div>
      </div>
    </div>
  );
}
