import { useTranslation } from 'react-i18next';
import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CalendarDays, Stethoscope, Building2, FlaskConical, ChevronRight, FileText, RefreshCw } from 'lucide-react';
import { usePatient } from '../context/PatientContext';
import { patientApi } from '../services/patientApi';
import { patientLocale, reportTypeLabel } from '../utils/patientLabels';
import { PatientDialog } from '../components/PatientDialog';
import './TimelineScreen.css';

const date = (value, time = false) => value ? new Date(value).toLocaleString(patientLocale(), {
  day: 'numeric', month: 'short', year: 'numeric', ...(time ? { hour: '2-digit', minute: '2-digit' } : {}),
}) : '';
const text = (value) => Array.isArray(value) ? value.join(', ') : typeof value === 'string' && value.trim() ? value : '';

function ConsultationDetails({ consultation }) {
  const { t } = useTranslation();
  const notRecorded = t('timelineScreen.notRecorded');
  const details = consultation.details;
  const intake = details.intake;
  const clinical = intake?.structured_data?.clinical_intake || intake?.structured_data || {};
  return <>
    <div className="consultation-doctor">
      <span className="consultation-icon"><Stethoscope size={25} /></span>
      <div><h3>{details.doctor?.name || t('timelineScreen.doctorUnavailable')}</h3><p>{details.doctor?.specialty}</p><p>{details.doctor?.clinic_name}</p></div>
    </div>
    <dl className="consultation-facts">
      <div><dt>{t('timelineScreen.date')}</dt><dd>{date(details.created_at, true) || notRecorded}</dd></div>
      <div><dt>{t('timelineScreen.visit')}</dt><dd>{details.visit_type === 'REVISITING' ? t('timelineScreen.followUp') : t('timelineScreen.newVisit')}</dd></div>
      <div><dt>{t('timelineScreen.intakeSubmitted')}</dt><dd>{date(intake?.confirmed_at || intake?.created_at, true) || notRecorded}</dd></div>
      <div><dt>{t('timelineScreen.status')}</dt><dd>{details.status === 'CLOSED' ? t('timelineScreen.closedDate', { date: date(details.ended_at) || notRecorded }) : t('timelineScreen.open')}</dd></div>
    </dl>
    <section className="consultation-section">
      <h3><FileText size={18} />{' '}{t('timelineScreen.yourIntake')}</h3>
      {!intake ? <p>{t('timelineScreen.noIntake')}</p> : intake.input_mode === 'SKIPPED' ? <p>{t('timelineScreen.skipped')}</p> : <>
        <blockquote>{intake.transcript || t('timelineScreen.noStatement')}</blockquote>
        <dl className="consultation-facts">
          <div><dt>{t('timelineScreen.complaint')}</dt><dd>{text(intake.chief_complaint || clinical.chief_complaint) || notRecorded}</dd></div>
          <div><dt>{t('timelineScreen.duration')}</dt><dd>{text(intake.duration || clinical.duration) || notRecorded}</dd></div>
          <div><dt>{t('timelineScreen.symptoms')}</dt><dd>{text(intake.symptoms?.length ? intake.symptoms : clinical.symptoms) || notRecorded}</dd></div>
          <div><dt>{t('timelineScreen.input')}</dt><dd>{intake.input_mode === 'VOICE' ? t('timelineScreen.voice') : t('timelineScreen.text')}</dd></div>
        </dl>
      </>}
    </section>
    <section className="consultation-section">
      <h3><FlaskConical size={18} />{' '}{t('timelineScreen.tests')}</h3>
      {details.diagnostic_orders.length === 0 ? <p>{t('timelineScreen.noTestsDetailed')}</p> : details.diagnostic_orders.map((order) => <article key={order.id} className="consultation-order">
        <div className="consultation-order-heading"><strong>{reportTypeLabel(t, order.test_type, order.test_type.replaceAll('_', ' '))}</strong><span className="consultation-status">{order.status === 'COMPLETED' ? t('timelineScreen.completed') : t('timelineScreen.ordered')}</span></div>
        <p className="consultation-muted">{t('timelineScreen.ordered')}{' '}{date(order.created_at, true)}</p>
        {order.clinical_notes && <p>{order.clinical_notes}</p>}
        {order.report ? <Link to={`/report/${order.report.id}`} className="consultation-report-link">{t('timelineScreen.viewPublished')}{' '}{order.report.laboratory_name}<ChevronRight size={16} /></Link> : <p className="consultation-muted">{t('timelineScreen.pendingReport')}</p>}
      </article>)}
    </section>
    {details.consultation_note && <section className="consultation-section"><h3>{t('timelineScreen.notes')}</h3><p style={{ whiteSpace: 'pre-wrap' }}>{details.consultation_note}</p></section>}
  </>;
}

