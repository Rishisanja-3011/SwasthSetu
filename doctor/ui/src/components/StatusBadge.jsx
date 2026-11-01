import React from 'react';
import { Sparkles, History, Clock, Eye, DoorOpen, CheckCircle, Activity } from 'lucide-react';

export const StatusBadge = ({ type, text }) => {
  const norm = (type || text || '').toUpperCase();

  if (norm === 'NEW') {
    return (
      <span className="badge badge-new">
        <Sparkles size={12} color="var(--hospital-blue)" />
        <span>NEW VISIT</span>
      </span>
    );
  }

  if (norm === 'REVISITING') {
    return (
      <span className="badge badge-revisiting">
        <History size={12} color="var(--deep-indigo)" />
        <span>REVISITING</span>
      </span>
    );
  }

  if (norm === 'WAITING' || norm === 'OPEN') {
    return (
      <span className="badge badge-waiting">
        <Clock size={12} color="#B45309" />
        <span>Waiting</span>
      </span>
    );
  }

  if (norm === 'DOCTOR_REVIEWING' || norm === 'REVIEWING' || norm === 'UNDER_REVIEW') {
    return (
      <span className="badge badge-reviewing">
        <Eye size={12} color="var(--deep-indigo)" />
        <span>Reviewing</span>
      </span>
    );
  }

  if (norm === 'PLEASE_COME_IN' || norm === 'IN_CONSULTATION' || norm === 'CONSULTATION_STARTED') {
    return (
      <span className="badge badge-calling">
        <DoorOpen size={12} color="#0D9488" />
        <span>Called In</span>
      </span>
    );
  }

  if (norm === 'COMPLETED' || norm === 'CLOSED' || norm === 'CONSULTATION_COMPLETED') {
    return (
      <span className="badge badge-completed">
        <CheckCircle size={12} color="var(--muted-text)" />
        <span>Completed</span>
      </span>
    );
  }

  return (
    <span className="badge badge-completed">
      <Activity size={12} />
      <span>{text || type}</span>
    </span>
  );
};

export default StatusBadge;
