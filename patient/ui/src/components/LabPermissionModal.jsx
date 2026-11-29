import { patientGenderLabel, patientLocale, reportTypeLabel } from '../utils/patientLabels';
import { useTranslation } from 'react-i18next';
import React, { useEffect, useState } from 'react';
import { ShieldCheck, Check, Building2 } from 'lucide-react';
import { usePatient } from '../context/PatientContext';
import { patientApi } from '../services/patientApi';
import { PatientDialog } from './PatientDialog';

export function LabPermissionModal({ labEntity, isOpen, onClose, onSuccess }) {
  const { t } = useTranslation();
  const { patient } = usePatient();
  const [loading, setLoading] = useState(false);
  const [optionsLoading, setOptionsLoading] = useState(false);
  const [accessOptions, setAccessOptions] = useState(null);
  const [selectedTestType, setSelectedTestType] = useState('CBC');
  const [selectedOrderId, setSelectedOrderId] = useState('');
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
    setSelectedOrderId('');
    patientApi.getLabGrantOptions(labEntity)
      .then((options) => {
        if (cancelled) return;
        setAccessOptions(options);
        setSelectedOrderId(options.doctor_order?.id || '');
        if (options?.report_options?.[0]?.value) setSelectedTestType(options.report_options[0].value);
      })
      .catch(() => {
        if (!cancelled) setOptionsError('labPermissionModal.optionsFailed');
      })
      .finally(() => {
        if (!cancelled) setOptionsLoading(false);
      });
    return () => { cancelled = true; };
  }, [isOpen, labEntity]);

  if (!isOpen || !labEntity) return null;
  const orders = accessOptions?.doctor_orders || [];
  const selectedOrder = orders.find((order) => order.id === selectedOrderId) || accessOptions?.doctor_order;

  const handleGrant = async () => {
    setLoading(true);
    try {
        const result = await patientApi.approveLabGrant({
          patient,
          laboratory: labEntity,
          testType: accessOptions?.request_source === 'PATIENT_INITIATED' ? selectedTestType : null,
          orderId: accessOptions?.request_source === 'DOCTOR_ORDER' ? selectedOrder?.id : null,
        });
      if (result.already_fulfilled) {
        setApprovalMessage('labPermissionModal.alreadySent');
        return;
      }
      await onSuccess(result.grant);
    } catch {
      alert(t('labPermissionModal.grantFailed'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <PatientDialog title={labEntity.name} onClose={onClose} compact closeDisabled={loading}>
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
                {t('labPermissionModal.accredited')}
              </span>
              <span style={{ fontSize: '0.75rem', fontFamily: 'var(--font-mono)', color: 'var(--slate-500)' }}>
                {labEntity.qr_code_id}
              </span>
            </div>
            <p style={{ fontSize: '0.8rem', color: 'var(--slate-500)' }}>{labEntity.location}</p>
          </div>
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
            {t('labPermissionModal.identityFields')}
          </p>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: '0.86rem' }}>
              <Check size={16} color="var(--teal-600)" />
              <span style={{ color: 'var(--slate-600)' }}>{t('labPermissionModal.fullName')}</span>
              <strong style={{ color: 'var(--navy-900)' }}>{patient.name}</strong>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: '0.86rem' }}>
              <Check size={16} color="var(--teal-600)" />
              <span style={{ color: 'var(--slate-600)' }}>{t('labPermissionModal.ageDob')}</span>
              <strong style={{ color: 'var(--navy-900)' }}>{t('labPermissionModal.years', { age: patient.age })}{patient.date_of_birth && ` (${patient.date_of_birth})`}</strong>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: '0.86rem' }}>
              <Check size={16} color="var(--teal-600)" />
              <span style={{ color: 'var(--slate-600)' }}>{t('labPermissionModal.gender')}</span>
              <strong style={{ color: 'var(--navy-900)' }}>{patientGenderLabel(t, patient.gender)}</strong>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: '0.86rem' }}>
              <Check size={16} color="var(--teal-600)" />
              <span style={{ color: 'var(--slate-600)' }}>{t('labPermissionModal.phone')}</span>
              <strong style={{ color: 'var(--navy-900)' }}>{patient.phone}</strong>
            </div>
          </div>
        </div>

        {optionsLoading && (
          <div style={{ fontSize: '0.82rem', color: 'var(--slate-500)', marginBottom: 14 }}>
            {t('labPermissionModal.checking')}
          </div>
        )}

        {!optionsLoading && accessOptions?.request_source === 'DOCTOR_ORDER' && selectedOrder && (
          <div style={{
            backgroundColor: '#f8fafc',
            border: '1px solid var(--border-subtle)',
            borderRadius: 12,
            padding: 14,
            marginBottom: 16,
          }}>
            <label htmlFor={orders.length > 1 ? 'doctor-lab-order' : undefined} style={{ display: 'block', fontSize: '0.78rem', color: 'var(--slate-500)', margin: '0 0 4px', textTransform: 'uppercase', fontWeight: 700 }}>
              {t('labPermissionModal.ordered')}
            </label>
            {orders.length > 1 ? (
              <select
                id="doctor-lab-order"
                value={selectedOrder.id}
                onChange={(event) => { setSelectedOrderId(event.target.value); setApprovalMessage(''); }}
                disabled={loading}
                style={{ width: '100%', padding: '9px 10px', borderRadius: 8, border: '1px solid var(--border-medium)' }}
              >
                {orders.map((order) => (
                  <option key={order.id} value={order.id}>
                    {reportTypeLabel(t, order.test_type)}
                    {order.created_at && ` · ${new Date(order.created_at).toLocaleDateString(patientLocale())}`}
                  </option>
                ))}
              </select>
            ) : <strong style={{ color: 'var(--navy-900)', fontSize: '0.9rem' }}>{reportTypeLabel(t, selectedOrder.test_type)}</strong>}
            <div style={{ fontSize: '0.8rem', color: 'var(--slate-600)', marginTop: 3 }}>
              {t('labPermissionModal.orderingDoctor')}{' '}{selectedOrder.ordering_doctor || t('labPermissionModal.registeredDoctor')}
            </div>
          </div>
        )}

        {!optionsLoading && accessOptions?.request_source === 'DOCTOR_ORDER_FULFILLED' && accessOptions.doctor_order && (
          <div style={{ backgroundColor: '#f0fdfa', border: '1px solid var(--teal-200)', borderRadius: 12, padding: 14, marginBottom: 16 }}>
            <p style={{ fontSize: '0.78rem', color: 'var(--teal-800)', margin: '0 0 4px', textTransform: 'uppercase', fontWeight: 700 }}>
              {t('labPermissionModal.fulfilled')}
            </p>
            <strong style={{ color: 'var(--navy-900)', fontSize: '0.9rem' }}>{reportTypeLabel(t, accessOptions.doctor_order.test_type)}</strong>
            <div style={{ fontSize: '0.8rem', color: 'var(--slate-600)', marginTop: 5 }}>
              {t('labPermissionModal.fulfilledDescription')}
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
              {t('labPermissionModal.choose')}
            </label>
            <select
              id="patient-lab-report-type"
              value={selectedTestType}
              onChange={(event) => setSelectedTestType(event.target.value)}
              style={{ width: '100%', padding: '9px 10px', borderRadius: 8, border: '1px solid var(--border-medium)', fontSize: '0.84rem' }}
            >
              {(accessOptions.report_options || []).map((option) => <option key={option.value} value={option.value}>{reportTypeLabel(t, option.value, option.label)}</option>)}
            </select>
          </div>
        )}

        {optionsError && (
          <div role="alert" style={{ color: '#b91c1c', fontSize: '0.8rem', marginBottom: 14 }}>
            {t(optionsError)}
          </div>
        )}

        {approvalMessage && (
          <div role="status" style={{ color: 'var(--teal-800)', backgroundColor: 'var(--teal-50)', border: '1px solid var(--teal-200)', borderRadius: 8, padding: '9px 10px', fontSize: '0.8rem', marginBottom: 14 }}>
            {t(approvalMessage)}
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
            {t('labPermissionModal.temporaryAccess')}
          </div>
        </div>

        {/* Actions */}
        <div style={{ display: 'flex', gap: 10 }}>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={onClose}
            disabled={loading}
            style={{ flex: 1 }}
          >
            {t('labPermissionModal.cancel')}
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={handleGrant}
            disabled={loading || optionsLoading || !accessOptions || Boolean(optionsError) || Boolean(approvalMessage) || accessOptions?.request_source === 'DOCTOR_ORDER_FULFILLED'}
            style={{ flex: 2 }}
          >
            {loading ? t('labPermissionModal.authorizing') : accessOptions?.request_source === 'DOCTOR_ORDER_FULFILLED' ? t('labPermissionModal.alreadyFulfilled') : t('labPermissionModal.allow')}
          </button>
        </div>
    </PatientDialog>
  );
}
