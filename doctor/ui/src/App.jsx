import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Activity } from 'lucide-react';
import { DoctorAuthProvider, useDoctorAuth } from './context/DoctorAuthContext';
import { DoctorNavbar } from './components/DoctorNavbar';
import { BackgroundEffect } from './components/BackgroundEffect';
import { DoctorLoginScreen } from './pages/DoctorLoginScreen';
import { DoctorQueueScreen } from './pages/DoctorQueueScreen';
import { ClinicalCockpitScreen } from './pages/ClinicalCockpitScreen';
import { DoctorQRScreen } from './pages/DoctorQRScreen';

// Clean Clinical Layout Shell with Soft Aqua Background & Navbar
const DoctorLayout = ({ children }) => {
  const { doctor, authLoading } = useDoctorAuth();

  if (authLoading) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
        <div className="v-card fade-in" style={{ padding: '36px 48px', textAlign: 'center', maxWidth: 420 }}>
          <div
            style={{
              width: 50,
              height: 50,
              borderRadius: 14,
              backgroundColor: 'var(--lavender-soft)',
              color: 'var(--hospital-blue)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              margin: '0 auto 16px auto',
              boxShadow: 'var(--neo-raised-sm)',
            }}
          >
            <Activity size={26} className="spin" />
          </div>
          <h3 style={{ fontSize: '1.15rem', fontWeight: 800, color: 'var(--main-text)' }}>
            Restoring Secure Doctor Session
          </h3>
          <p style={{ fontSize: '0.86rem', color: 'var(--muted-text)', marginTop: 6 }}>
            Validating encounter credentials and doctor cockpit...
          </p>
        </div>
      </div>
    );
  }

  if (!doctor) {
    return <Navigate to="/login" replace />;
  }

  return (
    <div className="app-container">
      <DoctorNavbar />
      <main className="main-wrapper">
        <div className="content-area">
          {children}
        </div>
      </main>
    </div>
  );
};

export default function App() {
  return (
    <DoctorAuthProvider>
      <BrowserRouter>
        <div className="app-container">
          <BackgroundEffect />
          <Routes>
            <Route path="/login" element={<DoctorLoginScreen />} />

            <Route
              path="/"
              element={
                <DoctorLayout>
                  <DoctorQueueScreen />
                </DoctorLayout>
              }
            />

            <Route
              path="/cockpit/:encounterId"
              element={
                <DoctorLayout>
                  <ClinicalCockpitScreen />
                </DoctorLayout>
              }
            />

            <Route
              path="/qr"
              element={
                <DoctorLayout>
                  <DoctorQRScreen />
                </DoctorLayout>
              }
            />

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </div>
      </BrowserRouter>
    </DoctorAuthProvider>
  );
}
