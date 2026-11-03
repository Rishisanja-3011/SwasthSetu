import React, { useEffect, useState } from 'react';
import { ShieldCheck, Check, X, AlertTriangle, Building2, User, Phone, Calendar, HeartPulse } from 'lucide-react';
import { usePatient } from '../context/PatientContext';
import { patientApi } from '../services/patientApi';

export function LabPermissionModal({ labEntity, isOpen, onClose, onSuccess }) {
  const { patient } = usePatient();
  const [loading, setLoading] = useState(false);
  const [optionsLoading, setOptionsLoading] = useState(false);
  const [accessOptions, setAccessOptions] = useState(null);
  const [selectedTestType, setSelectedTestType] = useState('CBC');
  const [optionsError, setOptionsError] = useState('');
  const [approvalMessage, setApprovalMessage] = useState('');

  useEffect(() => {
    if (!isOpen || !labEntity?.qr_code_id) return undefined;
    let cancelled = false;
    setOptionsLoading(true);
    setOptionsError('');
    setApprovalMessage('');
    setAccessOptions(null);
    setSelectedTestType('CBC');
    patientApi.getLabGrantOptions(labEntity)
      .then((options) => {
        if (cancelled) return;
        setAccessOptions(options);
        if (options?.report_options?.[0]?.value) setSelectedTestType(options.report_options[0].value);
      })
      .catch((error) => {
        if (!cancelled) setOptionsError(error.message || 'Report options could not be loaded.');
      })
      .finally(() => {
        if (!cancelled) setOptionsLoading(false);
      });
    return () => { cancelled = true; };
  }, [isOpen, labEntity]);

  if (!isOpen || !labEntity) return null;

  const handleGrant = async () => {
    setLoading(true);
    try {
        const result = await patientApi.approveLabGrant({
          patient,
          laboratory: labEntity,
          testType: accessOptions?.request_source === 'PATIENT_INITIATED' ? selectedTestType : null,
        });
      if (result.already_fulfilled) {
        setApprovalMessage(result.message || 'This request has already been fulfilled and will not be sent again.');
        return;
      }
      await onSuccess(result.grant);
    } catch (err) {
      alert('Failed to grant laboratory access: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content fade-in" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 460 }}>
        {/* Lab Header */}
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12, marginBottom: 16 }}>
          <div style={{
            width: 44,
            height: 44,
            borderRadius: 12,
            backgroundColor: 'var(--teal-50)',
            border: '1px solid var(--teal-200)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: 'var(--teal-700)',
            flexShrink: 0,
          }}>
            <Building2 size={24} />
          </div>
          <div style={{ flex: 1 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <span className="status-pill active" style={{ fontSize: '0.68rem', padding: '2px 7px' }}>
                Accredited Lab
              </span>
              <span style={{ fontSize: '0.75rem', fontFamily: 'var(--font-mono)', color: 'var(--slate-500)' }}>
                {labEntity.qr_code_id}
              </span>
            </div>
            <h3 style={{ fontSize: '1.2rem', color: 'var(--navy-900)', marginTop: 2 }}>{labEntity.name}</h3>
            <p style={{ fontSize: '0.8rem', color: 'var(--slate-500)' }}>{labEntity.location}</p>
          </div>
          <button
            onClick={onClose}
            style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--slate-400)' }}
          >
            <X size={20} />
          </button>
        </div>

        {/* Permission Information Notice */}
        <div style={{
          backgroundColor: '#f8fafc',
          border: '1px solid var(--border-subtle)',
          borderRadius: 12,
          padding: 16,
          marginBottom: 16,
        }}>
          <p style={{ fontSize: '0.88rem', color: 'var(--slate-700)', fontWeight: 600, marginBottom: 12 }}>
            This laboratory needs the following 4 identity fields to prepare your diagnostic report:
          </p>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: '0.86rem' }}>
              <Check size={16} color="var(--teal-600)" />
              <span style={{ color: 'var(--slate-600)' }}>Full Name:</span>
              <strong style={{ color: 'var(--navy-900)' }}>{patient.name}</strong>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: '0.86rem' }}>
              <Check size={16} color="var(--teal-600)" />
              <span style={{ color: 'var(--slate-600)' }}>Age / DOB:</span>
              <strong style={{ color: 'var(--navy-900)' }}>{patient.age} yrs ({patient.date_of_birth})</strong>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: '0.86rem' }}>
              <Check size={16} color="var(--teal-600)" />
              <span style={{ color: 'var(--slate-600)' }}>Gender:</span>
              <strong style={{ color: 'var(--navy-900)' }}>{patient.gender}</strong>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: '0.86rem' }}>
              <Check size={16} color="var(--teal-600)" />
              <span style={{ color: 'var(--slate-600)' }}>Phone Number:</span>
              <strong style={{ color: 'var(--navy-900)' }}>{patient.phone}</strong>
            </div>
          </div>
        </div>

        {optionsLoading && (
          <div style={{ fontSize: '0.82rem', color: 'var(--slate-500)', marginBottom: 14 }}>
            Checking for an existing doctor-ordered report…
          </div>
        )}

        {!optionsLoading && accessOptions?.request_source === 'DOCTOR_ORDER' && accessOptions.doctor_order && (
          <div style={{
            backgroundColor: '#f8fafc',
            border: '1px solid var(--border-subtle)',
            borderRadius: 12,
            padding: 14,
            marginBottom: 16,
          }}>
            <p style={{ fontSize: '0.78rem', color: 'var(--slate-500)', margin: '0 0 4px', textTransform: 'uppercase', fontWeight: 700 }}>
              Doctor-ordered report
            </p>
            <strong style={{ color: 'var(--navy-900)', fontSize: '0.9rem' }}>{accessOptions.doctor_order.test_type}</strong>
            <div style={{ fontSize: '0.8rem', color: 'var(--slate-600)', marginTop: 3 }}>
              Ordering doctor: {accessOptions.doctor_order.ordering_doctor || 'Registered doctor'}
            </div>
          </div>
        )}

        {!optionsLoading && accessOptions?.request_source === 'DOCTOR_ORDER_FULFILLED' && accessOptions.doctor_order && (
          <div style={{ backgroundColor: '#f0fdfa', border: '1px solid var(--teal-200)', borderRadius: 12, padding: 14, marginBottom: 16 }}>
            <p style={{ fontSize: '0.78rem', color: 'var(--teal-800)', margin: '0 0 4px', textTransform: 'uppercase', fontWeight: 700 }}>
              Doctor-ordered report already fulfilled
            </p>
            <strong style={{ color: 'var(--navy-900)', fontSize: '0.9rem' }}>{accessOptions.doctor_order.test_type}</strong>
            <div style={{ fontSize: '0.8rem', color: 'var(--slate-600)', marginTop: 5 }}>
              This request was already completed by the laboratory and will not be sent again.
            </div>
          </div>
        )}

        {!optionsLoading && accessOptions?.request_source === 'PATIENT_INITIATED' && (
          <div style={{
            backgroundColor: '#f8fafc',
            border: '1px solid var(--border-subtle)',
            borderRadius: 12,
            padding: 14,
            marginBottom: 16,
          }}>
            <label htmlFor="patient-lab-report-type" style={{ display: 'block', fontSize: '0.82rem', color: 'var(--navy-900)', fontWeight: 700, marginBottom: 7 }}>
              Choose the report you want to request
            </label>
            <select
              id="patient-lab-report-type"
              value={selectedTestType}
              onChange={(event) => setSelectedTestType(event.target.value)}
              style={{ width: '100%', padding: '9px 10px', borderRadius: 8, border: '1px solid var(--border-medium)', fontSize: '0.84rem' }}
            >
              {(accessOptions.report_options || []).map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
            </select>
          </div>
        )}

        {optionsError && (
          <div role="alert" style={{ color: '#b91c1c', fontSize: '0.8rem', marginBottom: 14 }}>
            {optionsError}
          </div>
        )}

        {approvalMessage && (
          <div role="status" style={{ color: 'var(--teal-800)', backgroundColor: 'var(--teal-50)', border: '1px solid var(--teal-200)', borderRadius: 8, padding: '9px 10px', fontSize: '0.8rem', marginBottom: 14 }}>
            {approvalMessage}
          </div>
        )}

        {/* Bounded Access Guarantee Notice */}
        <div style={{
          backgroundColor: 'var(--teal-50)',
          border: '1px solid var(--teal-200)',
          borderRadius: 10,
          padding: '12px 14px',
          marginBottom: 20,
          display: 'flex',
          gap: 10,
        }}>
          <ShieldCheck size={20} color="var(--teal-700)" style={{ flexShrink: 0, marginTop: 2 }} />
          <div style={{ fontSize: '0.8rem', color: 'var(--teal-900)', lineHeight: 1.45 }}>
            <strong>Bounded Access Policy:</strong> No consultation notes or prior medical records are shared. 
            Laboratory access <strong>expires automatically and immediately</strong> when the diagnostic report is published.
          </div>
        </div>

        {/* Actions */}
        <div style={{ display: 'flex', gap: 10 }}>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={onClose}
            disabled={loading || optionsLoading || Boolean(optionsError) || !accessOptions}
            style={{ flex: 1 }}
          >
            Cancel
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={handleGrant}
            disabled={loading || optionsLoading || Boolean(optionsError) || Boolean(approvalMessage) || accessOptions?.request_source === 'DOCTOR_ORDER_FULFILLED'}
            style={{ flex: 2 }}
          >
            {loading ? 'Authorizing...' : accessOptions?.request_source === 'DOCTOR_ORDER_FULFILLED' ? 'Report Already Fulfilled' : 'Allow Limited Access'}
          </button>
        </div>
      </div>
    </div>
  );
}
