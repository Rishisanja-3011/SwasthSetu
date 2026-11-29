import { useTranslation } from 'react-i18next';
import React, { useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import './PatientDialog.css';

export function PatientDialog({ title, onClose, children, compact = false, closeDisabled = false }) {
  const { t } = useTranslation();
  const ref = useRef(null);
  const titleId = useId();
  useEffect(() => {
    const dialog = ref.current;
    const previousFocus = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    dialog.showModal();
    return () => {
      dialog.close();
      document.body.style.overflow = previousOverflow;
      previousFocus?.focus({ preventScroll: true });
    };
  }, []);
  const requestClose = () => { if (!closeDisabled) onClose(); };
  return createPortal(
    <dialog ref={ref} className={compact ? 'patient-dialog patient-dialog--compact' : 'patient-dialog'} aria-labelledby={titleId} onCancel={(e) => { e.preventDefault(); requestClose(); }} onClick={(e) => {
      if (e.target === e.currentTarget) {
        const box = e.currentTarget.getBoundingClientRect();
        if (e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom) requestClose();
      }
    }}>
      <header className="patient-dialog-header">
        <h2 id={titleId}>{title}</h2>
        <button type="button" className="patient-dialog-close" disabled={closeDisabled} onClick={onClose} aria-label={t('patientDialog.close')}><X size={21} /></button>
      </header>
      <div className="patient-dialog-body">{children}</div>
    </dialog>, document.body,
  );
}