export function TimelineScreen() {
  const { t } = useTranslation();
  const { patient } = usePatient();
  const [consultations, setConsultations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);
  const [params, setParams] = useSearchParams();
  const selectedId = params.get('consultation');
  const selected = consultations.find((item) => String(item.details.encounter_id) === selectedId);

  useEffect(() => {
    let cancelled = false;
    setLoading(true); setError(''); setConsultations([]);
    patientApi.getHealthTimeline().then((items) => { if (!cancelled) setConsultations(items); })
      .catch(() => { if (!cancelled) setError('timelineScreen.loadFailed'); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [patient?.id, reload]);

  return <div className="consultation-timeline page-reading-container">
    <header className="consultation-page-header page-heading">
      <div><span className="page-eyebrow">{t('timelineScreen.eyebrow')}</span><h1>{t('timelineScreen.myVisits')}</h1><p>{t('timelineScreen.description')}</p></div>
      <button className="btn btn-secondary" onClick={() => setReload((v) => v + 1)} disabled={loading} aria-label={t('timelineScreen.refresh')}><RefreshCw size={17} /></button>
    </header>
    {loading ? <div className="consultation-empty" role="status">{t('timelineScreen.loading')}</div> : error ? <div className="consultation-empty" role="alert"><p>{t(error)}</p><button className="btn btn-primary" onClick={() => setReload((v) => v + 1)}>{t('timelineScreen.retry')}</button></div> : consultations.length === 0 ? <div className="consultation-empty"><CalendarDays size={34} /><h2>{t('timelineScreen.firstVisit')}</h2><p>{t('timelineScreen.empty')}</p><Link to="/" className="btn btn-primary">{t('timelineScreen.start')}</Link></div> : <>
      <div className="consultation-count">{t('timelineScreen.visitCount', { count: consultations.length })}{' '}{t('timelineScreen.sortOrder')}</div>
       <div className="consultation-list">{consultations.map((item, index) => {
        const details = item.details;
        const ordered = details.diagnostic_orders.length;
         return <button key={item.id} type="button" className="consultation-card" style={{ '--timeline-delay': `${Math.min(index * 90, 540)}ms` }} onClick={() => setParams({ consultation: details.encounter_id })} aria-label={t('timelineScreen.openVisit', { doctor: details.doctor?.name || t('timelineScreen.doctor'), date: date(item.timestamp) || t('timelineScreen.notRecorded') })}>
          <span className="consultation-date"><strong>{new Date(item.timestamp).getDate()}</strong><span>{new Date(item.timestamp).toLocaleDateString(undefined, { month: 'short', year: 'numeric' })}</span></span>
          <span className="consultation-card-main"><span className="consultation-card-top"><strong>{details.doctor?.name || t('timelineScreen.doctorUnavailable')}</strong><span className={`consultation-status ${details.status === 'OPEN' ? 'is-open' : ''}`}>{details.status === 'CLOSED' ? t('timelineScreen.completed') : t('timelineScreen.openShort')}</span></span>
            <span className="consultation-muted"><Building2 size={14} />{details.doctor?.clinic_name || t('timelineScreen.noClinic')}</span>
            <span className="consultation-card-bottom"><span>{details.visit_type === 'REVISITING' ? t('timelineScreen.followUpShort') : t('timelineScreen.newVisit')}</span><span><FlaskConical size={14} />{ordered ? t('timelineScreen.testCount', { count: ordered }) : t('timelineScreen.noTests')}</span></span>
          </span><ChevronRight size={20} className="consultation-chevron" />
        </button>;
      })}</div>
    </>}
    {selected && <PatientDialog title={t('timelineScreen.detailLabel')} onClose={() => setParams({})}><ConsultationDetails consultation={selected} /></PatientDialog>}
    {!loading && !error && selectedId && !selected && <p role="status">{t('timelineScreen.unavailable')}</p>}
  </div>;
}
