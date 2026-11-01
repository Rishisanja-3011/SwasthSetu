import React from 'react';
import { NavLink } from 'react-router-dom';
import { Users, QrCode, Stethoscope, Clock, ShieldCheck, MapPin } from 'lucide-react';
import { useDoctorAuth } from '../context/DoctorAuthContext';

export const DoctorSidebar = () => {
  const { doctor, queue } = useDoctorAuth();
  const waitingCount = queue.filter(q => q.status === 'OPEN' || q.lifecycle_state === 'WAITING').length;

  return (
    <aside style={{
      width: 260,
      background: 'linear-gradient(180deg, rgba(255, 255, 255, 0.96) 0%, rgba(235, 245, 248, 0.96) 100%)',
      borderRight: '1px solid var(--border-subtle)',
      boxShadow: '4px 0 18px rgba(150, 185, 198, 0.15)',
      display: 'flex',
      flexDirection: 'column',
      justifyContent: 'space-between',
      padding: '24px 16px',
    }}>
      <div>
        {/* Navigation Items */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <NavLink
            to="/"
            end
            style={({ isActive }) => ({
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '11px 14px',
              borderRadius: 'var(--radius-md)',
              textDecoration: 'none',
              fontWeight: 700,
              fontSize: '0.9rem',
              color: isActive ? 'var(--hospital-blue)' : 'var(--muted-text)',
              backgroundColor: isActive ? 'var(--surface-raised)' : 'transparent',
              border: isActive ? '1px solid var(--border-subtle)' : '1px solid transparent',
              boxShadow: isActive ? 'var(--neo-raised-sm)' : 'none',
              transition: 'all 0.15s ease',
            })}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <Users size={18} />
              <span>Today's Queue</span>
            </div>
            {waitingCount > 0 && (
              <span style={{
                backgroundColor: 'var(--hospital-blue)',
                color: '#ffffff',
                fontSize: '0.72rem',
                fontWeight: 800,
                padding: '2px 8px',
                borderRadius: 12,
              }}>
                {waitingCount}
              </span>
            )}
          </NavLink>

          <NavLink
            to="/qr"
            style={({ isActive }) => ({
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              padding: '11px 14px',
              borderRadius: 'var(--radius-md)',
              textDecoration: 'none',
              fontWeight: 700,
              fontSize: '0.9rem',
              color: isActive ? 'var(--hospital-blue)' : 'var(--muted-text)',
              backgroundColor: isActive ? 'var(--surface-raised)' : 'transparent',
              border: isActive ? '1px solid var(--border-subtle)' : '1px solid transparent',
              boxShadow: isActive ? 'var(--neo-raised-sm)' : 'none',
              transition: 'all 0.15s ease',
            })}
          >
            <QrCode size={18} />
            <span>Doctor QR Standee</span>
          </NavLink>
        </div>

        {/* Doctor Summary Card */}
        {doctor && (
          <div style={{
            marginTop: 28,
            padding: 16,
            borderRadius: 'var(--radius-md)',
            backgroundColor: 'var(--surface-inset)',
            border: '1px solid var(--border-inset)',
            boxShadow: 'var(--neo-inset-sm)',
          }}>
            <div style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--muted-text)', textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: 6 }}>
              Clinic Desk Profile
            </div>
            <div style={{ fontSize: '0.92rem', fontWeight: 800, color: 'var(--main-text)' }}>
              {doctor.name}
            </div>
            <div style={{ fontSize: '0.8rem', color: 'var(--hospital-blue)', fontWeight: 600, marginTop: 2 }}>
              {doctor.specialty || 'General Physician'}
            </div>
            <div style={{
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              fontSize: '0.78rem',
              color: 'var(--muted-text)',
              marginTop: 10,
            }}>
              <MapPin size={14} color="var(--hospital-blue)" />
              <span>Desk Standee Live</span>
            </div>
          </div>
        )}
      </div>

      {/* Security & Access Notice */}
      <div style={{
        padding: 12,
        borderRadius: 'var(--radius-md)',
        backgroundColor: 'var(--surface-inset)',
        border: '1px solid var(--border-inset)',
        boxShadow: 'var(--neo-inset-sm)',
        fontSize: '0.74rem',
        color: 'var(--muted-text)',
        lineHeight: 1.5,
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700, color: 'var(--main-text)', marginBottom: 4 }}>
          <ShieldCheck size={14} color="#0D9488" />
          <span>SwasthSetu Security</span>
        </div>
        Doctor queries locked automatically upon consultation closure. Raw audio destroyed.
      </div>
    </aside>
  );
};
