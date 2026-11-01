import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Users,
  Eye,
  RefreshCw,
  Clock,
  ChevronRight,
  Stethoscope,
  Search,
  DoorOpen,
  Sparkles,
  ShieldCheck,
  CheckCircle2,
  Calendar,
} from 'lucide-react';
import { useDoctorAuth } from '../context/DoctorAuthContext';
import { StatusBadge } from '../components/StatusBadge';

export const DoctorQueueScreen = () => {
  const { doctor, queue, refreshQueue } = useDoctorAuth();
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const navigate = useNavigate();

  const handleManualRefresh = async () => {
    setRefreshing(true);
    await refreshQueue();
    setTimeout(() => setRefreshing(false), 350);
  };

  const handleSelectPatient = (encounterId) => {
    navigate(`/cockpit/${encounterId}`);
  };

  // Filter queue by search query and status filter
  const filteredQueue = useMemo(() => {
    return (queue || []).filter((item) => {
      const name = item.patient_name || '';
      const pid = item.patient_identifier || '';
      const complaint = item.chief_complaint || '';
      const matchesSearch =
        name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        pid.toLowerCase().includes(searchQuery.toLowerCase()) ||
        complaint.toLowerCase().includes(searchQuery.toLowerCase());

      if (!matchesSearch) return false;
      if (statusFilter === 'ALL') return true;
      if (statusFilter === 'WAITING') {
        return (!item.lifecycle_state || item.lifecycle_state === 'WAITING') && item.status !== 'IN_CONSULTATION';
      }
      if (statusFilter === 'REVIEW') {
        return item.lifecycle_state === 'DOCTOR_REVIEWING';
      }
      if (statusFilter === 'CONSULTATION') {
        return (
          item.lifecycle_state === 'PLEASE_COME_IN' ||
          item.lifecycle_state === 'CONSULTATION_STARTED' ||
          item.status === 'IN_CONSULTATION'
        );
      }
      return true;
    });
  }, [queue, searchQuery, statusFilter]);

  // Compute live queue statistics
  const stats = useMemo(() => {
    const list = queue || [];
    const waitingCount = list.filter(
      (p) => (!p.lifecycle_state || p.lifecycle_state === 'WAITING') && p.status !== 'IN_CONSULTATION'
    ).length;
    const reviewingCount = list.filter((p) => p.lifecycle_state === 'DOCTOR_REVIEWING').length;
    const inConsultCount = list.filter(
      (p) =>
        p.lifecycle_state === 'PLEASE_COME_IN' ||
        p.lifecycle_state === 'CONSULTATION_STARTED' ||
        p.status === 'IN_CONSULTATION'
    ).length;
    return {
      waiting: waitingCount,
      reviewing: reviewingCount,
      inConsult: inConsultCount,
      totalQueue: list.length,
    };
  }, [queue]);

  return (
    <div className="fade-in">
      {/* Top Header Card with Doctor Desk Info */}
      <div
        className="v-card"
        style={{
          marginBottom: 24,
          padding: '22px 28px',
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 16,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <div
            style={{
              width: 52,
              height: 52,
              borderRadius: 14,
              background: 'var(--brand-gradient)',
              color: '#ffffff',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: 'var(--neo-btn-primary)',
              border: '1.5px solid rgba(255, 255, 255, 0.4)',
              flexShrink: 0,
            }}
          >
            <Stethoscope size={26} />
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <h1 style={{ fontSize: '1.5rem', fontWeight: 800, color: 'var(--main-text)', margin: 0 }}>
                Today's Consultation Queue
              </h1>
              <span
                style={{
                  backgroundColor: 'var(--lavender-soft)',
                  color: 'var(--hospital-blue)',
                  fontSize: '0.78rem',
                  fontWeight: 700,
                  padding: '3px 12px',
                  borderRadius: 'var(--radius-full)',
                  border: '1px solid rgba(255, 255, 255, 0.9)',
                  boxShadow: 'var(--neo-inset-sm)',
                }}
              >
                {doctor?.name} ({doctor?.doctor_code || doctor?.qr_code_id || 'DOC'})
              </span>
            </div>
            <p style={{ fontSize: '0.85rem', color: 'var(--muted-text)', marginTop: 3 }}>
              Patients waiting to consult at {doctor?.clinic_name || 'Clinic'}. Real-time authoritative clinic queue.
            </p>
          </div>
        </div>

        {/* Action Controls */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <button
            onClick={handleManualRefresh}
            className="btn-secondary"
            style={{ padding: '9px 16px', fontSize: '0.86rem' }}
            disabled={refreshing}
            title="Refresh active queue"
          >
            <RefreshCw size={15} className={refreshing ? 'spin' : ''} />
            <span>{refreshing ? 'Refreshing...' : 'Refresh Queue'}</span>
          </button>
        </div>
      </div>

      {/* 4 Stat Summary Cards */}
      <div className="doctor-stats-grid">
        {/* Total Waiting */}
        <div className="stat-card">
          <div className="stat-card-icon" style={{ background: '#FEF8EC', color: '#B45309' }}>
            <Clock size={22} />
          </div>
          <div>
            <div className="stat-card-val">{stats.waiting}</div>
            <div className="stat-card-lbl">Waiting Outside</div>
          </div>
        </div>

        {/* Doctor Reviewing */}
        <div className="stat-card">
          <div className="stat-card-icon" style={{ background: '#E2F1F5', color: '#16626C' }}>
            <Eye size={22} />
          </div>
          <div>
            <div className="stat-card-val">{stats.reviewing}</div>
            <div className="stat-card-lbl">Under Review</div>
          </div>
        </div>

        {/* In Consultation */}
        <div className="stat-card">
          <div className="stat-card-icon" style={{ background: '#E6F7F2', color: '#0D9488' }}>
            <DoorOpen size={22} />
          </div>
          <div>
            <div className="stat-card-val">{stats.inConsult}</div>
            <div className="stat-card-lbl">In Consultation</div>
          </div>
        </div>

        {/* Total Patients */}
        <div className="stat-card">
          <div className="stat-card-icon" style={{ background: 'var(--lavender-soft)', color: 'var(--hospital-blue)' }}>
            <Users size={22} />
          </div>
          <div>
            <div className="stat-card-val">{stats.totalQueue}</div>
            <div className="stat-card-lbl">Total in Queue</div>
          </div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
          marginBottom: 16,
        }}
      >
        {/* Status Filter Buttons */}
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 4,
            backgroundColor: 'var(--surface-inset)',
            boxShadow: 'var(--neo-inset-sm)',
            padding: 4,
            borderRadius: 'var(--radius-full)',
            border: '1px solid var(--border-subtle)',
          }}
        >
          <button
            type="button"
            onClick={() => setStatusFilter('ALL')}
            style={{
              padding: '6px 14px',
              borderRadius: 'var(--radius-full)',
              border: statusFilter === 'ALL' ? '1px solid rgba(255, 255, 255, 0.9)' : 'none',
              background: statusFilter === 'ALL' ? 'var(--surface-raised)' : 'transparent',
              color: statusFilter === 'ALL' ? 'var(--hospital-blue)' : 'var(--muted-text)',
              fontWeight: statusFilter === 'ALL' ? 700 : 600,
              fontSize: '0.82rem',
              cursor: 'pointer',
              boxShadow: statusFilter === 'ALL' ? 'var(--neo-raised-sm)' : 'none',
              transition: 'all 0.15s ease',
            }}
          >
            All Patients ({stats.totalQueue})
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter('WAITING')}
            style={{
              padding: '6px 14px',
              borderRadius: 'var(--radius-full)',
              border: statusFilter === 'WAITING' ? '1px solid rgba(255, 255, 255, 0.9)' : 'none',
              background: statusFilter === 'WAITING' ? 'var(--surface-raised)' : 'transparent',
              color: statusFilter === 'WAITING' ? '#B45309' : 'var(--muted-text)',
              fontWeight: statusFilter === 'WAITING' ? 700 : 600,
              fontSize: '0.82rem',
              cursor: 'pointer',
              boxShadow: statusFilter === 'WAITING' ? 'var(--neo-raised-sm)' : 'none',
              transition: 'all 0.15s ease',
            }}
          >
            Waiting ({stats.waiting})
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter('REVIEW')}
            style={{
              padding: '6px 14px',
              borderRadius: 'var(--radius-full)',
              border: statusFilter === 'REVIEW' ? '1px solid rgba(255, 255, 255, 0.9)' : 'none',
              background: statusFilter === 'REVIEW' ? 'var(--surface-raised)' : 'transparent',
              color: statusFilter === 'REVIEW' ? 'var(--deep-indigo)' : 'var(--muted-text)',
              fontWeight: statusFilter === 'REVIEW' ? 700 : 600,
              fontSize: '0.82rem',
              cursor: 'pointer',
              boxShadow: statusFilter === 'REVIEW' ? 'var(--neo-raised-sm)' : 'none',
              transition: 'all 0.15s ease',
            }}
          >
            Reviewing ({stats.reviewing})
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter('CONSULTATION')}
            style={{
              padding: '6px 14px',
              borderRadius: 'var(--radius-full)',
              border: statusFilter === 'CONSULTATION' ? '1px solid rgba(255, 255, 255, 0.9)' : 'none',
              background: statusFilter === 'CONSULTATION' ? 'var(--surface-raised)' : 'transparent',
              color: statusFilter === 'CONSULTATION' ? '#0D9488' : 'var(--muted-text)',
              fontWeight: statusFilter === 'CONSULTATION' ? 700 : 600,
              fontSize: '0.82rem',
              cursor: 'pointer',
              boxShadow: statusFilter === 'CONSULTATION' ? 'var(--neo-raised-sm)' : 'none',
              transition: 'all 0.15s ease',
            }}
          >
            In Consultation ({stats.inConsult})
          </button>
        </div>

        {/* Search Input */}
        <div style={{ position: 'relative', minWidth: 260 }}>
          <Search
            size={16}
            style={{
              position: 'absolute',
              left: 12,
              top: '50%',
              transform: 'translateY(-50%)',
              color: 'var(--muted-text)',
            }}
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by name, ID, or complaint..."
            style={{
              width: '100%',
              padding: '8px 14px 8px 36px',
              fontSize: '0.85rem',
            }}
          />
        </div>
      </div>

      {/* Queue Table Card */}
      <div className="v-card" style={{ padding: 0, overflow: 'hidden' }}>
        <div
          style={{
            padding: '16px 24px',
            borderBottom: '1px solid var(--border-subtle)',
            backgroundColor: 'var(--bg-light-blue)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Users size={18} color="var(--hospital-blue)" />
            <h3 style={{ fontSize: '1.02rem', fontWeight: 700, color: 'var(--main-text)', margin: 0 }}>
              Consultation Worklist ({filteredQueue.length})
            </h3>
          </div>
          <span style={{ fontSize: '0.78rem', color: 'var(--muted-text)' }}>
            Order reflects patient arrival time at clinic
          </span>
        </div>

        {filteredQueue.length > 0 ? (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
              <thead>
                <tr
                  style={{
                    borderBottom: '1px solid var(--border-subtle)',
                    color: 'var(--muted-text)',
                    fontSize: '0.75rem',
                    textTransform: 'uppercase',
                    letterSpacing: '0.04em',
                    backgroundColor: 'rgba(235, 245, 248, 0.5)',
                  }}
                >
                  <th style={{ padding: '12px 20px' }}>Token #</th>
                  <th style={{ padding: '12px 20px' }}>Patient</th>
                  <th style={{ padding: '12px 20px' }}>Visit Type</th>
                  <th style={{ padding: '12px 20px' }}>Intake Summary</th>
                  <th style={{ padding: '12px 20px' }}>Status</th>
                  <th style={{ padding: '12px 20px', textAlign: 'right' }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {filteredQueue.map((item, idx) => {
                  const isFirst = idx === 0 && (!item.lifecycle_state || item.lifecycle_state === 'WAITING');
                  const isCalling =
                    item.lifecycle_state === 'PLEASE_COME_IN' ||
                    item.lifecycle_state === 'CONSULTATION_STARTED' ||
                    item.status === 'IN_CONSULTATION';
                  const isReviewing = item.lifecycle_state === 'DOCTOR_REVIEWING';

                  return (
                    <tr
                      key={item.encounter_id}
                      style={{
                        borderBottom: '1px solid var(--border-subtle)',
                        backgroundColor: isCalling
                          ? 'rgba(230, 247, 242, 0.7)'
                          : isReviewing
                          ? 'rgba(226, 241, 245, 0.65)'
                          : 'transparent',
                        transition: 'background-color 0.15s ease',
                      }}
                    >
                      {/* Token # */}
                      <td style={{ padding: '16px 20px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <span
                            style={{
                              fontWeight: 800,
                              fontSize: '1.1rem',
                              fontFamily: 'var(--font-mono)',
                              color: 'var(--main-text)',
                            }}
                          >
                            {item.token_number || `#${idx + 1}`}
                          </span>
                          {isFirst && (
                            <span
                              style={{
                                fontSize: '0.65rem',
                                fontWeight: 800,
                                backgroundColor: 'var(--hospital-blue)',
                                color: '#ffffff',
                                padding: '1px 6px',
                                borderRadius: 4,
                                letterSpacing: '0.03em',
                              }}
                            >
                              NEXT
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Patient Details */}
                      <td style={{ padding: '16px 20px' }}>
                        <div style={{ fontWeight: 700, fontSize: '0.94rem', color: 'var(--main-text)' }}>
                          {item.patient_name}
                        </div>
                        <div
                          style={{
                            fontSize: '0.78rem',
                            color: 'var(--muted-text)',
                            fontFamily: 'var(--font-mono)',
                            marginTop: 1,
                          }}
                        >
                          {item.patient_identifier} {item.age ? `• ${item.age}y` : ''} {item.gender ? `• ${item.gender}` : ''}
                        </div>
                      </td>

                      {/* Visit Type */}
                      <td style={{ padding: '16px 20px' }}>
                        <StatusBadge type={item.visit_type} />
                      </td>

                      {/* Intake Summary */}
                      <td style={{ padding: '16px 20px', maxWidth: 440 }}>
                        <div style={{ fontSize: '0.88rem', fontWeight: 650, color: 'var(--main-text)' }}>
                          {item.chief_complaint || 'General Consultation'}
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 4, flexWrap: 'wrap' }}>
                          {item.duration && (
                            <span style={{ fontSize: '0.75rem', color: 'var(--muted-text)' }}>
                              Duration: <strong>{item.duration}</strong>
                            </span>
                          )}
                          {item.symptoms && item.symptoms.length > 0 && (
                            <span
                              style={{
                                fontSize: '0.72rem',
                                color: 'var(--deep-indigo)',
                                backgroundColor: 'var(--lavender-soft)',
                                padding: '2px 8px',
                                borderRadius: 6,
                                border: '1px solid var(--border-medium)',
                                fontWeight: 600,
                              }}
                            >
                              {item.symptoms.slice(0, 3).join(', ')}
                              {item.symptoms.length > 3 ? ` +${item.symptoms.length - 3}` : ''}
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Status */}
                      <td style={{ padding: '16px 20px' }}>
                        <StatusBadge type={item.lifecycle_state || item.status} />
                      </td>

                      {/* Action Button: Review Symptoms */}
                      <td style={{ padding: '16px 20px', textAlign: 'right' }}>
                        <button
                          onClick={() => handleSelectPatient(item.encounter_id)}
                          className={isCalling ? 'btn-teal' : 'btn-primary'}
                          style={{
                            padding: '8px 18px',
                            fontSize: '0.85rem',
                          }}
                        >
                          <Eye size={15} />
                          <span>{isCalling ? 'Active Consultation' : 'Review Symptoms'}</span>
                          <ChevronRight size={14} />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div style={{ padding: '54px 24px', textAlign: 'center' }}>
            <div
              style={{
                width: 60,
                height: 60,
                borderRadius: '50%',
                backgroundColor: 'var(--surface-inset)',
                color: 'var(--hospital-blue)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                margin: '0 auto 16px auto',
                boxShadow: 'var(--neo-raised-sm)',
                border: '1px solid var(--border-subtle)',
              }}
            >
              <Users size={28} />
            </div>
            <h4 style={{ fontSize: '1.15rem', fontWeight: 800, color: 'var(--main-text)', marginBottom: 6 }}>
              {searchQuery ? 'No Patients Match Your Search' : 'No Patients Currently in Queue'}
            </h4>
            <p style={{ fontSize: '0.86rem', color: 'var(--muted-text)', maxWidth: 460, margin: '0 auto 18px auto' }}>
              {searchQuery
                ? 'Try adjusting your search criteria or switching the status filter.'
                : `Your consultation queue is clear. When patients scan your QR standee (${doctor?.doctor_code || 'DOC-409'}) and check in, they will appear here automatically.`}
            </p>
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="btn-secondary"
                style={{ padding: '6px 14px', fontSize: '0.82rem' }}
              >
                Clear Search Query
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
