import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Stethoscope, ShieldCheck, Sparkles, ArrowRight, CheckCircle2, User, Phone, Building, KeyRound } from 'lucide-react';
import { useDoctorAuth } from '../context/DoctorAuthContext';

const DEMO_DOCTOR_CODE = 'DOC-652';
const DEMO_DOCTOR_PHONE = '+91 98111 22334';

export const DoctorLoginScreen = () => {
  const [activeTab, setActiveTab] = useState('login'); // 'login' | 'register'
  const [doctorCode, setDoctorCode] = useState('');
  const [phone, setPhone] = useState('');

  // Registration state
  const [name, setName] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [specialty, setSpecialty] = useState('General Physician');
  const [clinicName, setClinicName] = useState('');

  const { login, register, loading, error } = useDoctorAuth();
  const navigate = useNavigate();
  const publicSite = `${(import.meta.env.VITE_LANDING_APP_URL || 'http://localhost:5174').replace(/\/$/, '')}/`;

  const handleLogin = async (e) => {
    e.preventDefault();
    try {
      await login({ doctor_code: doctorCode, phone });
      navigate('/');
    } catch (err) {
      console.error(err);
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    try {
      await register({
        name,
        phone: regPhone,
        specialty,
        clinic_name: clinicName,
      });
      navigate('/');
    } catch (err) {
      console.error(err);
    }
  };

  const handleDemoFill = () => {
    setDoctorCode(DEMO_DOCTOR_CODE);
    setPhone(DEMO_DOCTOR_PHONE);
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '32px 16px',
        position: 'relative',
        zIndex: 1,
      }}
    >
      <div
        className="v-card fade-in"
        style={{
          maxWidth: 480,
          width: '100%',
          padding: '36px 32px',
          boxShadow: 'var(--neo-raised-lg)',
          borderRadius: 'var(--radius-xl)',
        }}
      >
        {/* Brand Header */}
        <div style={{ textAlign: 'center', marginBottom: 24 }}>
          <div
            style={{
              width: 54,
              height: 54,
              borderRadius: 16,
              background: 'var(--brand-gradient)',
              color: '#ffffff',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              margin: '0 auto 14px auto',
              boxShadow: 'var(--neo-btn-primary)',
              border: '1.5px solid rgba(255, 255, 255, 0.4)',
            }}
          >
            <Stethoscope size={30} />
          </div>
          <h1 style={{ fontSize: '1.65rem', fontWeight: 800, color: 'var(--main-text)', letterSpacing: '-0.025em' }}>
            SwasthSetu <span style={{ color: 'var(--hospital-blue)' }}>Doctor Portal</span>
          </h1>
          <p style={{ fontSize: '0.86rem', color: 'var(--muted-text)', marginTop: 4 }}>
            Doctor-Specific Queue • Dual Clinical Intake • Bounded Access
          </p>
        </div>

        <a
          href={publicSite}
          style={{
            display: 'block',
            textAlign: 'center',
            color: 'var(--hospital-blue)',
            fontSize: '0.8rem',
            fontWeight: 700,
            textDecoration: 'none',
            marginBottom: 16,
            transition: 'color 0.15s ease',
          }}
        >
          ← About SwasthSetu Public Portal
        </a>

        {/* Tab Switcher Well */}
        <div
          style={{
            display: 'flex',
            backgroundColor: 'var(--surface-inset)',
            boxShadow: 'var(--neo-inset-sm)',
            borderRadius: 'var(--radius-md)',
            padding: 4,
            marginBottom: 20,
            border: '1px solid var(--border-subtle)',
          }}
        >
          <button
            type="button"
            onClick={() => setActiveTab('login')}
            style={{
              flex: 1,
              padding: '9px 0',
              border: activeTab === 'login' ? '1px solid rgba(255, 255, 255, 0.9)' : 'none',
              borderRadius: 10,
              fontSize: '0.86rem',
              fontWeight: 700,
              cursor: 'pointer',
              backgroundColor: activeTab === 'login' ? 'var(--white)' : 'transparent',
              color: activeTab === 'login' ? 'var(--hospital-blue)' : 'var(--muted-text)',
              boxShadow: activeTab === 'login' ? 'var(--neo-raised-sm)' : 'none',
              transition: 'all 0.18s ease',
            }}
          >
            Doctor Login
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('register')}
            style={{
              flex: 1,
              padding: '9px 0',
              border: activeTab === 'register' ? '1px solid rgba(255, 255, 255, 0.9)' : 'none',
              borderRadius: 10,
              fontSize: '0.86rem',
              fontWeight: 700,
              cursor: 'pointer',
              backgroundColor: activeTab === 'register' ? 'var(--white)' : 'transparent',
              color: activeTab === 'register' ? 'var(--hospital-blue)' : 'var(--muted-text)',
              boxShadow: activeTab === 'register' ? 'var(--neo-raised-sm)' : 'none',
              transition: 'all 0.18s ease',
            }}
          >
            Register New Doctor
          </button>
        </div>

        {error && (
          <div
            className="fade-in"
            style={{
              padding: '11px 14px',
              borderRadius: 'var(--radius-md)',
              backgroundColor: 'var(--status-danger-bg)',
              border: '1px solid #FECACA',
              color: 'var(--status-danger-text)',
              fontSize: '0.84rem',
              fontWeight: 600,
              marginBottom: 16,
            }}
          >
            {error}
          </div>
        )}

        {/* Tab 1: Login Form */}
        {activeTab === 'login' && (
          <form onSubmit={handleLogin}>
            <div style={{ marginBottom: 16 }}>
              <label
                style={{
                  display: 'block',
                  fontSize: '0.8rem',
                  fontWeight: 700,
                  color: 'var(--main-text)',
                  marginBottom: 6,
                }}
              >
                Doctor Desk Code
              </label>
              <input
                type="text"
                value={doctorCode}
                onChange={(e) => setDoctorCode(e.target.value.toUpperCase())}
                placeholder={`e.g. ${DEMO_DOCTOR_CODE}`}
                style={{
                  width: '100%',
                  padding: '11px 14px',
                  borderRadius: 'var(--radius-md)',
                  fontSize: '0.94rem',
                  fontWeight: 700,
                  letterSpacing: '0.04em',
                }}
                required
              />
            </div>

            <div style={{ marginBottom: 20 }}>
              <label
                style={{
                  display: 'block',
                  fontSize: '0.8rem',
                  fontWeight: 700,
                  color: 'var(--main-text)',
                  marginBottom: 6,
                }}
              >
                Registered Phone Number
              </label>
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder={DEMO_DOCTOR_PHONE}
                style={{
                  width: '100%',
                  padding: '11px 14px',
                  borderRadius: 'var(--radius-md)',
                  fontSize: '0.92rem',
                }}
              />
            </div>

            <button
              type="submit"
              className="btn-primary"
              style={{
                width: '100%',
                padding: '12px 0',
                fontSize: '0.95rem',
                borderRadius: 'var(--radius-md)',
              }}
              disabled={loading}
            >
              {loading ? 'Authenticating...' : 'Sign In to Consultation Queue'}
            </button>

            {/* Quick Fill Demo Helper */}
            <div style={{ textAlign: 'center', marginTop: 14 }}>
              <button
                type="button"
                onClick={handleDemoFill}
                style={{
                  background: 'none',
                  border: 'none',
                  color: 'var(--hospital-blue)',
                  fontSize: '0.78rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  textDecoration: 'underline',
                }}
              >
                ⚡ Fill Dr. Ramesh Mehta Demo Credentials ({DEMO_DOCTOR_CODE})
              </button>
            </div>
          </form>
        )}

        {/* Tab 2: Register Form */}
        {activeTab === 'register' && (
          <form onSubmit={handleRegister}>
            <div style={{ marginBottom: 14 }}>
              <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, color: 'var(--main-text)', marginBottom: 5 }}>
                Doctor Full Name
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Dr. Ramesh Mehta"
                style={{
                  width: '100%',
                  padding: '10px 14px',
                  borderRadius: 'var(--radius-md)',
                  fontSize: '0.9rem',
                }}
                required
              />
            </div>

            <div style={{ marginBottom: 14 }}>
              <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, color: 'var(--main-text)', marginBottom: 5 }}>
                Specialty
              </label>
              <input
                type="text"
                value={specialty}
                onChange={(e) => setSpecialty(e.target.value)}
                placeholder="General Physician & Family Medicine"
                style={{
                  width: '100%',
                  padding: '10px 14px',
                  borderRadius: 'var(--radius-md)',
                  fontSize: '0.9rem',
                }}
                required
              />
            </div>

            <div style={{ marginBottom: 14 }}>
              <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, color: 'var(--main-text)', marginBottom: 5 }}>
                Clinic / Health Center Name
              </label>
              <input
                type="text"
                value={clinicName}
                onChange={(e) => setClinicName(e.target.value)}
                placeholder="Community Health Clinic"
                style={{
                  width: '100%',
                  padding: '10px 14px',
                  borderRadius: 'var(--radius-md)',
                  fontSize: '0.9rem',
                }}
                required
              />
            </div>

            <div style={{ marginBottom: 20 }}>
              <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, color: 'var(--main-text)', marginBottom: 5 }}>
                Mobile Number
              </label>
              <input
                type="text"
                value={regPhone}
                onChange={(e) => setRegPhone(e.target.value)}
                placeholder="+91 98111 22334"
                style={{
                  width: '100%',
                  padding: '10px 14px',
                  borderRadius: 'var(--radius-md)',
                  fontSize: '0.9rem',
                }}
                required
              />
            </div>

            <button
              type="submit"
              className="btn-primary"
              style={{
                width: '100%',
                padding: '12px 0',
                fontSize: '0.95rem',
                borderRadius: 'var(--radius-md)',
              }}
              disabled={loading}
            >
              {loading ? 'Creating Doctor Identity...' : 'Generate Doctor Code & QR Standee'}
            </button>
          </form>
        )}

        {/* Security Reassurance Footer */}
        <div
          style={{
            marginTop: 22,
            paddingTop: 16,
            borderTop: '1px solid var(--border-subtle)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 6,
            fontSize: '0.74rem',
            color: 'var(--muted-text)',
          }}
        >
          <ShieldCheck size={14} color="#0D9488" />
          <span>Doctor identity mapped strictly to own consultation queue.</span>
        </div>
      </div>
    </div>
  );
};
