import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  DoorOpen,
  CheckCircle2,
  AlertTriangle,
  FlaskConical,
  Save,
  Shield,
  ShieldCheck,
  ShieldAlert,
  Clock,
  User,
  Stethoscope,
  Lock,
  Activity,
  History,
  FileText,
} from 'lucide-react';
import { doctorApi } from '../services/doctorApi';
import { StatusBadge } from '../components/StatusBadge';
import { DualSymptomIntakeCard } from '../components/DualSymptomIntakeCard';
import { RevisitingHistorySection } from '../components/RevisitingHistorySection';
import { DiagnosticOrderModal } from '../components/DiagnosticOrderModal';
import { MultilingualConsultationBridge } from '../components/MultilingualConsultationBridge';
import { ConsultationSummaryReviewModal } from '../components/ConsultationSummaryReviewModal';
import { useDoctorAuth } from '../context/DoctorAuthContext';

export const ClinicalCockpitScreen = () => {
  const { encounterId } = useParams();
  const { doctor, refreshQueue } = useDoctorAuth();
  const navigate = useNavigate();

  const [cockpitData, setCockpitData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [accessExpired, setAccessExpired] = useState(false);
  const [errorMessage, setErrorMessage] = useState(null);

  // Tab state: 'present' for today's consultation, 'past' for historical records
  const [activeTab, setActiveTab] = useState('present');

  // Consultation state
  const [notesText, setNotesText] = useState('');
  const [savingNotes, setSavingNotes] = useState(false);
  const [notesSavedSuccess, setNotesSavedSuccess] = useState(false);
  const [isOrderModalOpen, setIsOrderModalOpen] = useState(false);
  const [startingConsultation, setStartingConsultation] = useState(false);
  const [endingConsultation, setEndingConsultation] = useState(false);
  const [consultationEnded, setConsultationEnded] = useState(false);
  const [summaryDraft, setSummaryDraft] = useState(null);
  const [summaryModalOpen, setSummaryModalOpen] = useState(false);
  const [confirmingSummary, setConfirmingSummary] = useState(false);

  // Fetch Cockpit Data on Mount
  useEffect(() => {
    let isMounted = true;

    const loadData = async () => {
      setLoading(true);
      setAccessExpired(false);
      setErrorMessage(null);

      try {
        // Automatically mark as DOCTOR_REVIEWING if still in WAITING state
        try {
          await doctorApi.reviewSymptoms(encounterId);
        } catch (e) {
          // If already in review or calling, continue
        }

        const data = await doctorApi.getCockpitData(encounterId);
        if (isMounted) {
          setCockpitData(data);
          setNotesText(data.current_note || '');
        }
      } catch (err) {
        if (!isMounted) return;
        if (err.code === 'BOUNDED_ACCESS_EXPIRED' || err.status === 403) {
          setAccessExpired(true);
        } else {
          setErrorMessage(err.message || 'Failed to load clinical cockpit');
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    loadData();
    return () => { isMounted = false; };
  }, [encounterId]);

  // Handle: Start Consultation (Doctor calls patient in)
  const handleStartConsultation = async () => {
    setStartingConsultation(true);
    try {
      const updated = await doctorApi.startConsultation(encounterId);
      setCockpitData(prev => ({
        ...prev,
        encounter: {
          ...prev.encounter,
          status: 'IN_CONSULTATION',
          queue_status: updated.queue_status,
          lifecycle_state: updated.lifecycle_state,
          started_at: updated.started_at,
        },
      }));
      await refreshQueue();
    } catch (err) {
      alert(err.message || 'Error starting consultation');
    } finally {
      setStartingConsultation(false);
    }
  };

  // Handle: Save Notes
  const handleSaveNotes = async () => {
    setSavingNotes(true);
    setNotesSavedSuccess(false);
    try {
      await doctorApi.saveConsultationNotes(encounterId, notesText);
      setNotesSavedSuccess(true);
      setTimeout(() => setNotesSavedSuccess(false), 2500);
    } catch (err) {
      alert(err.message || 'Error saving notes');
    } finally {
      setSavingNotes(false);
    }
  };

  const handleTurnCreated = (turn) => {
    setCockpitData((prev) => ({
      ...prev,
      conversation_turns: [...(prev?.conversation_turns || []), turn],
    }));
  };

  // Prepare the unified summary first. The doctor must review and confirm it
  // before the encounter can be closed by the backend.
  const handleEndConsultation = async () => {
    const confirmEnd = window.confirm(
      'Are you sure you want to end this consultation?\n\n• Encounter will be CLOSED\n• Patient will see "Consultation completed"\n• Doctor query access will terminate (403 locked)\n• Patient will be removed from active queue\n• Raw voice audio will be permanently destroyed'
    );
    if (!confirmEnd) return;

    setEndingConsultation(true);
    try {
      if (notesText.trim()) {
        await doctorApi.saveConsultationNotes(encounterId, notesText);
      }
      const summary = await doctorApi.prepareConsultationSummary(encounterId);
      setSummaryDraft(summary);
      setSummaryModalOpen(true);
    } catch (err) {
      alert(err.message || 'Could not prepare the consultation summary');
    } finally {
      setEndingConsultation(false);
    }
  };

  const handleConfirmSummaryAndEnd = async () => {
    if (!summaryDraft?.summary_text?.trim()) return;
    setConfirmingSummary(true);
    try {
      await doctorApi.confirmConsultationSummary(encounterId, summaryDraft.summary_text);
      await doctorApi.endConsultation(encounterId);
      setSummaryModalOpen(false);
      setConsultationEnded(true);
      await refreshQueue();
    } catch (err) {
      alert(err.message || 'Could not confirm the consultation summary');
    } finally {
      setConfirmingSummary(false);
    }
  };

  // 1. BOUNDED ACCESS EXPIRED LOCK SCREEN (Server-enforced 403)
  if (accessExpired) {
    return (
      <div className="fade-in" style={{ maxWidth: 650, margin: '60px auto', textAlign: 'center' }}>
        <div
          className="v-card"
          style={{
            padding: '40px 36px',
            border: '1px solid var(--border-subtle)',
            boxShadow: 'var(--neo-raised-lg)',
            borderRadius: 'var(--radius-xl)',
          }}
        >
          <div
            style={{
              width: 68,
              height: 68,
              borderRadius: '50%',
              backgroundColor: 'var(--status-danger-bg)',
              color: 'var(--status-danger-text)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              margin: '0 auto 18px auto',
              boxShadow: '0 4px 14px rgba(220, 38, 38, 0.2)',
            }}
          >
            <Lock size={32} />
          </div>

          <span
            style={{
              backgroundColor: '#FEE2E2',
              color: '#B91C1C',
              fontSize: '0.74rem',
              fontWeight: 800,
              textTransform: 'uppercase',
              letterSpacing: '0.04em',
              padding: '4px 14px',
              borderRadius: 'var(--radius-full)',
              display: 'inline-block',
              marginBottom: 12,
            }}
          >
            BOUNDED ACCESS EXPIRED (403 FORBIDDEN)
          </span>

          <h2 style={{ fontSize: '1.45rem', fontWeight: 800, color: 'var(--main-text)', marginBottom: 8 }}>
            Consultation Encounter is Sealed
          </h2>

          <p style={{ fontSize: '0.9rem', color: 'var(--muted-text)', lineHeight: 1.6, maxWidth: 480, margin: '0 auto 20px auto' }}>
            Under the SwasthSetu Bounded Access model, active physician query access terminates automatically once the consultation ends.
          </p>

          <div
            style={{
              padding: 16,
              backgroundColor: 'var(--surface-inset)',
              borderRadius: 'var(--radius-md)',
              border: '1px solid var(--border-inset)',
              boxShadow: 'var(--neo-inset-sm)',
              fontSize: '0.82rem',
              color: 'var(--main-text)',
              textAlign: 'left',
              marginBottom: 24,
              lineHeight: 1.7,
            }}
          >
            <div style={{ fontWeight: 800, color: 'var(--main-text)', marginBottom: 6 }}>
              Data Retention Status:
            </div>
            <div>• Doctor chart query access: <strong style={{ color: '#B91C1C' }}>TERMINATED</strong></div>
            <div>• Raw voice audio: <strong style={{ color: '#0D9488' }}>PERMANENTLY DESTROYED</strong></div>
            <div>• Retained records: <strong>Transcript, structured intake & consultation notes safely archived</strong></div>
          </div>

          <button
            onClick={() => navigate('/')}
            className="btn-secondary"
            style={{ width: '100%', padding: '12px 0' }}
          >
            <ArrowLeft size={16} />
            <span>Return to Active Waiting Queue</span>
          </button>
        </div>
      </div>
    );
  }

  // 2. LOADING STATE
  if (loading) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: 400, gap: 14 }}>
        <div className="spinner" />
        <span style={{ fontSize: '0.9rem', color: 'var(--muted-text)', fontWeight: 600 }}>
          Loading clinical workspace...
        </span>
      </div>
    );
  }

  // 3. ERROR STATE
  if (errorMessage) {
    return (
      <div className="fade-in" style={{ maxWidth: 500, margin: '40px auto', textAlign: 'center' }}>
        <div className="v-card" style={{ padding: 32 }}>
          <AlertTriangle size={36} color="#DC2626" style={{ margin: '0 auto 12px auto' }} />
          <h3 style={{ fontSize: '1.2rem', fontWeight: 800, color: 'var(--main-text)', marginBottom: 8 }}>
            Encounter Error
          </h3>
          <p style={{ fontSize: '0.86rem', color: 'var(--muted-text)', marginBottom: 18 }}>
            {errorMessage}
          </p>
          <button onClick={() => navigate('/')} className="btn-secondary" style={{ width: '100%' }}>
            <span>Back to Queue</span>
          </button>
        </div>
      </div>
    );
  }

  // 4. CONSULTATION COMPLETED STATE
  if (consultationEnded) {
    return (
      <div className="fade-in" style={{ maxWidth: 560, margin: '60px auto', textAlign: 'center' }}>
        <div
          className="v-card"
          style={{
            padding: '40px 36px',
            border: '1px solid var(--border-subtle)',
            boxShadow: 'var(--neo-raised-lg)',
            borderRadius: 'var(--radius-xl)',
          }}
        >
          <div
            style={{
              width: 64,
              height: 64,
              borderRadius: '50%',
              backgroundColor: '#E6F7F2',
              color: '#0D9488',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              margin: '0 auto 16px auto',
              boxShadow: '0 4px 14px rgba(13, 148, 136, 0.25)',
            }}
          >
            <CheckCircle2 size={36} />
          </div>
          <h2 style={{ fontSize: '1.45rem', fontWeight: 800, color: 'var(--main-text)', marginBottom: 6 }}>
            Consultation Completed Successfully
          </h2>
          <p style={{ fontSize: '0.9rem', color: 'var(--muted-text)', marginBottom: 24, lineHeight: 1.6 }}>
            Encounter is now closed. Doctor query access has expired and the patient has been removed from your active queue.
          </p>
          <button
            onClick={() => navigate('/')}
            className="btn-primary"
            style={{ width: '100%', padding: '12px 0' }}
          >
            <span>Proceed to Next Patient in Queue</span>
          </button>
        </div>
      </div>
    );
  }

  const encounter = cockpitData?.encounter;
  const patient = cockpitData?.patient;
  const intake = cockpitData?.intake;
  const priorNotes = cockpitData?.prior_notes || [];
  const priorIntakes = cockpitData?.prior_intakes || [];
  const priorSummaries = priorIntakes.filter((item) => item.summary).map((item) => item.summary);
  const publishedReports = cockpitData?.published_reports || [];
  const currentOrders = cockpitData?.current_orders || [];

  const isConsultationActive = Boolean(
    encounter?.started_at
      && (encounter.queue_status === 'CALLED'
        || encounter.queue_status === 'IN_CONSULTATION'
        || encounter.lifecycle_state === 'PLEASE_COME_IN'),
  );
  const isNewVisit = encounter?.visit_type === 'NEW';
  const isRevisiting = encounter?.visit_type === 'REVISITING';
  const totalPastRecords = priorNotes.length + priorSummaries.length + publishedReports.length + priorIntakes.length;

  const hasNewIntake = Boolean(
    intake &&
    intake.input_mode !== 'SKIPPED' &&
    intake.input_mode !== 'skipped' &&
    intake.extraction_status !== 'SKIPPED' &&
    intake.extraction_status !== 'skipped' &&
    (
      (intake.chief_complaint && intake.chief_complaint.trim() && !intake.chief_complaint.includes('Not available')) ||
      (Array.isArray(intake.symptoms) && intake.symptoms.length > 0) ||
      (intake.raw_transcript && intake.raw_transcript.trim() && !intake.raw_transcript.includes('Not available')) ||
      (intake.transcript && intake.transcript.trim() && !intake.transcript.includes('Not available'))
    )
  );

  return (
    <div className="fade-in">
      {/* Back to Queue Navigation Bar */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: 16,
          flexWrap: 'wrap',
          gap: 12,
        }}
      >
        <button
          onClick={() => navigate('/')}
          className="btn-secondary"
          style={{
            padding: '7px 14px',
            fontSize: '0.84rem',
            borderRadius: 'var(--radius-full)',
          }}
        >
          <ArrowLeft size={15} />
          <span>Back to Today's Queue</span>
        </button>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span
            style={{
              fontSize: '0.78rem',
              color: 'var(--muted-text)',
              fontWeight: 700,
              fontFamily: 'var(--font-mono)',
              backgroundColor: 'var(--surface-inset)',
              padding: '4px 10px',
              borderRadius: 8,
              border: '1px solid var(--border-subtle)',
            }}
          >
            ENC: {encounter?.id ? encounter.id.slice(-6).toUpperCase() : 'ENC-LIVE'}
          </span>
          <StatusBadge type={encounter?.lifecycle_state || encounter?.status} />
        </div>
      </div>

      {/* Patient Header Banner Card */}
      <div
        className="v-card"
        style={{
          borderLeft: '5px solid var(--hospital-blue)',
          marginBottom: 18,
          padding: '18px 24px',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 16,
          }}
        >
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
              <h1 style={{ fontSize: '1.45rem', fontWeight: 800, color: 'var(--main-text)', margin: 0 }}>
                {patient?.name}
              </h1>
              <StatusBadge type={encounter?.visit_type} />
              {isNewVisit ? (
                <span
                  style={{
                    fontSize: '0.72rem',
                    color: 'var(--hospital-blue)',
                    backgroundColor: 'var(--lavender-soft)',
                    padding: '3px 9px',
                    borderRadius: 'var(--radius-full)',
                    fontWeight: 700,
                  }}
                >
                  First Visit with You
                </span>
              ) : (
                <span
                  style={{
                    fontSize: '0.72rem',
                    color: '#0D9488',
                    backgroundColor: '#E6F7F2',
                    padding: '3px 9px',
                    borderRadius: 'var(--radius-full)',
                    fontWeight: 700,
                  }}
                >
                  Returning Patient
                </span>
              )}
            </div>
            <div
              style={{
                fontSize: '0.84rem',
                color: 'var(--muted-text)',
                marginTop: 4,
                fontFamily: 'var(--font-mono)',
              }}
            >
              ID: <strong style={{ color: 'var(--main-text)' }}>{patient?.patient_identifier || '—'}</strong> • Age: <strong style={{ color: 'var(--main-text)' }}>{patient?.age ? `${patient.age}y` : '—'}</strong> • Gender: <strong style={{ color: 'var(--main-text)' }}>{patient?.gender || '—'}</strong> • Phone: <strong style={{ color: 'var(--main-text)' }}>{patient?.phone || '—'}</strong>
            </div>
          </div>

          {/* Action CTAs: Start Consultation or Active indicator */}
          <div>
            {!isConsultationActive ? (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 5 }}>
                <button
                  onClick={handleStartConsultation}
                  className="btn-primary"
                  style={{
                    padding: '10px 24px',
                    fontSize: '0.94rem',
                    fontWeight: 700,
                  }}
                  disabled={startingConsultation}
                >
                  <DoorOpen size={17} />
                  <span>{startingConsultation ? 'Calling Patient In...' : 'Start Consultation (Call Patient)'}</span>
                </button>
                <span style={{ fontSize: '0.72rem', color: 'var(--muted-text)' }}>
                  Calls patient: audio & visual alert on patient screen ("Please come in")
                </span>
              </div>
            ) : (
              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 8,
                  backgroundColor: '#E6F7F2',
                  color: '#0D9488',
                  border: '1px solid rgba(255, 255, 255, 0.9)',
                  padding: '8px 16px',
                  borderRadius: 'var(--radius-md)',
                  fontSize: '0.86rem',
                  fontWeight: 700,
                  boxShadow: 'var(--neo-inset-sm)',
                }}
              >
                <DoorOpen size={17} color="#0D9488" />
                <span>Patient Called In • Consultation Active</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* COMPACT SEGMENTED TAB NAVIGATION (Present vs Past) */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          borderBottom: '2px solid var(--border-subtle)',
          marginBottom: 20,
        }}
      >
        <button
          type="button"
          onClick={() => setActiveTab('present')}
          style={{
            padding: '10px 18px',
            fontSize: '0.92rem',
            fontWeight: 750,
            background: 'none',
            border: 'none',
            borderBottom: activeTab === 'present' ? '3px solid var(--hospital-blue)' : '3px solid transparent',
            color: activeTab === 'present' ? 'var(--hospital-blue)' : 'var(--muted-text)',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            transition: 'all 0.15s ease',
            marginBottom: -2,
          }}
        >
          <Stethoscope size={16} />
          <span>Today's Consultation (Present)</span>
          {isConsultationActive && (
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
                fontSize: '0.68rem',
                backgroundColor: '#E6F7F2',
                color: '#0D9488',
                padding: '2px 7px',
                borderRadius: 'var(--radius-full)',
                fontWeight: 800,
              }}
            >
              <span
                style={{
                  width: 6,
                  height: 6,
                  borderRadius: '50%',
                  backgroundColor: '#0D9488',
                }}
              />
              LIVE
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('past')}
          style={{
            padding: '10px 18px',
            fontSize: '0.92rem',
            fontWeight: 750,
            background: 'none',
            border: 'none',
            borderBottom: activeTab === 'past' ? '3px solid var(--hospital-blue)' : '3px solid transparent',
            color: activeTab === 'past' ? 'var(--hospital-blue)' : 'var(--muted-text)',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            transition: 'all 0.15s ease',
            marginBottom: -2,
          }}
        >
          <History size={16} />
          <span>Past Medical Records (Past)</span>
          {isRevisiting ? (
            <span
              style={{
                fontSize: '0.7rem',
                fontWeight: 800,
                backgroundColor: totalPastRecords > 0 ? 'var(--lavender-soft)' : 'var(--surface-inset)',
                color: totalPastRecords > 0 ? 'var(--hospital-blue)' : 'var(--muted-text)',
                padding: '2px 8px',
                borderRadius: 'var(--radius-full)',
              }}
            >
              {totalPastRecords} record{totalPastRecords === 1 ? '' : 's'} with you
            </span>
          ) : (
            <span
              style={{
                fontSize: '0.68rem',
                fontWeight: 700,
                backgroundColor: 'var(--surface-inset)',
                color: 'var(--muted-text)',
                padding: '2px 7px',
                borderRadius: 'var(--radius-full)',
                border: '1px solid var(--border-subtle)',
              }}
            >
              New Patient
            </span>
          )}
        </button>
      </div>

      {/* TAB CONTENT 1: TODAY'S CONSULTATION (PRESENT) */}
      {activeTab === 'present' && (
        <div className="fade-in">
          {/* Intake Card: Shown for NEW patients, or for REVISITING patients ONLY IF new intake was provided */}
          {(!isRevisiting || hasNewIntake) ? (
            <DualSymptomIntakeCard intake={intake} />
          ) : (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
                padding: '12px 18px',
                marginBottom: 20,
                backgroundColor: 'var(--surface-inset)',
                border: '1px solid var(--border-inset)',
                borderRadius: 'var(--radius-md)',
                fontSize: '0.84rem',
                color: 'var(--muted-text)',
                flexWrap: 'wrap',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <ShieldCheck size={16} color="var(--hospital-blue)" />
                <span>
                  <strong>Follow-up Consultation:</strong> Patient skipped pre-intake for this revisiting visit. Proceeding directly to consultation.
                </span>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab('past')}
                className="btn-secondary"
                style={{ padding: '4px 12px', fontSize: '0.78rem' }}
              >
                <History size={13} />
                <span>View Past Records ({totalPastRecords})</span>
              </button>
            </div>
          )}

          {/* Real-Time Multilingual Voice Interpretation Bridge */}
          <MultilingualConsultationBridge
            encounterId={encounterId}
            isActive={isConsultationActive}
            intake={intake}
            initialTurns={cockpitData?.conversation_turns || []}
            onTurnCreated={handleTurnCreated}
          />

          {/* Clinical Consultation Workspace (Notes & CBC Orders) */}
          <div className="v-card" style={{ marginBottom: 20 }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: 14,
                paddingBottom: 10,
                borderBottom: '1px solid var(--border-subtle)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <div
                  style={{
                    width: 30,
                    height: 30,
                    borderRadius: 8,
                    backgroundColor: 'var(--lavender-soft)',
                    color: 'var(--hospital-blue)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Stethoscope size={16} />
                </div>
                <h3 style={{ fontSize: '1.02rem', fontWeight: 800, color: 'var(--main-text)', margin: 0 }}>
                  Today's Consultation Notes & Clinical Assessment
                </h3>
              </div>
              <span
                style={{
                  fontSize: '0.7rem',
                  fontWeight: 800,
                  color: 'var(--deep-indigo)',
                  backgroundColor: 'var(--lavender-soft)',
                  padding: '2px 8px',
                  borderRadius: 'var(--radius-full)',
                  fontFamily: 'var(--font-mono)',
                }}
              >
                DOCTOR_ENTERED
              </span>
            </div>

            {!isConsultationActive && (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  padding: '9px 12px',
                  marginBottom: 14,
                  borderRadius: 'var(--radius-md)',
                  backgroundColor: 'var(--surface-inset)',
                  border: '1px solid var(--border-inset)',
                  color: 'var(--muted-text)',
                  fontSize: '0.8rem',
                }}
              >
                <Lock size={14} />
                <span>Start the consultation before entering notes or creating a diagnostic order.</span>
              </div>
            )}

            <div style={{ marginBottom: 14 }}>
              <label
                style={{
                  display: 'block',
                  fontSize: '0.8rem',
                  fontWeight: 700,
                  color: 'var(--main-text)',
                  marginBottom: 6,
                }}
              >
                Physician Clinical Notes (Stored encrypted with encounter)
              </label>
              <textarea
                value={notesText}
                onChange={(e) => setNotesText(e.target.value)}
                disabled={!isConsultationActive}
                rows={4}
                placeholder="Record clinical impressions, observations, advice, prescriptions, or follow-up plans here..."
                style={{
                  width: '100%',
                  padding: '12px 14px',
                  fontSize: '0.92rem',
                  lineHeight: 1.55,
                  resize: 'vertical',
                }}
              />
            </div>

            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: 12,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <button
                  onClick={handleSaveNotes}
                  className="btn-secondary"
                  style={{ fontSize: '0.84rem', padding: '8px 16px' }}
                  disabled={!isConsultationActive || savingNotes}
                  title={!isConsultationActive ? 'Start the consultation first' : 'Save consultation notes'}
                >
                  <Save size={14} />
                  <span>{savingNotes ? 'Saving...' : 'Save Notes'}</span>
                </button>
                {notesSavedSuccess && (
                  <span style={{ fontSize: '0.8rem', color: '#0D9488', fontWeight: 700 }}>
                    ✓ Notes saved to encounter record
                  </span>
                )}
              </div>

              {/* Diagnostic Order CTA */}
              <button
                onClick={() => setIsOrderModalOpen(true)}
                className="btn-primary"
                style={{ fontSize: '0.84rem', padding: '8px 18px' }}
                disabled={!isConsultationActive}
                title={!isConsultationActive ? 'Start the consultation first' : 'Create a diagnostic order'}
              >
                <FlaskConical size={14} />
                <span>+ Order CBC Diagnostic Test</span>
              </button>
            </div>

            {/* Existing Diagnostic Orders list */}
            {currentOrders.length > 0 && (
              <div
                style={{
                  marginTop: 16,
                  paddingTop: 12,
                  borderTop: '1px solid var(--border-subtle)',
                }}
              >
                <div
                  style={{
                    fontSize: '0.74rem',
                    fontWeight: 700,
                    color: 'var(--muted-text)',
                    textTransform: 'uppercase',
                    letterSpacing: '0.04em',
                    marginBottom: 8,
                  }}
                >
                  Active Diagnostic Orders for this Encounter:
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  {currentOrders.map((ord, idx) => (
                    <div
                      key={ord._id || idx}
                      style={{
                        padding: '6px 12px',
                        borderRadius: 'var(--radius-md)',
                        backgroundColor: 'var(--surface-inset)',
                        border: '1px solid var(--border-inset)',
                        boxShadow: 'var(--neo-inset-sm)',
                        fontSize: '0.82rem',
                        color: 'var(--main-text)',
                        display: 'flex',
                        alignItems: 'center',
                        gap: 6,
                      }}
                    >
                      <FlaskConical size={14} color="var(--hospital-blue)" />
                      <span><strong>{ord.test_type}</strong> ({ord.status || 'ORDERED'})</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* End Consultation & Lock Encounter bar */}
          <div
            className="v-card"
            style={{
              border: '1px solid #FED7AA',
              borderLeft: '5px solid #EA580C',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 14,
              padding: '18px 24px',
              marginBottom: 24,
            }}
          >
            <div>
              <h4 style={{ fontSize: '1rem', fontWeight: 800, color: 'var(--main-text)', margin: 0 }}>
                Complete Consultation & Lock Encounter
              </h4>
              <p style={{ fontSize: '0.82rem', color: 'var(--muted-text)', maxWidth: 540, marginTop: 4 }}>
                Finalize this visit. The patient will immediately see "Consultation completed", raw voice audio will be permanently destroyed, and active doctor query access will terminate automatically.
              </p>
            </div>

            <button
              onClick={handleEndConsultation}
              className="btn-danger"
              style={{ padding: '10px 24px', fontSize: '0.9rem' }}
              disabled={endingConsultation || !isConsultationActive}
            >
              <span>{endingConsultation ? 'Closing Encounter...' : 'End Consultation & Lock'}</span>
            </button>
          </div>
        </div>
      )}

      {/* TAB CONTENT 2: PAST MEDICAL RECORDS (PAST) */}
      {activeTab === 'past' && (
        <div className="fade-in">
          {/* CASE A: NEW PATIENT -> Clean, compact reassurance with ZERO empty clutter */}
          {isNewVisit && (
            <div
              className="v-card"
              style={{
                padding: '36px 28px',
                textAlign: 'center',
                maxWidth: 680,
                margin: '20px auto 30px auto',
                border: '1px dashed var(--border-subtle)',
              }}
            >
              <div
                style={{
                  width: 52,
                  height: 52,
                  borderRadius: 14,
                  backgroundColor: '#EFF6FF',
                  color: 'var(--hospital-blue)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  margin: '0 auto 16px auto',
                }}
              >
                <ShieldCheck size={28} />
              </div>
              <h3 style={{ fontSize: '1.2rem', fontWeight: 800, color: 'var(--main-text)', marginBottom: 8 }}>
                New Patient Episode — No Prior Records with You
              </h3>
              <p style={{ fontSize: '0.88rem', color: 'var(--muted-text)', lineHeight: 1.6, maxWidth: 520, margin: '0 auto 18px auto' }}>
                This is a fresh consultation for <strong>{patient?.name}</strong> with <strong>{doctor?.name || 'Dr. Ramesh Mehta'}</strong>. No previous consultation notes or lab reports exist on file with you for this patient.
              </p>
              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '7px 16px',
                  backgroundColor: 'var(--surface-inset)',
                  borderRadius: 'var(--radius-full)',
                  fontSize: '0.78rem',
                  color: 'var(--muted-text)',
                  border: '1px solid var(--border-inset)',
                  marginBottom: 20,
                }}
              >
                <Lock size={13} color="var(--hospital-blue)" />
                <span>Any previous records with other physicians remain strictly sealed under zero-knowledge privacy.</span>
              </div>
              <div>
                <button
                  type="button"
                  onClick={() => setActiveTab('present')}
                  className="btn-secondary"
                  style={{ fontSize: '0.84rem', padding: '8px 20px' }}
                >
                  <Stethoscope size={15} />
                  <span>Return to Today's Consultation</span>
                </button>
              </div>
            </div>
          )}

          {/* CASE B: REVISITING PATIENT -> Shows only records authored by THIS doctor */}
          {isRevisiting && (
            <RevisitingHistorySection
              encounterId={encounterId}
              priorNotes={priorNotes}
              priorIntakes={priorIntakes}
              priorSummaries={priorSummaries}
              publishedReports={publishedReports}
              doctorName={doctor?.name || 'Dr. Ramesh Mehta'}
            />
          )}
        </div>
      )}

      {/* Diagnostic Order Modal */}
      <DiagnosticOrderModal
        encounterId={encounterId}
        isOpen={isOrderModalOpen}
        onClose={() => setIsOrderModalOpen(false)}
        onOrderCreated={(newOrder) => {
          setCockpitData(prev => ({
            ...prev,
            current_orders: [...(prev.current_orders || []), newOrder],
          }));
        }}
      />

      <ConsultationSummaryReviewModal
        isOpen={summaryModalOpen}
        summaryText={summaryDraft?.summary_text || ''}
        onChange={(summaryText) => setSummaryDraft((current) => ({ ...current, summary_text: summaryText }))}
        onClose={() => setSummaryModalOpen(false)}
        onConfirm={handleConfirmSummaryAndEnd}
        confirming={confirmingSummary}
      />
    </div>
  );
};
