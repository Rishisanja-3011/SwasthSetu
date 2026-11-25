import React from 'react';
import { useTranslation } from 'react-i18next';
import { LanguageSelector } from './LanguageSelector';
import { ArrowRight, CheckCircle2, FlaskConical, Languages, Mic2, ShieldCheck, Stethoscope } from 'lucide-react';

const url = (name, fallback) => `${(import.meta.env[name] || fallback).replace(/\/$/, '')}`;
const patient = url('VITE_PATIENT_APP_URL', 'http://localhost:5176');
const doctor = url('VITE_DOCTOR_APP_URL', 'http://localhost:5175');
const lab = url('VITE_LAB_APP_URL', 'http://localhost:3000');

export function LandingApp() {
  const { t, i18n } = useTranslation();
  const loginUrl = new URL(patient + '/login', window.location.href);
  loginUrl.searchParams.set('lang', i18n.resolvedLanguage);

  return <div className="landing-app">
    <header className="landing-nav"><a href="#top" className="brand"><span><Stethoscope size={21} /></span>SwasthSetu</a><nav><a href="#problem">{t('why')}</a><a href="#how">{t('how')}</a><a href={loginUrl.href}>{t('patientLogin')}</a><a href={`${doctor}/login`}>{t('doctor')}</a><a className="nav-cta" href={`${lab}/`}>{t('lab')} <ArrowRight size={15} /></a><LanguageSelector /></nav></header>
    <main id="top">
      <section className="hero section-wrap"><div className="hero-copy"><span className="eyebrow">{t('heroTag')}</span><h1>{t('heroTitle')}</h1><p>{t('heroDescription')}</p><div className="hero-actions"><a className="primary" href={loginUrl.href}>{t('start')} <ArrowRight size={17} /></a><a className="secondary" href="#how">{t('seeHow')}</a></div><small className="trust"><ShieldCheck size={16} /> {t('trust')}</small></div><div className="hero-stage"><div className="orbit orbit-a" /><div className="orbit orbit-b" /><div className="float-chip chip-a"><Languages size={15} /> {t('multilingual')}</div><div className="float-chip chip-b"><ShieldCheck size={15} /> {t('patientOwned')}</div><div className="voice-card"><div className="card-top"><span><Mic2 size={17} /> {t('voice')}</span><b>{t('ready')}</b></div><div className="speech" lang="hi">“मुझे तीन दिनों से पेट में तेज़ दर्द है…”</div><div className="structured"><small>{t('structured')}</small><strong>{t('complaint')}</strong><span>{t('preserved')}</span></div><div className="card-foot"><Languages size={16} /> {t('spokenLanguages')}</div></div></div></section>
      <section id="problem" className="section-wrap"><div className="center-heading"><span className="eyebrow">{t('problemTag')}</span><h2>{t('problemTitle')}</h2><p>{t('problemDescription')}</p></div><div className="stats"><article><strong>12<span>/25</span></strong><p>{t('studyPatients')}</p></article><article><strong>6<span>/25</span></strong><p>{t('studyWorkers')}</p></article></div><small className="source">{t('source')}{' '}<em>Frontiers in Communication</em>{t('sourceDate')}</small></section>
      <section className="case-study"><div className="section-wrap case-grid"><div><span className="eyebrow">{t('caseTag')}</span><h2>{t('caseTitle')}</h2><p>{t('caseDescription')}</p></div><blockquote>{t('caseQuote')}</blockquote></div></section>
      <section id="how" className="section-wrap"><div className="center-heading"><span className="eyebrow">{t('workflow')}</span><h2>{t('workflowTitle')}</h2></div><div className="steps"><article><span>01</span><Languages /><h3>{t('step1')}</h3><p>{t('step1Text')}</p></article><article><span>02</span><CheckCircle2 /><h3>{t('step2')}</h3><p>{t('step2Text')}</p></article><article><span>03</span><Stethoscope /><h3>{t('step3')}</h3><p>{t('step3Text')}</p></article><article><span>04</span><FlaskConical /><h3>{t('step4')}</h3><p>{t('step4Text')}</p></article></div></section>
      <section className="section-wrap workspaces"><div><span className="eyebrow">{t('workspace')}</span><h2>{t('workspaceTitle')}</h2><p>{t('workspaceText')}</p></div><div className="workspace-links"><a href={`${doctor}/login`}><Stethoscope /><strong>{t('doctor')}</strong><span>{t('doctorText')} <ArrowRight size={15} /></span></a><a href={`${lab}/`}><FlaskConical /><strong>{t('lab')}</strong><span>{t('labText')} <ArrowRight size={15} /></span></a></div></section>
    </main><footer>{t('footer')}</footer>
  </div>;
}
