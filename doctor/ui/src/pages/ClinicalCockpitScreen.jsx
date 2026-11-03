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
      // Save any pending notes first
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
            className="btn-primary"
            style={{ width: '100%', padding: '12px 0' }}
          >
            <span>Return to Today's Patient Queue</span>
          </button>
        </div>
      </div>
    );
  }

  // 2. LOADING STATE
  if (loading) {
    return (
      <div style={{ minHeight: '60vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
        <div className="v-card fade-in" style={{ padding: '36px 48px', textAlign: 'center', maxWidth: 400 }}>
          <div
            style={{
              width: 48,
              height: 48,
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
            <Activity size={24} className="spin" />
          </div>
          <div style={{ fontSize: '1.05rem', fontWeight: 800, color: 'var(--main-text)' }}>
            Loading Clinical Cockpit...
          </div>
          <div style={{ fontSize: '0.82rem', color: 'var(--muted-text)', marginTop: 4 }}>
            Applying server-side bounded access rules
          </div>
        </div>
      </div>
    );
  }

  // 3. CONSULTATION ENDED BANNER
  if (consultationEnded) {
    return (
      <div className="fade-in" style={{ maxWidth: 600, margin: '60px auto', textAlign: 'center' }}>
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

  return (
    <div className="fade-in">
      {/* Back to Queue Navigation Bar */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: 18,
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
          marginBottom: 22,
          padding: '22px 28px',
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
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <h1 style={{ fontSize: '1.55rem', fontWeight: 800, color: 'var(--main-text)', margin: 0 }}>
                {patient?.name}
              </h1>
              <StatusBadge type={encounter?.visit_type} />
            </div>
            <div
              style={{
                fontSize: '0.86rem',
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
                    padding: '12px 28px',
                    fontSize: '0.98rem',
                    fontWeight: 700,
                  }}
                  disabled={startingConsultation}
                >
                  <DoorOpen size={18} />
                  <span>{startingConsultation ? 'Calling Patient In...' : 'Start Consultation (Call Patient)'}</span>
                </button>
                <span style={{ fontSize: '0.74rem', color: 'var(--muted-text)' }}>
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
                  padding: '9px 18px',
                  borderRadius: 'var(--radius-md)',
                  fontSize: '0.88rem',
                  fontWeight: 700,
                  boxShadow: 'var(--neo-inset-sm)',
                }}
              >
                <DoorOpen size={18} color="#0D9488" />
                <span>Patient Called In • Consultation Active</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 1. DUAL SYMPTOM VIEW (Verbatim statement vs Structured AI intake) */}
      <DualSymptomIntakeCard intake={intake} />

      <MultilingualConsultationBridge
        encounterId={encounterId}
        isActive={isConsultationActive}
        intake={intake}
        initialTurns={cockpitData?.conversation_turns || []}
        onTurnCreated={handleTurnCreated}
      />

      {/* 2. BOUNDED ACCESS CONDITIONAL SECTIONS */}
      {/* CASE A: REVISITING -> Shows prior notes by this doctor + all published reports */}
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

      {/* CASE B: NEW -> Reassurance that historical records are sealed */}
      {isNewVisit && (
        <div
          className="v-card"
          style={{
            marginBottom: 24,
            padding: '16px 20px',
            display: 'flex',
            alignItems: 'center',
            gap: 14,
            backgroundColor: 'var(--surface-inset)',
            border: '1px solid var(--border-inset)',
            boxShadow: 'var(--neo-inset-sm)',
          }}
        >
          <div
            style={{
              width: 38,
              height: 38,
              borderRadius: 10,
              backgroundColor: 'var(--lavender-soft)',
              color: 'var(--hospital-blue)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <ShieldCheck size={20} />
          </div>
          <div style={{ fontSize: '0.84rem', color: 'var(--main-text)', lineHeight: 1.5 }}>
            <strong style={{ color: 'var(--hospital-blue)' }}>NEW Consultation Access Scope:</strong> You are consulting this patient for a fresh episode. Previous historical consultation notes and past laboratory records remain locked under SwasthSetu zero-knowledge bounded privacy protocols.
          </div>
        </div>
      )}

      {/* 3. CLINICAL CONSULTATION WORKSPACE (Notes & Diagnostic Orders) */}
      <div className="v-card" style={{ marginBottom: 24 }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: 16,
            paddingBottom: 12,
            borderBottom: '1px solid var(--border-subtle)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div
              style={{
                width: 32,
                height: 32,
                borderRadius: 8,
                backgroundColor: 'var(--lavender-soft)',
                color: 'var(--hospital-blue)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Stethoscope size={18} />
            </div>
            <h3 style={{ fontSize: '1.08rem', fontWeight: 800, color: 'var(--main-text)', margin: 0 }}>
              Consultation Notes & Clinical Assessment
            </h3>
          </div>
          <span
            style={{
              fontSize: '0.72rem',
              fontWeight: 800,
              color: 'var(--deep-indigo)',
              backgroundColor: 'var(--lavender-soft)',
              padding: '3px 10px',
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
              padding: '10px 12px',
              marginBottom: 16,
              borderRadius: 'var(--radius-md)',
              backgroundColor: 'var(--surface-inset)',
              border: '1px solid var(--border-inset)',
              color: 'var(--muted-text)',
              fontSize: '0.82rem',
            }}
          >
            <Lock size={15} />
            <span>Start the consultation before entering notes or creating a diagnostic order.</span>
          </div>
        )}

        <div style={{ marginBottom: 18 }}>
          <label
            style={{
              display: 'block',
              fontSize: '0.82rem',
              fontWeight: 700,
              color: 'var(--main-text)',
              marginBottom: 8,
            }}
          >
            Physician Clinical Notes (Stored encrypted with encounter)
          </label>
          <textarea
            value={notesText}
            onChange={(e) => setNotesText(e.target.value)}
            disabled={!isConsultationActive}
            rows={5}
            placeholder="Record clinical impressions, observations, advice, prescriptions, or follow-up plans here..."
            style={{
              width: '100%',
              padding: '14px 16px',
              fontSize: '0.94rem',
              lineHeight: 1.6,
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
              style={{ fontSize: '0.86rem' }}
              disabled={!isConsultationActive || savingNotes}
              title={!isConsultationActive ? 'Start the consultation first' : 'Save consultation notes'}
            >
              <Save size={15} />
              <span>{savingNotes ? 'Saving...' : 'Save Notes'}</span>
            </button>
            {notesSavedSuccess && (
              <span style={{ fontSize: '0.82rem', color: '#0D9488', fontWeight: 700 }}>
                ✓ Notes saved to encounter record
              </span>
            )}
          </div>

          {/* Diagnostic Order CTA */}
          <button
            onClick={() => setIsOrderModalOpen(true)}
            className="btn-primary"
            style={{ fontSize: '0.86rem' }}
            disabled={!isConsultationActive}
            title={!isConsultationActive ? 'Start the consultation first' : 'Create a diagnostic order'}
          >
            <FlaskConical size={15} />
            <span>+ Order CBC Diagnostic Test</span>
          </button>
        </div>

        {/* Existing Diagnostic Orders list */}
        {currentOrders.length > 0 && (
          <div
            style={{
              marginTop: 18,
              paddingTop: 14,
              borderTop: '1px solid var(--border-subtle)',
            }}
          >
            <div
              style={{
                fontSize: '0.76rem',
                fontWeight: 700,
                color: 'var(--muted-text)',
                textTransform: 'uppercase',
                letterSpacing: '0.04em',
                marginBottom: 10,
              }}
            >
              Active Diagnostic Orders for this Encounter:
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
              {currentOrders.map((ord, idx) => (
                <div
                  key={ord._id || idx}
                  style={{
                    padding: '8px 14px',
                    borderRadius: 'var(--radius-md)',
                    backgroundColor: 'var(--surface-inset)',
                    border: '1px solid var(--border-inset)',
                    boxShadow: 'var(--neo-inset-sm)',
                    fontSize: '0.84rem',
                    color: 'var(--main-text)',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                  }}
                >
                  <FlaskConical size={15} color="var(--hospital-blue)" />
                  <span><strong>{ord.test_type}</strong> ({ord.status || 'ORDERED'})</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* 4. END CONSULTATION FOOTER ACTION */}
      <div
        className="v-card"
        style={{
          border: '1px solid #FED7AA',
          borderLeft: '5px solid #EA580C',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 16,
          padding: '22px 28px',
        }}
      >
        <div>
          <h4 style={{ fontSize: '1.05rem', fontWeight: 800, color: 'var(--main-text)', margin: 0 }}>
            Complete Consultation & Lock Encounter
          </h4>
          <p style={{ fontSize: '0.84rem', color: 'var(--muted-text)', maxWidth: 560, marginTop: 4 }}>
            Finalize this visit. The patient will immediately see "Consultation completed", raw voice audio will be permanently destroyed, and active doctor query access will terminate automatically.
          </p>
        </div>

        <button
          onClick={handleEndConsultation}
          className="btn-danger"
          style={{ padding: '12px 28px', fontSize: '0.94rem' }}
          disabled={endingConsultation || !isConsultationActive}
        >
          <span>{endingConsultation ? 'Closing Encounter...' : 'End Consultation & Lock'}</span>
        </button>
      </div>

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
