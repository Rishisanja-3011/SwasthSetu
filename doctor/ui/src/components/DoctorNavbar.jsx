import React, { useState } from 'react';
import { Stethoscope, LogOut, ShieldCheck, ChevronDown, Menu, X, ClipboardList, FileText, Users, QrCode } from 'lucide-react';
import { useLocation, useNavigate, NavLink } from 'react-router-dom';
import { useDoctorAuth } from '../context/DoctorAuthContext';
import { DoctorProfileDropdown } from './DoctorProfileDropdown';

export const DoctorNavbar = () => {
  const { doctor, logout } = useDoctorAuth();
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const initial = doctor?.name?.replace('Dr. ', '').charAt(0) || 'D';

  return (
    <header className="doctor-navbar">
      <div className="doctor-navbar-inner">
        {/* Brand & Clinic Info (Left) */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
          <div
            onClick={() => navigate('/')}
            className="brand-section"
            role="button"
            tabIndex={0}
            onKeyDown={(e) => e.key === 'Enter' && navigate('/')}
          >
            <div className="brand-icon-box">
              <Stethoscope size={22} />
            </div>
            <div className="brand-title-wrap">
              <div className="brand-name">
                SwasthSetu
                <span className="brand-version">Doctor</span>
              </div>
              <div className="brand-subtitle">
                {doctor?.clinic_name || 'Mehta Community Health Clinic'}
              </div>
            </div>
          </div>
        </div>

        {/* Center Desktop Navigation Pill Well */}
        <nav className="navbar-desktop-nav" aria-label="Doctor Portal Navigation">
          <NavLink
            to="/"
            end
            className={({ isActive }) => `desktop-nav-link ${isActive ? 'active' : ''}`}
          >
            <Users size={16} />
            <span>Today's Queue</span>
          </NavLink>

          <NavLink
            to="/qr"
            className={({ isActive }) => `desktop-nav-link ${isActive ? 'active' : ''}`}
          >
            <QrCode size={16} />
            <span>Clinic QR Standee</span>
          </NavLink>
        </nav>

        {/* Controls & Interactive Doctor Profile (Right) */}
        <div className="navbar-right">
          {/* Workspace Quick-Menu (Cockpit Mode Only) */}
          {location.pathname.startsWith('/cockpit/') && (
            <div style={{ position: 'relative' }}>
              <button
                type="button"
                onClick={() => setIsMenuOpen((open) => !open)}
                aria-label="Open doctor workspace menu"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '7px 12px',
                  border: '1px solid var(--border-subtle)',
                  borderRadius: 'var(--radius-md)',
                  background: 'var(--surface-raised)',
                  boxShadow: 'var(--neo-raised-sm)',
                  color: 'var(--main-text)',
                  cursor: 'pointer',
                  fontWeight: 700,
                  fontSize: '0.82rem',
                  transition: 'all 0.18s ease',
                }}
              >
                {isMenuOpen ? <X size={16} /> : <Menu size={16} />}
                <span>Workspace</span>
              </button>
              {isMenuOpen && (
                <div
                  className="fade-in"
                  style={{
                    position: 'absolute',
                    right: 0,
                    top: 'calc(100% + 8px)',
                    width: 200,
                    padding: 8,
                    background: 'var(--surface-raised)',
                    border: '1px solid var(--border-subtle)',
                    borderRadius: 'var(--radius-md)',
                    boxShadow: 'var(--neo-raised-lg)',
                    zIndex: 200,
                  }}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setIsMenuOpen(false);
                      navigate('/');
                    }}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 8,
                      width: '100%',
                      padding: '9px 12px',
                      border: 0,
                      borderRadius: 8,
                      background: 'transparent',
                      textAlign: 'left',
                      cursor: 'pointer',
                      color: 'var(--main-text)',
                      fontWeight: 600,
                      fontSize: '0.85rem',
                      transition: 'background-color 0.15s ease',
                    }}
                    onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = 'var(--surface-inset)')}
                    onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = 'transparent')}
                  >
                    <ClipboardList size={16} color="var(--hospital-blue)" />
                    <span>Consultations Queue</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsMenuOpen(false);
                      document.getElementById('doctor-reports')?.scrollIntoView({ behavior: 'smooth' });
                    }}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 8,
                      width: '100%',
                      padding: '9px 12px',
                      border: 0,
                      borderRadius: 8,
                      background: 'transparent',
                      textAlign: 'left',
                      cursor: 'pointer',
                      color: 'var(--main-text)',
                      fontWeight: 600,
                      fontSize: '0.85rem',
                      transition: 'background-color 0.15s ease',
                    }}
                    onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = 'var(--surface-inset)')}
                    onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = 'transparent')}
                  >
                    <FileText size={16} color="var(--hospital-blue)" />
                    <span>CBC Reports</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Bounded Access Assurance Indicator */}
          <div
            className="bounded-shield-pill"
            title="Active consultation session is bounded and cryptographically attested."
          >
            <ShieldCheck size={14} color="#0D9488" />
            <span>Bounded Access Active</span>
          </div>

          {/* Clickable Doctor Identity Badge (Opens Profile Dropdown) */}
          {doctor && (
            <div style={{ position: 'relative' }}>
              <button
                type="button"
                onClick={() => setIsProfileOpen(!isProfileOpen)}
                className="doctor-badge-btn"
                title="View Doctor Profile & Standee"
                aria-label="Doctor Profile menu"
                aria-expanded={isProfileOpen}
              >
                <div className="doctor-avatar-circle">
                  {initial}
                </div>
                <div style={{ textAlign: 'left', lineHeight: 1.2 }}>
                  <div style={{ fontSize: '0.86rem', fontWeight: 700, color: 'var(--main-text)' }}>
                    {doctor.name}
                  </div>
                  <div style={{ fontSize: '0.72rem', color: 'var(--muted-text)', fontWeight: 600 }}>
                    {doctor.doctor_code || doctor.qr_code_id || 'DOC'}
                  </div>
                </div>
                <ChevronDown size={14} color="var(--muted-text)" />
              </button>

              <DoctorProfileDropdown
                isOpen={isProfileOpen}
                onClose={() => setIsProfileOpen(false)}
              />
            </div>
          )}

          {/* Logout Button */}
          <button
            type="button"
            onClick={handleLogout}
            title="Log out of Doctor Portal"
            aria-label="Logout"
            style={{
              width: 38,
              height: 38,
              borderRadius: 'var(--radius-md)',
              background: 'var(--surface-raised)',
              border: '1px solid var(--border-subtle)',
              boxShadow: 'var(--neo-raised-sm)',
              color: 'var(--muted-text)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              transition: 'all 0.18s ease',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.color = '#DC2626';
              e.currentTarget.style.borderColor = '#FCA5A5';
              e.currentTarget.style.boxShadow = 'var(--neo-raised-hover)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.color = 'var(--muted-text)';
              e.currentTarget.style.borderColor = 'var(--border-subtle)';
              e.currentTarget.style.boxShadow = 'var(--neo-raised-sm)';
            }}
          >
            <LogOut size={16} />
          </button>
        </div>
      </div>
    </header>
  );
};
