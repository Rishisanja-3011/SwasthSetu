import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { FlaskConical, X, AlertCircle } from 'lucide-react';
import { doctorApi } from '../services/doctorApi';

export const DiagnosticOrderModal = ({ encounterId, isOpen, onClose, onOrderCreated }) => {
  const [testType, setTestType] = useState('CBC');
  const [clinicalNotes, setClinicalNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const dialogRef = useRef(null);
  const closeRef = useRef(onClose);
  const submittingRef = useRef(false);
  closeRef.current = onClose;
  submittingRef.current = submitting;

  useEffect(() => {
    if (!isOpen) return undefined;
    setError(null);
    setClinicalNotes('');
    setTestType('CBC');
    const previousFocus = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    dialogRef.current?.focus();
    const handleKey = (event) => {
      if (event.key === 'Escape' && !submittingRef.current) closeRef.current();
      if (event.key !== 'Tab') return;
      const controls = dialogRef.current?.querySelectorAll('button:not(:disabled), select, textarea');
      if (!controls?.length) return;
      const first = controls[0];
      const last = controls[controls.length - 1];
      if (event.shiftKey && (document.activeElement === first || document.activeElement === dialogRef.current)) {
        event.preventDefault(); last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault(); first.focus();
      }
    };
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('keydown', handleKey);
      document.body.style.overflow = previousOverflow;
      previousFocus?.focus();
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      const order = await doctorApi.orderDiagnostic(encounterId, {
        test_type: testType,
        clinical_notes: clinicalNotes,
      });
      if (onOrderCreated) onOrderCreated(order);
      onClose();
    } catch (err) {
      setError(err.message || 'Failed to create diagnostic order');
    } finally {
      setSubmitting(false);
    }
  };

  const modal = (
    <div
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !submitting) onClose();
      }}
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(22, 45, 53, 0.45)',
        backdropFilter: 'blur(8px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 2000,
        padding: 16,
        overflowY: 'auto',
        isolation: 'isolate',
      }}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="diagnostic-order-title"
        onMouseDown={(event) => event.stopPropagation()}
        className="fade-in"
        style={{
          maxWidth: 520,
          width: '100%',
          maxHeight: 'calc(100vh - 32px)',
          overflowY: 'auto',
          backgroundColor: 'var(--white)',
          background: 'linear-gradient(145deg, #FFFFFF 0%, #EBF5F8 100%)',
          padding: 28,
          borderRadius: 'var(--radius-xl)',
          border: '1px solid var(--border-subtle)',
          boxShadow: 'var(--neo-raised-lg)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 18 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div
              style={{
                width: 40,
                height: 40,
                borderRadius: 12,
                background: 'var(--brand-gradient)',
                color: '#ffffff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: 'var(--neo-btn-primary)',
              }}
            >
              <FlaskConical size={20} />
            </div>
            <div>
              <h3 id="diagnostic-order-title" style={{ fontSize: '1.18rem', fontWeight: 800, color: 'var(--main-text)', margin: 0 }}>
                Create Diagnostic Order
              </h3>
              <div style={{ fontSize: '0.8rem', color: 'var(--muted-text)', marginTop: 2 }}>
                Order lab investigation for this consultation encounter
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="Close diagnostic order dialog"
            style={{
              background: 'var(--surface-raised)',
              border: '1px solid var(--border-subtle)',
              boxShadow: 'var(--neo-raised-sm)',
              cursor: submitting ? 'not-allowed' : 'pointer',
              color: 'var(--muted-text)',
              padding: 6,
              borderRadius: 8,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              transition: 'all 0.15s ease',
            }}
          >
            <X size={18} />
          </button>
        </div>

        {error && (
          <div
            style={{
              padding: '10px 14px',
              borderRadius: 'var(--radius-md)',
              backgroundColor: 'var(--status-danger-bg)',
              border: '1px solid #FECACA',
              color: 'var(--status-danger-text)',
              fontSize: '0.84rem',
              fontWeight: 600,
              marginBottom: 16,
              display: 'flex',
              alignItems: 'center',
              gap: 8,
            }}
          >
            <AlertCircle size={16} />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div style={{ marginBottom: 16 }}>
            <label
              htmlFor="diagnostic-test-type"
              style={{
                display: 'block',
                fontSize: '0.82rem',
                fontWeight: 700,
                color: 'var(--main-text)',
                marginBottom: 6,
              }}
            >
              Test Capability / Panel
            </label>
            <select
              id="diagnostic-test-type"
              value={testType}
              onChange={(event) => setTestType(event.target.value)}
              style={{
                width: '100%',
                padding: '11px 14px',
                fontSize: '0.9rem',
                fontWeight: 600,
              }}
            >
              <option value="CBC">Complete Blood Count (CBC) - Standard Hematology</option>
              <option value="HEMOGLOBIN_HPLC">Hemoglobin (HPLC) / Thalassemia Screen</option>
              <option value="PLATELET_COUNT">Platelet Count - Focused Count</option>
            </select>
          </div>

          <div style={{ marginBottom: 20 }}>
            <label
              htmlFor="diagnostic-clinical-notes"
              style={{
                display: 'block',
                fontSize: '0.82rem',
                fontWeight: 700,
                color: 'var(--main-text)',
                marginBottom: 6,
              }}
            >
              Clinical Notes &amp; Indications
            </label>
            <textarea
              id="diagnostic-clinical-notes"
              value={clinicalNotes}
              onChange={(event) => setClinicalNotes(event.target.value)}
              rows={3}
              style={{
                width: '100%',
                padding: '11px 14px',
                fontSize: '0.9rem',
                resize: 'vertical',
              }}
              placeholder="Specify clinical observations, suspected condition, or testing rationale..."
            />
          </div>

          <div
            style={{
              padding: '12px 16px',
              borderRadius: 'var(--radius-md)',
              backgroundColor: 'var(--surface-inset)',
              boxShadow: 'var(--neo-inset-sm)',
              border: '1px solid var(--border-inset)',
              marginBottom: 22,
              fontSize: '0.78rem',
              color: 'var(--muted-text)',
              lineHeight: 1.5,
            }}
          >
            <strong style={{ color: 'var(--hospital-blue)' }}>Diagnostic Workflow:</strong> The patient takes this order to any registered laboratory. The laboratory scans the patient's QR code and can only view this specific requisition.
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12 }}>
            <button type="button" onClick={onClose} className="btn-secondary" disabled={submitting}>
              Cancel
            </button>
            <button type="submit" className="btn-primary" disabled={submitting}>
              {submitting ? 'Creating Order...' : 'Create Diagnostic Order'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );

  return createPortal(modal, document.body);
};
