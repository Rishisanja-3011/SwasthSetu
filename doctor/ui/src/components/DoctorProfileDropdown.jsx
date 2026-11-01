import React, { useState, useEffect, useRef } from 'react';
import { X, Copy, Check, Download, Shield, Sparkles, Building, UserCheck } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { useDoctorAuth } from '../context/DoctorAuthContext';

export const DoctorProfileDropdown = ({ isOpen, onClose }) => {
  const { doctor } = useDoctorAuth();
  const [copied, setCopied] = useState(false);
  const dropdownRef = useRef(null);

  const doctorName = doctor?.name || 'Dr. Ramesh Mehta';
  const doctorCode = doctor?.doctor_code || doctor?.qr_code_id || 'DOC-409';
  const specialty = doctor?.specialty || 'General Physician & Family Medicine';
  const clinicName = doctor?.clinic_name || 'Mehta Community Health Clinic';
  const initial = doctorName.replace('Dr. ', '').charAt(0) || 'D';
  const patientOrigin = import.meta.env.VITE_PATIENT_APP_URL || 'http://localhost:5176';
  const scanUrl = `${patientOrigin.replace(/\/$/, '')}/scan/doctor/${encodeURIComponent(doctorCode)}`;

  // Click outside listener
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        onClose();
      }
    };
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleCopy = () => {
    navigator.clipboard.writeText(doctorCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownloadQR = () => {
    const svgEl = document.getElementById('doctor-profile-qr-svg');
    if (!svgEl) return;

    const svgData = new XMLSerializer().serializeToString(svgEl);
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    const img = new Image();

    // High resolution (800 x 800) for sharp print/scan clarity
    canvas.width = 800;
    canvas.height = 800;

    const svgBlob = new Blob([svgData], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);

    img.onload = () => {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);

      const pngUrl = canvas.toDataURL('image/png');
      const downloadLink = document.createElement('a');
      downloadLink.href = pngUrl;
      downloadLink.download = `doctor-qr-${doctorCode}.png`;
      document.body.appendChild(downloadLink);
      downloadLink.click();
      document.body.removeChild(downloadLink);
    };

    img.src = url;
  };

  return (
    <>
      {/* Mobile Backdrop */}
      <div
        className="profile-backdrop"
        onClick={onClose}
        style={{
          position: 'fixed',
          inset: 0,
          backgroundColor: 'rgba(22, 45, 53, 0.45)',
          backdropFilter: 'blur(4px)',
          zIndex: 998,
          display: 'none',
        }}
      />

      <div
        ref={dropdownRef}
        className="fade-in profile-dropdown-container"
        style={{
          position: 'absolute',
          top: 'calc(100% + 12px)',
          right: 0,
          width: 380,
          maxWidth: '92vw',
          borderRadius: 'var(--radius-xl)',
          border: '1px solid var(--border-subtle)',
          boxShadow: 'var(--neo-raised-lg)',
          zIndex: 999,
          padding: 24,
          color: 'var(--main-text)',
          background: 'linear-gradient(145deg, #FFFFFF 0%, #EBF5F8 100%)',
        }}
      >
        {/* Header */}
        <div style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: 18,
          paddingBottom: 12,
          borderBottom: '1px solid var(--border-subtle)',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ fontSize: '0.96rem', fontWeight: 800, color: 'var(--main-text)' }}>
              Doctor Profile
            </span>
            <span style={{
              fontSize: '0.7rem',
              fontWeight: 700,
              backgroundColor: 'var(--status-normal-bg)',
              color: '#0D9488',
              padding: '2px 9px',
              borderRadius: 'var(--radius-full)',
              border: '1px solid rgba(255, 255, 255, 0.9)',
            }}>
              Active Desk
            </span>
          </div>
          <button
            onClick={onClose}
            style={{
              background: 'var(--surface-raised)',
              border: '1px solid var(--border-subtle)',
              boxShadow: 'var(--neo-raised-sm)',
              color: 'var(--muted-text)',
              cursor: 'pointer',
              padding: 5,
              borderRadius: 8,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              transition: 'all 0.15s ease',
            }}
            title="Close"
          >
            <X size={16} />
          </button>
        </div>

        {/* Doctor Information Card */}
        <div style={{ textAlign: 'center', marginBottom: 18 }}>
          <div style={{
            width: 56,
            height: 56,
            borderRadius: '50%',
            background: 'var(--brand-gradient)',
            color: '#FFFFFF',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontWeight: 800,
            fontSize: '1.35rem',
            margin: '0 auto 12px auto',
            boxShadow: 'var(--neo-btn-primary)',
            border: '2px solid rgba(255, 255, 255, 0.9)',
          }}>
            {initial}
          </div>
          <h3 style={{ fontSize: '1.18rem', fontWeight: 800, color: 'var(--main-text)', marginBottom: 2 }}>
            {doctorName}
          </h3>
          <p style={{ fontSize: '0.86rem', color: 'var(--hospital-blue)', fontWeight: 600 }}>
            {specialty}
          </p>
          <p style={{ fontSize: '0.78rem', color: 'var(--muted-text)', marginTop: 2 }}>
            {clinicName} • Consultation Desk
          </p>
        </div>

        {/* Doctor Code Box with Copy */}
        <div style={{
          backgroundColor: 'var(--surface-inset)',
          borderRadius: 'var(--radius-md)',
          padding: '10px 14px',
          border: '1px solid var(--border-inset)',
          boxShadow: 'var(--neo-inset-sm)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: 18,
        }}>
          <div>
            <div style={{ fontSize: '0.7rem', color: 'var(--muted-text)', textTransform: 'uppercase', fontWeight: 700, letterSpacing: '0.04em' }}>
              Doctor Desk Code
            </div>
            <div style={{
              fontSize: '1.05rem',
              fontWeight: 800,
              fontFamily: 'var(--font-mono)',
              color: 'var(--hospital-blue)',
              letterSpacing: '0.02em',
              marginTop: 1,
            }}>
              {doctorCode}
            </div>
          </div>
          <button
            onClick={handleCopy}
            className="btn-secondary"
            style={{
              padding: '6px 12px',
              fontSize: '0.76rem',
              borderRadius: 8,
            }}
            title="Copy doctor code"
          >
            {copied ? <Check size={14} color="#0D9488" /> : <Copy size={14} />}
            <span>{copied ? 'Copied' : 'Copy'}</span>
          </button>
        </div>

        {/* QR Code Standee Preview Card */}
        <div style={{
          background: 'var(--white)',
          borderRadius: 'var(--radius-md)',
          padding: 16,
          border: '1px solid var(--border-subtle)',
          boxShadow: 'var(--neo-raised-sm)',
          textAlign: 'center',
          marginBottom: 18,
        }}>
          <div style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--muted-text)', marginBottom: 10 }}>
            Patient Check-In QR Standee
          </div>

          <div style={{
            display: 'inline-block',
            padding: 12,
            backgroundColor: '#ffffff',
            borderRadius: 12,
            boxShadow: '0 2px 8px rgba(150, 185, 198, 0.25)',
            border: '1px solid var(--border-subtle)',
          }}>
            <QRCodeSVG
              id="doctor-profile-qr-svg"
              value={scanUrl}
              size={150}
              level="H"
              includeMargin={false}
            />
          </div>

          <div style={{ fontSize: '0.72rem', color: 'var(--muted-text)', marginTop: 8 }}>
            Point patient here to begin automated symptom intake
          </div>
        </div>

        {/* Action Controls */}
        <button
          onClick={handleDownloadQR}
          className="btn-primary"
          style={{
            width: '100%',
            padding: '11px 16px',
            fontSize: '0.88rem',
            borderRadius: 'var(--radius-md)',
          }}
        >
          <Download size={15} />
          <span>Download QR Standee Image</span>
        </button>

        <div style={{
          marginTop: 14,
          paddingTop: 10,
          borderTop: '1px solid var(--border-subtle)',
          display: 'flex',
          alignItems: 'center',
          gap: 6,
          justifyContent: 'center',
          fontSize: '0.72rem',
          color: 'var(--muted-text)',
        }}>
          <Shield size={12} color="var(--hospital-blue)" />
          <span>Bounded Session Protected • SwasthSetu Engine</span>
        </div>
      </div>
    </>
  );
};
