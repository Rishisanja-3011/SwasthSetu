import { useTranslation } from 'react-i18next';
import React from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { QrCode, FileText, Clock, MessageSquareHeart, Activity } from 'lucide-react';
import { usePatient } from '../context/PatientContext';
import { isLiveConsultation } from '../utils/encounterState';
import './BottomNav.css';
import { useMediBotIntro } from '../context/MediBotIntroContext';

export function BottomNav() {
  const { t } = useTranslation();
  const { activeEncounter } = usePatient();
  const location = useLocation();
  const { triggerMediBotIntro } = useMediBotIntro();
  const handleAssistantClick = (event) => {
    if (location.pathname !== '/assistant') {
      event.preventDefault();
      triggerMediBotIntro();
    }
  };

  return (
    <nav className="patient-bottom-nav" aria-label={t('patientNav')}>
      <NavLink
        to="/"
        className={({ isActive }) => `nav-tab-item ${isActive ? 'active' : ''}`}
        end
      >
        <QrCode className="nav-tab-icon" />
        <span>{t('home')}</span>
      </NavLink>

      <NavLink
        to="/reports"
        className={({ isActive }) => `nav-tab-item ${isActive ? 'active' : ''}`}
      >
        <FileText className="nav-tab-icon" />
        <span>{t('reports')}</span>
      </NavLink>

      <NavLink
        to="/timeline"
        className={({ isActive }) => `nav-tab-item ${isActive ? 'active' : ''}`}
      >
        <Clock className="nav-tab-icon" />
        <span>{t('timeline')}</span>
      </NavLink>

      <NavLink
        to="/assistant"
        onClick={handleAssistantClick}
        className={({ isActive }) => `nav-tab-item ${isActive ? 'active' : ''}`}
      >
        <MessageSquareHeart className="nav-tab-icon" />
        <span>{t('assistant')}</span>
      </NavLink>
      {isLiveConsultation(activeEncounter) && (
        <NavLink to="/waiting" className={({ isActive }) => `nav-tab-item ${isActive ? 'active' : ''}`}>
          <Activity className="nav-tab-icon" />
          <span>{t('consultation')}</span>
        </NavLink>
      )}
    </nav>
  );
}
