import React from 'react';
import { useTranslation } from 'react-i18next';
import { LanguageSelector } from '../components/LanguageSelector';
import { ArrowRight, CheckCircle2, Languages, ShieldCheck, Stethoscope, FlaskConical, Mic2 } from 'lucide-react';
import './LandingPage.css';

const appLink = (key, fallback) => `${(import.meta.env[key] || fallback).replace(/\/$/, '')}/login`;

export function LandingPage() {
  const { t } = useTranslation();
  return (
    <div className="public-landing">
      <header className="landing-nav">
        <a href="/welcome" className="landing-brand"><span className="landing-brand-mark"><Stethoscope size={20} /></span><span>SwasthSetu</span></a>
        <div className="landing-nav-actions"><a href="/login" className="landing-nav-link">{t('welcome.patientLogin')}</a><a href={appLink('VITE_DOCTOR_APP_URL', 'http://localhost:5175')} className="landing-nav-link">{t('welcome.doctor')}</a><a href={appLink('VITE_LAB_APP_URL', 'http://localhost:3000')} className="landing-nav-cta">{t('welcome.lab')} <ArrowRight size={15} /></a><LanguageSelector /></div>
      </header>

      <div>
        <section className="landing-hero">
          <div className="landing-hero-copy"><span className="landing-eyebrow">{t('welcome.heroTag')}</span><h1>{t('welcome.heroTitle')}</h1><p>{t('welcome.heroDescription')}</p><div className="landing-hero-actions"><a className="landing-primary" href="/login">{t('welcome.start')} <ArrowRight size={17} /></a><a className="landing-secondary" href="#how-it-works">{t('welcome.seeHow')}</a></div><div className="landing-trust"><ShieldCheck size={16} /> {t('welcome.trust')}</div></div>
          <div className="landing-visual-stage"><div className="landing-orbit orbit-one" /><div className="landing-orbit orbit-two" /><div className="landing-spark spark-one">✦</div><div className="landing-spark spark-two">✦</div><div className="landing-float-chip chip-language"><Languages size={15} /> {t('welcome.multilingual')}</div><div className="landing-float-chip chip-secure"><ShieldCheck size={15} /> {t('welcome.patientOwned')}</div><div className="landing-hero-card"><div className="landing-hero-card-top"><span><Mic2 size={17} /> {t('welcome.voice')}</span><span className="landing-live-dot">{t('welcome.ready')}</span></div><div className="landing-speech" lang="hi">“मुझे तीन दिनों से पेट में तेज़ दर्द है…”</div><div className="landing-translation"><span>{t('welcome.structured')}</span><strong>{t('welcome.complaint')}</strong><small>{t('welcome.preserved')}</small></div><div className="landing-hero-footer"><Languages size={17} /> {t('welcome.spokenLanguages')}</div></div></div>
        </section>

        <section className="landing-section landing-problem"><div className="landing-section-heading"><span className="landing-eyebrow">{t('welcome.problemTag')}</span><h2>{t('welcome.problemTitle')}</h2><p>{t('welcome.problemDescription')}</p></div><div className="landing-stats"><article><strong>12<span>/25</span></strong><p>{t('welcome.studyPatients')}</p></article><article><strong>6<span>/25</span></strong><p>{t('welcome.studyWorkers')}</p></article></div><p className="landing-source">{t('welcome.source')} <em>Frontiers in Communication</em>{t('welcome.sourceDate')}</p></section>

        <section className="landing-section landing-callout"><div><span className="landing-eyebrow">{t('welcome.caseTag')}</span><h2>{t('welcome.caseTitle')}</h2><p>{t('welcome.caseDescription')}</p></div><div className="landing-quote">{t('welcome.caseQuote')}</div></section>

        <section id="how-it-works" className="landing-section"><div className="landing-section-heading"><span className="landing-eyebrow">{t('welcome.workflow')}</span><h2>{t('welcome.workflowTitle')}</h2></div><div className="landing-steps"><article><span>01</span><Languages size={24} /><h3>{t('welcome.step1')}</h3><p>{t('welcome.step1Text')}</p></article><article><span>02</span><CheckCircle2 size={24} /><h3>{t('welcome.step2')}</h3><p>{t('welcome.step2Text')}</p></article><article><span>03</span><Stethoscope size={24} /><h3>{t('welcome.step3')}</h3><p>{t('welcome.step3Text')}</p></article><article><span>04</span><FlaskConical size={24} /><h3>{t('welcome.step4')}</h3><p>{t('welcome.step4Text')}</p></article></div></section>

        <section className="landing-section landing-audience"><div><span className="landing-eyebrow">{t('welcome.workspace')}</span><h2>{t('welcome.workspaceTitle')}</h2><p>{t('welcome.workspaceText')}</p></div><div className="landing-audience-actions"><a href={appLink('VITE_DOCTOR_APP_URL', 'http://localhost:5175')} className="landing-role-card"><Stethoscope size={24} /><strong>{t('welcome.doctor')}</strong><span>{t('welcome.doctorText')} <ArrowRight size={16} /></span></a><a href={appLink('VITE_LAB_APP_URL', 'http://localhost:3000')} className="landing-role-card"><FlaskConical size={24} /><strong>{t('welcome.lab')}</strong><span>{t('welcome.labText')} <ArrowRight size={16} /></span></a></div></section>
      </div>
      <footer className="landing-footer">{t('welcome.footer')}</footer>
    </div>
  );
}
