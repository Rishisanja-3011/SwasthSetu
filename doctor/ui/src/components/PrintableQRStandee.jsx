import React from 'react';
import { Printer, Download, Sparkles, MapPin, CheckCircle, ShieldCheck } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';

export const PrintableQRStandee = ({ doctor }) => {
  const doctorName = doctor?.name || 'Dr. Ramesh Mehta';
  const doctorCode = doctor?.doctor_code || doctor?.qr_code_id || 'DOC-409';
  const clinicName = doctor?.clinic_name || 'Mehta Community Health Clinic';
  const specialty = doctor?.specialty || 'General Physician & Family Medicine';
  const patientOrigin = import.meta.env.VITE_PATIENT_APP_URL || 'http://localhost:5176';
  const scanUrl = `${patientOrigin.replace(/\/$/, '')}/scan/doctor/${encodeURIComponent(doctorCode)}`;

  const handlePrint = () => {
    window.print();
  };

  return (
    <div style={{ maxWidth: 660, margin: '0 auto' }}>
      {/* Action Header (Hidden during print) */}
      <div
        className="no-print"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: 20,
          flexWrap: 'wrap',
          gap: 12,
        }}
      >
        <div>
          <h2 style={{ fontSize: '1.4rem', fontWeight: 800, color: 'var(--main-text)', margin: 0 }}>
            Clinic Reception / Desk Standee
          </h2>
          <p style={{ fontSize: '0.84rem', color: 'var(--muted-text)', marginTop: 2 }}>
            Place this standee at your consultation desk or clinic reception. Patients scan this to join your queue.
          </p>
        </div>
        <button
          onClick={handlePrint}
          className="btn-primary"
          style={{ whiteSpace: 'nowrap' }}
        >
          <Printer size={16} />
          <span>Print Standee</span>
        </button>
      </div>

      {/* The Printable Standee Card */}
      <div
        id="printable-standee"
        className="v-card"
        style={{
          backgroundColor: '#ffffff',
          borderRadius: 24,
          padding: '40px 36px',
          textAlign: 'center',
          border: '2px solid var(--border-medium)',
          boxShadow: 'var(--neo-raised-lg)',
          position: 'relative',
          overflow: 'hidden',
        }}
      >
        {/* Top Decorative Gradient Bar */}
        <div
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            height: 8,
            background: 'linear-gradient(90deg, #32B3C2 0%, #2292A0 50%, #16626C 100%)',
          }}
        />

        {/* Clinic & Product Header */}
        <div style={{ marginBottom: 22 }}>
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              backgroundColor: 'var(--lavender-soft)',
              color: 'var(--hospital-blue)',
              padding: '4px 14px',
              borderRadius: 'var(--radius-full)',
              fontSize: '0.78rem',
              fontWeight: 800,
              letterSpacing: '0.04em',
              textTransform: 'uppercase',
              marginBottom: 10,
              border: '1px solid rgba(255, 255, 255, 0.9)',
            }}
          >
            <Sparkles size={13} />
            <span>SwasthSetu Connected Clinic</span>
          </div>

          <h1 style={{ fontSize: '1.85rem', fontWeight: 800, color: 'var(--main-text)', margin: '4px 0' }}>
            {doctorName}
          </h1>
          <p style={{ fontSize: '0.96rem', color: 'var(--hospital-blue)', fontWeight: 600 }}>
            {specialty}
          </p>
          <p style={{ fontSize: '0.84rem', color: 'var(--muted-text)', marginTop: 2 }}>
            {clinicName} • Consultation Desk
          </p>
        </div>

        {/* QR Code Frame */}
        <div
          style={{
            maxWidth: 240,
            margin: '0 auto 20px auto',
            padding: 16,
            backgroundColor: '#ffffff',
            borderRadius: 20,
            border: '2px solid var(--border-medium)',
            boxShadow: '0 8px 24px rgba(150, 185, 198, 0.28)',
          }}
        >
          <QRCodeSVG value={scanUrl} size={208} bgColor="#ffffff" fgColor="#1A2D35" level="H" includeMargin />
        </div>
        <div
          style={{
            marginBottom: 18,
            fontSize: '0.74rem',
            color: 'var(--muted-text)',
            fontFamily: 'var(--font-mono)',
            wordBreak: 'break-all',
          }}
        >
          {scanUrl}
        </div>

        {/* Scan Callout */}
        <div
          style={{
            backgroundColor: 'var(--surface-inset)',
            borderRadius: 'var(--radius-md)',
            padding: '14px 18px',
            border: '1px solid var(--border-inset)',
            boxShadow: 'var(--neo-inset-sm)',
            marginBottom: 18,
          }}
        >
          <div style={{ fontSize: '0.86rem', color: 'var(--deep-indigo)', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
            Scan with smartphone camera to consult {doctorName}
          </div>
          <div style={{ fontSize: '0.8rem', color: 'var(--muted-text)', marginTop: 3 }}>
            Opens your queue check-in and voice/text symptom intake in your preferred language
          </div>
        </div>

        {/* Doctor Fallback Code */}
        <div
          style={{
            display: 'inline-block',
            backgroundColor: 'var(--surface-raised)',
            border: '1px solid var(--border-subtle)',
            boxShadow: 'var(--neo-raised-sm)',
            borderRadius: 'var(--radius-md)',
            padding: '10px 28px',
            marginBottom: 20,
          }}
        >
          <div style={{ fontSize: '0.74rem', color: 'var(--muted-text)', textTransform: 'uppercase', fontWeight: 700, letterSpacing: '0.04em' }}>
            Doctor Desk Code
          </div>
          <div
            style={{
              fontSize: '1.9rem',
              fontWeight: 900,
              fontFamily: 'var(--font-mono)',
              color: 'var(--hospital-blue)',
              letterSpacing: '0.08em',
              marginTop: 2,
            }}
          >
            {doctorCode}
          </div>
        </div>

        {/* Instructions Footer */}
        <div
          style={{
            borderTop: '1px solid var(--border-subtle)',
            paddingTop: 16,
            fontSize: '0.78rem',
            color: 'var(--muted-text)',
            lineHeight: 1.5,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, fontWeight: 700, color: 'var(--main-text)', marginBottom: 3 }}>
            <ShieldCheck size={15} color="#0D9488" />
            <span>Doctor-Specific Queue • Bounded Access Protected</span>
          </div>
          Patients enter {doctorName}'s queue directly. Consultation access expires automatically upon encounter completion.
        </div>
      </div>

      <style>{`
        @media print {
          body * {
            visibility: hidden;
          }
          #printable-standee, #printable-standee * {
            visibility: visible;
          }
          #printable-standee {
            position: absolute;
            left: 50%;
            top: 50%;
            transform: translate(-50%, -50%);
            width: 90%;
            max-width: 500px;
            box-shadow: none;
            border: 2px solid #1A2D35;
          }
          .no-print {
            display: none !important;
          }
        }
      `}</style>
    </div>
  );
};

export default PrintableQRStandee;
