import React from 'react';
import { useTranslation } from 'react-i18next';
import { statusLabel } from '../utils/patientLabels';

export function StatusBadge({ status, label, icon: Icon, className = '' }) {
  const { t } = useTranslation();
  const normStatus = (status || '').toLowerCase();

  const getStyleClass = () => {
    switch (normStatus) {
      case 'published':
      case 'active':
      case 'normal':
      case 'completed':
      case 'ok':
        return 'active';
      case 'waiting':
      case 'processing':
      case 'under_review':
      case 'doctor_reviewing':
        return 'waiting';
      case 'low':
        return 'low';
      case 'high':
        return 'high';
      case 'expired':
      case 'closed':
        return 'expired';
      case 'danger':
      case 'needs_review':
        return 'danger';
      default:
        return 'active';
    }
  };

  const displayText = label || statusLabel(t, status);

  return (
    <span className={`status-pill ${getStyleClass()} ${className}`}>
      {Icon && <Icon size={12} />}
      <span>{displayText}</span>
    </span>
  );
}
