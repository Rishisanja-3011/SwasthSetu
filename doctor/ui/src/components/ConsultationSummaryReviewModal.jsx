import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { CheckCircle2, FileText, Lock, X } from 'lucide-react';
import './ConsultationSummaryReviewModal.css';

export function ConsultationSummaryReviewModal({
  isOpen,
  summaryText,
  onChange,
  onClose,
  onConfirm,
  confirming,
}) {
  const dialogRef = useRef(null);
  useEffect(() => {
    if (!isOpen) return;
    const dialog = dialogRef.current;
    const previousFocus = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    dialog.showModal();
    return () => {
      dialog.close();
      document.body.style.overflow = previousOverflow;
      previousFocus?.focus({ preventScroll: true });
    };
  }, [isOpen]);

  if (!isOpen) return null;

  return createPortal(
    <dialog ref={dialogRef} className="consultation-summary-dialog" aria-labelledby="consultation-summary-title" onCancel={(event) => {
      event.preventDefault();
      if (!confirming) onClose();
    }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12, marginBottom: 16 }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}><FileText size={20} color="var(--hospital-blue)" /><h2 id="consultation-summary-title" style={{ margin: 0, fontSize: '1.2rem', color: 'var(--main-text)' }}>Review Unified Consultation Summary</h2></div>
            <p style={{ margin: '7px 0 0', fontSize: '0.82rem', lineHeight: 1.5, color: 'var(--muted-text)' }}>Review and correct the combined patient intake, translated conversation, and doctor notes before ending the consultation.</p>
          </div>
          <button type="button" onClick={onClose} disabled={confirming} aria-label="Close summary review" style={{ border: 0, background: 'transparent', color: 'var(--muted-text)', cursor: 'pointer' }}><X size={19} /></button>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 7, padding: '9px 11px', borderRadius: 9, background: 'var(--surface-inset)', border: '1px solid var(--border-inset)', color: 'var(--muted-text)', fontSize: '0.78rem', marginBottom: 12 }}>
          <Lock size={14} /> Original patient intake and conversation turns remain preserved separately for provenance.
        </div>
        <textarea aria-label="Consultation summary" value={summaryText} onChange={(event) => onChange(event.target.value)} rows={18} disabled={confirming} style={{ width: '100%', resize: 'vertical', padding: 13, borderRadius: 10, border: '1px solid var(--border-medium)', fontSize: '0.86rem', lineHeight: 1.55, color: 'var(--main-text)' }} />

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 9, marginTop: 16, flexWrap: 'wrap' }}>
          <button type="button" className="btn-secondary" onClick={onClose} disabled={confirming}>Continue Consultation</button>
          <button type="button" className="btn-primary" onClick={onConfirm} disabled={confirming || !summaryText.trim()}><CheckCircle2 size={16} />{confirming ? 'Confirming…' : 'Confirm Summary & End Consultation'}</button>
        </div>
    </dialog>,
    document.body,
  );
}
