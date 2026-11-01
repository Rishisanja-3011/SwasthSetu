import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { useDoctorAuth } from '../context/DoctorAuthContext';
import { PrintableQRStandee } from '../components/PrintableQRStandee';

export const DoctorQRScreen = () => {
  const { doctor } = useDoctorAuth();
  const navigate = useNavigate();

  return (
    <div className="fade-in" style={{ padding: '8px 0 40px 0' }}>
      <div style={{ marginBottom: 20 }}>
        <button
          onClick={() => navigate('/')}
          className="btn-secondary"
          style={{
            padding: '7px 16px',
            fontSize: '0.84rem',
            borderRadius: 'var(--radius-full)',
          }}
        >
          <ArrowLeft size={15} />
          <span>Back to Today's Consultation Queue</span>
        </button>
      </div>
      <PrintableQRStandee doctor={doctor} />
    </div>
  );
};

export default DoctorQRScreen;
