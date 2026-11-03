import React, { useEffect, useRef, useState } from 'react';
import { Languages, Mic, Square, Volume2, ShieldCheck, AlertCircle } from 'lucide-react';
import { doctorApi } from '../services/doctorApi';

const LANGUAGES = [
  ['en', 'English'],
  ['hi', 'Hindi'],
  ['gu', 'Gujarati'],
  ['mr', 'Marathi'],
  ['ta', 'Tamil'],
  ['te', 'Telugu'],
  ['kn', 'Kannada'],
  ['ml', 'Malayalam'],
  ['bn', 'Bengali'],
  ['pa', 'Punjabi'],
];

const languageName = (code) => LANGUAGES.find(([value]) => value === code)?.[1] || code;

function chooseMimeType() {
  if (!window.MediaRecorder) return '';
  return [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/ogg;codecs=opus',
  ].find((type) => window.MediaRecorder.isTypeSupported?.(type)) || '';
}

export function MultilingualConsultationBridge({
  encounterId,
  isActive,
  intake,
  initialTurns = [],
  onTurnCreated,
}) {
  const [doctorLanguage, setDoctorLanguage] = useState('en');
  const [patientLanguage, setPatientLanguage] = useState(() => (
    intake?.selected_language || intake?.detected_language || 'en'
  ).split('-')[0].toLowerCase());
  const [recordingSpeaker, setRecordingSpeaker] = useState(null);
  const [processingSpeaker, setProcessingSpeaker] = useState(null);
  const [turns, setTurns] = useState(initialTurns);
  const [audioByTurn, setAudioByTurn] = useState({});
  const [error, setError] = useState('');
  const mediaRecorderRef = useRef(null);
  const streamRef = useRef(null);
  const chunksRef = useRef([]);

  useEffect(() => {
    setTurns(initialTurns || []);
  }, [initialTurns]);

  useEffect(() => () => {
    mediaRecorderRef.current?.stop?.();
    streamRef.current?.getTracks?.().forEach((track) => track.stop());
  }, []);

  const playAudio = (audioContent, contentType = 'audio/mpeg') => {
    if (!audioContent) return;
    const audio = new Audio(`data:${contentType};base64,${audioContent}`);
    audio.play().catch(() => {
      // Browser autoplay policies may require the doctor to use Replay.
    });
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current?.state === 'recording') mediaRecorderRef.current.stop();
  };

  const startRecording = async (speaker) => {
    if (!isActive || recordingSpeaker || processingSpeaker) return;
    setError('');
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
      setError('This browser does not support consultation recording.');
      return;
    }

    const sourceLanguage = speaker === 'DOCTOR' ? doctorLanguage : patientLanguage;
    const targetLanguage = speaker === 'DOCTOR' ? patientLanguage : doctorLanguage;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = chooseMimeType();
      const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
      chunksRef.current = [];
      streamRef.current = stream;
      mediaRecorderRef.current = recorder;
      setRecordingSpeaker(speaker);

      recorder.ondataavailable = (event) => {
        if (event.data?.size) chunksRef.current.push(event.data);
      };
      recorder.onerror = () => {
        setError('Recording failed. Please try again.');
        setRecordingSpeaker(null);
        stream.getTracks().forEach((track) => track.stop());
      };
      recorder.onstop = async () => {
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || mimeType || 'audio/webm' });
        chunksRef.current = [];
        stream.getTracks().forEach((track) => track.stop());
        mediaRecorderRef.current = null;
        streamRef.current = null;
        setRecordingSpeaker(null);
        if (!blob.size) {
          setError('No speech was recorded. Please try again.');
          return;
        }

        setProcessingSpeaker(speaker);
        try {
          const result = await doctorApi.processConsultationTurn(encounterId, {
            audio: blob,
            speaker,
            sourceLanguage,
            targetLanguage,
          });
          setTurns((current) => [...current, result.turn]);
          const turnId = result.turn.id || result.turn._id || result.turn.turn_number;
          setAudioByTurn((current) => ({
            ...current,
            [turnId]: { content: result.audio_content, contentType: result.audio_content_type },
          }));
          onTurnCreated?.(result.turn);
          playAudio(result.audio_content, result.audio_content_type);
        } catch (requestError) {
          setError(requestError.message || 'The consultation translation could not be completed.');
        } finally {
          setProcessingSpeaker(null);
        }
      };
      recorder.start();
    } catch (requestError) {
      setRecordingSpeaker(null);
      setError(requestError.name === 'NotAllowedError'
        ? 'Microphone permission is required for the consultation bridge.'
        : 'The microphone could not be opened.');
    }
  };

  const renderButton = (speaker) => {
    const isRecording = recordingSpeaker === speaker;
    const isProcessing = processingSpeaker === speaker;
    const sourceLanguage = speaker === 'DOCTOR' ? doctorLanguage : patientLanguage;
    const targetLanguage = speaker === 'DOCTOR' ? patientLanguage : doctorLanguage;
    return (
      <button
        type="button"
        onClick={() => (isRecording ? stopRecording() : startRecording(speaker))}
        disabled={!isActive || Boolean(recordingSpeaker && !isRecording) || Boolean(processingSpeaker)}
        style={{
          flex: 1,
          minWidth: 220,
          padding: '16px 18px',
          borderRadius: 14,
          border: isRecording ? '2px solid #dc2626' : '1px solid var(--border-subtle)',
          background: isRecording ? '#fff1f2' : isProcessing ? 'var(--surface-inset)' : '#ffffff',
          color: isRecording ? '#b91c1c' : 'var(--main-text)',
          cursor: isActive && !processingSpeaker ? 'pointer' : 'not-allowed',
          textAlign: 'left',
          opacity: isActive ? 1 : 0.58,
        }}
      >
        <span style={{ display: 'flex', alignItems: 'center', gap: 9, fontWeight: 800, fontSize: '0.92rem' }}>
          {isRecording ? <Square size={17} /> : <Mic size={18} />}
          {isRecording ? 'Stop recording' : isProcessing ? 'Translating…' : speaker === 'DOCTOR' ? 'Doctor Speaks to Patient' : 'Patient Responds to Doctor'}
        </span>
        <span style={{ display: 'block', marginTop: 7, color: 'var(--muted-text)', fontSize: '0.76rem' }}>
          {languageName(sourceLanguage)} → {languageName(targetLanguage)}
        </span>
      </button>
    );
  };

  return (
    <section className="v-card" style={{ marginBottom: 24, borderLeft: '5px solid #0D9488' }} aria-label="Multilingual consultation bridge">
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', marginBottom: 14 }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
            <Languages size={19} color="#0D9488" />
            <h3 style={{ fontSize: '1.08rem', fontWeight: 800, color: 'var(--main-text)', margin: 0 }}>Multilingual Consultation Bridge</h3>
          </div>
          <p style={{ margin: '6px 0 0', color: 'var(--muted-text)', fontSize: '0.8rem', lineHeight: 1.5 }}>
            Use turn-based speech translation when the patient needs help communicating. Audio is processed temporarily and is not stored.
          </p>
        </div>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: '#0D9488', background: '#E6F7F2', borderRadius: 999, padding: '5px 9px', fontSize: '0.7rem', fontWeight: 800 }}>
          <ShieldCheck size={13} /> DOCTOR CONTROLLED
        </span>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 10, marginBottom: 14 }}>
        <label style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--main-text)' }}>
          Doctor’s language
          <select value={doctorLanguage} onChange={(event) => setDoctorLanguage(event.target.value)} disabled={!isActive} style={{ display: 'block', width: '100%', marginTop: 6, padding: '9px 10px', borderRadius: 8, border: '1px solid var(--border-medium)' }}>
            {LANGUAGES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
        <label style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--main-text)' }}>
          Patient’s language
          <select value={patientLanguage} onChange={(event) => setPatientLanguage(event.target.value)} disabled={!isActive} style={{ display: 'block', width: '100%', marginTop: 6, padding: '9px 10px', borderRadius: 8, border: '1px solid var(--border-medium)' }}>
            {LANGUAGES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
      </div>

      {!isActive && (
        <div style={{ padding: '10px 12px', marginBottom: 12, borderRadius: 9, background: 'var(--surface-inset)', color: 'var(--muted-text)', fontSize: '0.8rem' }}>
          Start the consultation to enable the communication bridge.
        </div>
      )}
      {error && <div role="alert" style={{ display: 'flex', alignItems: 'center', gap: 7, color: '#b91c1c', background: '#fff1f2', border: '1px solid #fecaca', borderRadius: 8, padding: '9px 10px', marginBottom: 12, fontSize: '0.8rem' }}><AlertCircle size={15} />{error}</div>}

      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
        {renderButton('DOCTOR')}
        {renderButton('PATIENT')}
      </div>

      <div style={{ marginTop: 16, paddingTop: 14, borderTop: '1px solid var(--border-subtle)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.78rem', fontWeight: 800, color: 'var(--main-text)', marginBottom: 9 }}><Volume2 size={15} color="#0D9488" /> Consultation conversation</div>
        {turns.length === 0 ? <p style={{ margin: 0, color: 'var(--muted-text)', fontSize: '0.78rem' }}>No translated conversation turns recorded yet.</p> : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {turns.map((turn, index) => (
              <div key={turn.id || turn._id || `${turn.turn_number}-${index}`} style={{ padding: '10px 12px', background: 'var(--surface-inset)', border: '1px solid var(--border-inset)', borderRadius: 9 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, fontSize: '0.72rem', fontWeight: 800, color: '#0D9488', marginBottom: 5 }}>
                  <span>{turn.speaker === 'DOCTOR' ? 'Doctor' : 'Patient'} · {languageName(turn.source_language)} → {languageName(turn.target_language)}</span>
                  <span>{Number.isFinite(Number(turn.transcription_confidence)) && Number(turn.transcription_confidence) > 0 ? `${Math.round(Number(turn.transcription_confidence) * 100)}% confidence` : 'Review transcript'}</span>
                </div>
                <div style={{ fontSize: '0.82rem', color: 'var(--muted-text)' }}>Original: {turn.original_text}</div>
                <div style={{ marginTop: 4, fontSize: '0.88rem', color: 'var(--main-text)', fontWeight: 650 }}>Translated: {turn.translated_text}</div>
                {audioByTurn[turn.id || turn._id || turn.turn_number] && (
                  <button type="button" onClick={() => playAudio(audioByTurn[turn.id || turn._id || turn.turn_number].content, audioByTurn[turn.id || turn._id || turn.turn_number].contentType)} style={{ display: 'inline-flex', alignItems: 'center', gap: 5, marginTop: 8, padding: '5px 8px', borderRadius: 7, border: '1px solid var(--border-subtle)', background: '#fff', color: '#0D9488', fontSize: '0.72rem', fontWeight: 800, cursor: 'pointer' }}><Volume2 size={13} /> Play translation</button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
