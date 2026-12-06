import { useTranslation } from 'react-i18next';
import React, { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Mic, MicOff, Type, Sparkles, AlertCircle, ArrowLeft, FastForward, Globe, RotateCcw,
} from 'lucide-react';
import { patientApi } from '../services/patientApi';
import { startAzureIntakeSpeech } from '../services/azureIntakeSpeech';
import { intakeLanguages as LANGUAGES } from '../services/intakeLanguages';
import { usePatient } from '../context/PatientContext';
import { isLiveConsultation } from '../utils/encounterState';
import TypewriterGuidance from '../components/TypewriterGuidance';
import './SymptomIntakeScreen.css';

export function SymptomIntakeScreen() {
  const location = useLocation();
  return <IntakeEntry key={location.key} selection={location.state} />;
}

function IntakeEntry({ selection }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { updateActiveEncounter } = usePatient();
  const [resolvedVisit, setResolvedVisit] = useState(null);
  const [lookupFailed, setLookupFailed] = useState(false);
  const [lookupAttempt, setLookupAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    async function loadVisit() {
      try {
        const active = await patientApi.getActiveEncounterFromServer(signal);
        if (signal.aborted) return;
        const encounter = active?.queue_status === 'INTAKE_PENDING'
          ? await patientApi.refreshEncounter(active.id, signal)
          : active;
        if (signal.aborted) return;

        if (isLiveConsultation(encounter)) {
          updateActiveEncounter(encounter);
          navigate('/waiting', { replace: true });
        } else if (encounter?.status === 'OPEN' && encounter.queue_status === 'INTAKE_PENDING') {
          updateActiveEncounter(encounter);
          setResolvedVisit({
            doctor: { id: encounter.doctor_id, name: encounter.doctor_name, qr_code_id: encounter.doctor_code },
            visitType: encounter.visit_type,
            doctorAccessGranted: encounter.visit_type === 'REVISITING',
            encounter,
          });
        } else if (!selection?.doctor) {
          navigate('/', { replace: true });
        } else if (selection.visitType === 'REVISITING' && !selection.doctorAccessGranted) {
          navigate('/doctor-access-permission', { replace: true, state: { doctor: selection.doctor } });
        } else {
          setResolvedVisit(selection);
        }
      } catch {
        if (!signal.aborted) setLookupFailed(true);
      }
    }
    loadVisit();
    return () => controller.abort();
  }, [lookupAttempt, navigate, selection, updateActiveEncounter]);

  if (resolvedVisit) return <IntakeForm {...resolvedVisit} />;
  return (
    <div className="page-centered-container" style={{ maxWidth: 720, padding: '16px 0' }}>
      <p role={lookupFailed ? 'alert' : 'status'}>{t(lookupFailed ? 'symptomIntakeScreen.visitLoadFailed' : 'symptomIntakeScreen.loadingVisit')}</p>
      {lookupFailed && <button type="button" className="btn btn-secondary" onClick={() => {
        setLookupFailed(false);
        setLookupAttempt((attempt) => attempt + 1);
      }}>{t('symptomIntakeScreen.retryVisit')}</button>}
    </div>
  );
}

function IntakeForm({ doctor, visitType = 'NEW', doctorAccessGranted = false, encounter: savedEncounter }) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const { updateActiveEncounter } = usePatient();
  const savedIntake = savedEncounter?.intake;
  const savedTranscript = savedIntake?.transcript || savedIntake?.structured_data?.transcript?.text || '';

  const [inputMode, setInputMode] = useState(savedIntake?.input_mode === 'TEXT' ? 'text' : 'voice');
  const [selectedLanguage, setSelectedLanguage] = useState(() => (
    LANGUAGES.find((entry) => entry.code === (savedIntake?.detected_language || savedIntake?.language))
    || LANGUAGES.find((entry) => entry.code === i18n.resolvedLanguage)
    || LANGUAGES[0]
  ));
  const [manualVoice, setManualVoice] = useState(true);
  const [automaticRecording, setAutomaticRecording] = useState(false);
  const [detectedLanguage, setDetectedLanguage] = useState('');
  const [isConnecting, setIsConnecting] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [hasStoppedRecording, setHasStoppedRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [transcript, setTranscript] = useState('');
  const [interimTranscript, setInterimTranscript] = useState('');
  const [textInput, setTextInput] = useState(savedIntake?.input_mode === 'TEXT' ? savedTranscript : '');
  const [audioBlob, setAudioBlob] = useState(null);
  const [micDenied, setMicDenied] = useState(false);
  const [speechUnavailable, setSpeechUnavailable] = useState(false);
  const [isStopping, setIsStopping] = useState(false);
  const [isStructuring, setIsStructuring] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const azureConnectionRef = useRef(null);
  const azureSpeechRef = useRef(null);
  const recorderRef = useRef(null);
  const recognitionRef = useRef(null);
  const recognitionStopTimerRef = useRef(null);
  const streamRef = useRef(null);
  const recordingSessionRef = useRef(0);
  const pendingMicrophoneRef = useRef(false);

  useEffect(() => {
    if (!isRecording) {
      setRecordingSeconds(0);
      return undefined;
    }
    const interval = setInterval(() => setRecordingSeconds((seconds) => seconds + 1), 1000);
    return () => clearInterval(interval);
  }, [isRecording]);

  useEffect(() => {
    if (isRecording && recordingSeconds >= 120) handleStopVoice();
  }, [isRecording, recordingSeconds]);

  useEffect(() => () => {
    recordingSessionRef.current += 1;
    pendingMicrophoneRef.current = false;
    azureConnectionRef.current?.abort();
    clearTimeout(recognitionStopTimerRef.current);
    recognitionRef.current?.abort?.();
    if (recorderRef.current?.state === 'recording') recorderRef.current.stop();
    streamRef.current?.getTracks?.().forEach((track) => track.stop());
  }, []);

  const finishBrowserStop = () => {
    if (!recorderRef.current && !recognitionRef.current) setIsStopping(false);
  };

  const markAutomaticSpeechInterrupted = (hasFinalTranscript) => {
    setInterimTranscript('');
    setManualVoice(true);
    if (hasFinalTranscript) {
      setHasStoppedRecording(true);
      setErrorMessage('symptomIntakeScreen.autoInterrupted');
    } else {
      setErrorMessage('symptomIntakeScreen.autoUnavailable');
    }
  };

  const startAutomaticVoice = async (isCurrentSession) => {
    const controller = new AbortController();
    const languageLengths = new Map();
    azureConnectionRef.current = controller;
    setIsConnecting(true);
    const fail = (hasFinalTranscript = false) => {
      if (!isCurrentSession()) return;
      controller.abort();
      azureConnectionRef.current = null;
      azureSpeechRef.current = null;
      setIsConnecting(false);
      setIsRecording(false);
      setIsStopping(false);
      markAutomaticSpeechInterrupted(hasFinalTranscript);
    };

    try {
      const speech = await startAzureIntakeSpeech({
        languages: LANGUAGES.map((language) => language.speechCode),
        signal: controller.signal,
        onPartial: (text) => {
          if (isCurrentSession()) setInterimTranscript(text);
        },
        onFinal: (text, locale) => {
          if (!isCurrentSession()) return;
          setTranscript((current) => [current, text].filter(Boolean).join(' '));
          setInterimTranscript('');
          const code = LANGUAGES.find((language) => language.speechCode === locale)?.code;
          if (code) {
            languageLengths.set(code, (languageLengths.get(code) ?? 0) + text.length);
            const dominant = [...languageLengths].sort((first, second) => second[1] - first[1])[0][0];
            setDetectedLanguage(dominant);
          }
        },
        onFailure: fail,
      });
      if (!isCurrentSession() || controller.signal.aborted) return;
      azureSpeechRef.current = speech;
      setIsConnecting(false);
      setIsRecording(true);
    } catch {
      if (!controller.signal.aborted) fail();
    }
  };

  const handleStartVoice = async () => {
    if (isConnecting || isRecording || isStopping || isStructuring || pendingMicrophoneRef.current || azureConnectionRef.current) return;
    const session = ++recordingSessionRef.current;
    const isCurrentSession = () => session === recordingSessionRef.current;
    setErrorMessage('');
    setMicDenied(false);
    setSpeechUnavailable(false);
    setTranscript('');
    setInterimTranscript('');
    setAudioBlob(null);
    setDetectedLanguage('');
    setAutomaticRecording(!manualVoice);
    if (!manualVoice) {
      await startAutomaticVoice(isCurrentSession);
      return;
    }

    const audioChunks = [];
    pendingMicrophoneRef.current = true;
    setIsRecording(true);

    try {
      if (navigator.mediaDevices?.getUserMedia && window.MediaRecorder) {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        // Permission may resolve after Stop, mode change, or navigation away.
        if (!isCurrentSession()) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }
        streamRef.current = stream;
        const recorder = new MediaRecorder(stream);
        recorderRef.current = recorder;
        recorder.ondataavailable = (event) => {
          if (event.data?.size) audioChunks.push(event.data);
        };
        recorder.onstop = () => {
          const type = recorder.mimeType || 'audio/webm';
          stream.getTracks().forEach((track) => track.stop());
          if (!isCurrentSession()) return;
          const blob = new Blob(audioChunks, { type });
          setAudioBlob(blob.size ? blob : null);
          recorderRef.current = null;
          if (streamRef.current === stream) streamRef.current = null;
          finishBrowserStop();
        };
        recorder.start();
      }
    } catch (error) {
      if (!isCurrentSession()) return;
      streamRef.current?.getTracks?.().forEach((track) => track.stop());
      streamRef.current = null;
      recorderRef.current = null;
      setMicDenied(true);
      setErrorMessage('symptomIntakeScreen.microphoneUnavailable');
    }
    if (!isCurrentSession()) return;
    pendingMicrophoneRef.current = false;

    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SpeechRecognition) {
      try {
        const recognition = new SpeechRecognition();
        recognition.lang = selectedLanguage.speechCode;
        recognition.continuous = true;
        recognition.interimResults = true;
        recognition.onresult = (event) => {
          if (!isCurrentSession()) return;
          const finalParts = [];
          const interimParts = [];
          for (let index = 0; index < event.results.length; index += 1) {
            const part = event.results[index][0].transcript.trim();
            if (!part) continue;
            if (event.results[index].isFinal) finalParts.push(part);
            else interimParts.push(part);
          }
          setTranscript(finalParts.join(' '));
          setInterimTranscript(interimParts.join(' '));
        };
        recognition.onerror = (event) => {
          if (!isCurrentSession()) return;
          if (event.error === 'not-allowed') setMicDenied(true);
          if (event.error !== 'aborted') setSpeechUnavailable(true);
        };
        recognition.onend = () => {
          if (!isCurrentSession()) return;
          clearTimeout(recognitionStopTimerRef.current);
          recognitionRef.current = null;
          setInterimTranscript('');
          if (!recorderRef.current) setIsRecording(false);
          finishBrowserStop();
        };
        recognitionRef.current = recognition;
        recognition.start();
      } catch (error) {
        recognitionRef.current = null;
        setSpeechUnavailable(true);
      }
    } else {
      setSpeechUnavailable(true);
    }
    if (!recorderRef.current && !recognitionRef.current) {
      setIsRecording(false);
      setErrorMessage('symptomIntakeScreen.voiceUnavailable');
    }
  };

  const handleStopVoice = async () => {
    if (isRecording) setHasStoppedRecording(true);
    if (azureSpeechRef.current) {
      const speech = azureSpeechRef.current;
      const session = recordingSessionRef.current;
      setIsRecording(false);
      setIsStopping(true);
      try {
        const hasFinalTranscript = await speech.stop();
        if (session === recordingSessionRef.current && !hasFinalTranscript) {
          setErrorMessage('symptomIntakeScreen.noSpeech');
        }
      } catch {
        if (session === recordingSessionRef.current) {
          markAutomaticSpeechInterrupted(speech.hasFinalTranscript);
        }
      } finally {
        if (session === recordingSessionRef.current) {
          azureSpeechRef.current = null;
          azureConnectionRef.current = null;
          setIsStopping(false);
          setInterimTranscript('');
        }
      }
      return;
    }
    if (azureConnectionRef.current) {
      recordingSessionRef.current += 1;
      azureConnectionRef.current.abort();
      azureConnectionRef.current = null;
      setIsConnecting(false);
      setTranscript('');
      setInterimTranscript('');
      setDetectedLanguage('');
      return;
    }
    if (pendingMicrophoneRef.current) {
      recordingSessionRef.current += 1;
      pendingMicrophoneRef.current = false;
    }
    const recognition = recognitionRef.current;
    const recorder = recorderRef.current;
    setIsStopping(Boolean(recognition || recorder?.state === 'recording'));
    setIsRecording(false);
    if (recognition) {
      const finishRecognition = () => {
        if (recognitionRef.current !== recognition) return;
        recognitionRef.current = null;
        recognition.onresult = null;
        recognition.onend = null;
        recognition.onerror = null;
        recognition.abort();
        setInterimTranscript('');
        finishBrowserStop();
      };
      recognitionStopTimerRef.current = setTimeout(finishRecognition, 3000);
      try {
        recognition.stop();
      } catch {
        clearTimeout(recognitionStopTimerRef.current);
        finishRecognition();
      }
    }
    if (recorder?.state === 'recording') recorder.stop();
  };

  const handleModeChange = (mode) => {
    if (isStopping || isStructuring) return;
    if (isRecording || isConnecting) handleStopVoice();
    setInputMode(mode);
    setErrorMessage('');
  };

  const getEncounter = async () => {
    if (savedEncounter) return savedEncounter;
    const encounter = await patientApi.createEncounter({ doctor, visitType });
    const doctorId = doctor.id || doctor._id;
    const sameDoctor = doctorId
      ? String(encounter.doctor_id) === String(doctorId)
      : encounter.doctor_code === doctor.qr_code_id;
    if (isLiveConsultation(encounter) || !sameDoctor || encounter.visit_type !== visitType) {
      updateActiveEncounter(encounter);
      return null;
    }
    return encounter;
  };

  const openReview = (encounter, intake, mode) => {
    navigate('/intake-review', {
      state: { doctor, visitType, doctorAccessGranted, encounter, inputMode: mode, intake },
    });
  };

  const handleProcessIntake = async () => {
    if (isConnecting || isRecording || isStopping || isStructuring) return;
    const text = inputMode === 'text' ? textInput : transcript;
    if (inputMode === 'text' && !text.trim()) {
      setErrorMessage('symptomIntakeScreen.typeRequired');
      return;
    }
    if (inputMode === 'voice' && !text.trim() && !audioBlob?.size) {
      setErrorMessage('symptomIntakeScreen.recordRequired');
      return;
    }

    setErrorMessage('');
    setIsStructuring(true);
    try {
      const encounter = await getEncounter();
      if (!encounter) {
        setErrorMessage('symptomIntakeScreen.activeVisit');
        return;
      }
      const intake = inputMode === 'text'
        ? await patientApi.processTextIntake({ encounterId: encounter.id, language: selectedLanguage.code, text })
        : await patientApi.processVoiceIntake({
          encounterId: encounter.id,
          language: automaticRecording ? 'auto' : selectedLanguage.code,
          detectedLanguage: automaticRecording ? detectedLanguage : undefined,
          browserTranscript: text,
          transcriptReliable: Boolean(text.trim()),
          audioBlob: text.trim() ? null : audioBlob,
        });
      openReview(encounter, intake, inputMode.toUpperCase());
    } catch (error) {
      setErrorMessage(error.code === 'INTAKE_ALREADY_CONFIRMED'
        ? 'symptomIntakeScreen.activeVisit'
        : 'symptomIntakeScreen.prepareFailed');
    } finally {
      setIsStructuring(false);
    }
  };

  const handleSkipForRevisiting = async () => {
    setErrorMessage('');
    setIsStructuring(true);
    try {
      const encounter = await getEncounter();
      if (!encounter) {
        setErrorMessage('symptomIntakeScreen.activeVisit');
        return;
      }
      const intake = await patientApi.prepareSkippedIntake({ encounterId: encounter.id });
      const confirmed = await patientApi.confirmIntake({ encounterId: encounter.id, inputMode: 'SKIPPED', structuredData: intake.structured_data });
      updateActiveEncounter({ ...encounter, ...confirmed.encounter, intake: confirmed.intake });
      navigate('/waiting', { replace: true });
    } catch (error) {
      setErrorMessage(error.code === 'INTAKE_ALREADY_CONFIRMED'
        ? 'symptomIntakeScreen.activeVisit'
        : 'symptomIntakeScreen.joinFailed');
    } finally {
      setIsStructuring(false);
    }
  };

  const exampleLanguage = inputMode === 'voice' && !manualVoice
    ? LANGUAGES.find((entry) => entry.code === i18n.resolvedLanguage) || selectedLanguage
    : selectedLanguage;
  const recognizedLanguage = LANGUAGES.find((entry) => entry.code === detectedLanguage);
  const liveTranscript = [transcript, interimTranscript].filter(Boolean).join(' ');
  const voiceIsActive = isRecording || isConnecting;
  const canReviewRecording = Boolean(transcript.trim() || audioBlob?.size);

  return (
    <div className="fade-in page-centered-container symptom-intake" style={{ maxWidth: 720, padding: '8px 0' }}>
      <button onClick={() => navigate('/visit-type', { state: { doctor } })} className="btn btn-secondary" style={{ padding: '6px 12px', fontSize: '0.8rem', marginBottom: 16 }}>
        <ArrowLeft size={14} />{' '}{t('symptomIntakeScreen.back')}
      </button>

      <div className="page-heading intake-heading" style={{ textAlign: 'center', marginBottom: 20 }}>
        <span className="page-eyebrow">{t('symptomIntakeScreen.eyebrow')}</span>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, marginBottom: 6 }}>
          <span className="status-pill active" style={{ fontSize: '0.7rem' }}>{visitType === 'NEW' ? t('symptomIntakeScreen.mandatory') : t('symptomIntakeScreen.optional')}</span>
          <span style={{ fontSize: '0.78rem', color: 'var(--slate-500)', fontFamily: 'var(--font-mono)' }}>{doctor.name}</span>
        </div>
        <h2 style={{ fontSize: '1.45rem', color: 'var(--navy-900)', marginBottom: 4 }}>{t('symptomIntakeScreen.title')}</h2>
        <p style={{ fontSize: '0.86rem', color: 'var(--slate-600)' }}>
          {t('symptomIntakeScreen.description')}
        </p>
      </div>

      {savedIntake && (
        <div className="v-card" style={{ padding: 16, marginBottom: 20 }}>
          <h3 style={{ marginBottom: 8 }}>{t('symptomIntakeScreen.savedIntake')}</h3>
          <p>{t(visitType === 'REVISITING' ? 'visitTypeScreen.followUp' : 'visitTypeScreen.newVisit')} · {doctor.name}</p>
          {savedTranscript && <p style={{ whiteSpace: 'pre-wrap', marginTop: 8 }}>{savedTranscript}</p>}
          <button type="button" className="btn btn-primary btn-block" style={{ marginTop: 12 }} disabled={voiceIsActive || isStopping || isStructuring} onClick={() => openReview(savedEncounter, savedIntake, savedIntake.input_mode || 'TEXT')}>
            {t('symptomIntakeScreen.reviewSavedIntake')}
          </button>
          {savedIntake.input_mode === 'VOICE' && inputMode === 'voice' && !voiceIsActive && !isStopping && !hasStoppedRecording && (
            <button type="button" className="btn btn-secondary btn-block" style={{ marginTop: 8 }} disabled={isStructuring} onClick={handleStartVoice}>
              <RotateCcw size={16} /> {t('symptomIntakeScreen.recordAgain')}
            </button>
          )}
        </div>
      )}

      <div className="intake-mode-switch" role="group" aria-label={t('symptomIntakeScreen.method')}>
        {[
          ['voice', <Mic size={18} />, t('symptomIntakeScreen.voiceInput')],
          ['text', <Type size={18} />, t('symptomIntakeScreen.textInput')],
        ].map(([mode, icon, label]) => (
          <button key={mode} type="button" aria-pressed={inputMode === mode} disabled={isStopping || isStructuring} onClick={() => handleModeChange(mode)}>
            {icon} {label}
          </button>
        ))}
      </div>

      {(inputMode === 'text' || manualVoice) && <div style={{ marginBottom: 16 }}>
        <label style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--slate-600)', display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6 }}>
          <Globe size={14} />{' '}{t('symptomIntakeScreen.languageHint')}
        </label>
        <div className="intake-languages" role="group" aria-label={t('symptomIntakeScreen.recognitionLanguage')}>
          {LANGUAGES.map((language) => (
            <button key={language.code} lang={language.code} type="button" aria-pressed={selectedLanguage.code === language.code} disabled={isRecording || isStopping || isStructuring} onClick={() => setSelectedLanguage(language)}>
              {language.name}
            </button>
          ))}
        </div>
      </div>}

      {inputMode === 'voice' ? (
        <div>
          <div className="intake-speech-settings">
            {!manualVoice && <span>{t('symptomIntakeScreen.autoLanguage')}</span>}
            <button type="button" className="btn btn-secondary" disabled={voiceIsActive || isStopping || isStructuring} onClick={() => {
              setManualVoice((current) => !current);
              setErrorMessage('');
            }}>
              {t(manualVoice ? 'symptomIntakeScreen.useAuto' : 'symptomIntakeScreen.useManual')}
            </button>
          </div>
          <div className={`v-card intake-voice-card ${isRecording ? 'is-recording' : ''}`}>
            <button type="button" className="intake-mic-button" aria-label={voiceIsActive ? t('symptomIntakeScreen.stopRecording') : t('symptomIntakeScreen.startRecording')} onClick={voiceIsActive ? handleStopVoice : handleStartVoice} disabled={isStructuring || isStopping}>
              {voiceIsActive ? <MicOff size={40} /> : <Mic size={42} />}
            </button>
            <h4 role="status" style={{ fontSize: '1.1rem', color: 'var(--navy-900)', marginBottom: 4 }}>{isConnecting ? t('symptomIntakeScreen.connecting') : isRecording ? t('symptomIntakeScreen.recording', { seconds: recordingSeconds }) : isStopping ? t('symptomIntakeScreen.finishing') : t('symptomIntakeScreen.speak')}</h4>
            {isRecording && <div className="intake-wave" aria-hidden="true">{Array.from({ length: 7 }, (_, index) => <span key={index} style={{ animationDelay: `${index * .12}s` }} />)}</div>}
            <p style={{ fontSize: '0.84rem', color: 'var(--slate-500)', maxWidth: 430, margin: '0 auto' }}>
               {isRecording ? t(manualVoice ? 'symptomIntakeScreen.recordingHelp' : 'symptomIntakeScreen.liveHelp') : <><span>{t('symptomIntakeScreen.example')}: <q lang={exampleLanguage.code}>{exampleLanguage.sample}</q></span><span className="typewriter-guidance-container"><TypewriterGuidance key={t('symptomIntakeScreen.guidance')} message={t('symptomIntakeScreen.guidance')} /></span></>}
            </p>
            {(micDenied || speechUnavailable) && <div style={{ marginTop: 14, color: '#9a3412', fontSize: '0.8rem' }}><AlertCircle size={15} style={{ verticalAlign: 'middle', marginRight: 4 }} />{t('symptomIntakeScreen.limitedSupport')}</div>}
            {(audioBlob?.size > 0 || (automaticRecording && transcript)) && !voiceIsActive && !isStopping && <p className="intake-recording-ready" role="status">{t('symptomIntakeScreen.captured')}</p>}
          </div>
          {liveTranscript && (
            <div className="v-card" style={{ padding: 16, marginBottom: 20, backgroundColor: 'var(--slate-50)' }}>
              <span className="provenance-tag patient">{t(voiceIsActive || isStopping ? 'symptomIntakeScreen.transcribing' : 'symptomIntakeScreen.transcript')}</span>
              {recognizedLanguage && <span className="intake-detected-language" lang={recognizedLanguage.code}>{recognizedLanguage.name}</span>}
              <p style={{ fontSize: '0.94rem', color: 'var(--navy-900)', fontStyle: 'italic', lineHeight: 1.5, marginTop: 8 }}>&quot;{liveTranscript}&quot;</p>
            </div>
          )}
          <div className="intake-recording-actions">
            <button type="button" className="btn btn-primary btn-block btn-lg" disabled={isStructuring || voiceIsActive || isStopping || !canReviewRecording} onClick={handleProcessIntake}>
              <Sparkles size={18} /> {isStructuring ? t('symptomIntakeScreen.preparing') : t('symptomIntakeScreen.review')}
            </button>
            {!voiceIsActive && !isStopping && (hasStoppedRecording || canReviewRecording) && (
              <button type="button" className="btn btn-secondary btn-block" disabled={isStructuring} onClick={handleStartVoice}>
                <RotateCcw size={16} /> {t('symptomIntakeScreen.recordAgain')}
              </button>
            )}
          </div>
        </div>
      ) : (
        <div>
          <div className="v-card" style={{ padding: 18, marginBottom: 20 }}>
            <label htmlFor="original-statement" style={{ fontSize: '0.86rem', fontWeight: 700, color: 'var(--navy-900)', display: 'block', marginBottom: 8 }}>{t('symptomIntakeScreen.statement')}</label>
            <textarea id="original-statement" rows={5} value={textInput} disabled={isStructuring} onChange={(event) => setTextInput(event.target.value)} placeholder={t('symptomIntakeScreen.placeholder')} style={{ width: '100%', padding: '12px 14px', borderRadius: 10, border: '1px solid var(--border-medium)', fontFamily: 'var(--font-sans)', fontSize: '0.94rem', lineHeight: 1.5, resize: 'vertical' }} />
          </div>
          <button type="button" className="btn btn-primary btn-block btn-lg" disabled={isStructuring || isStopping || !textInput.trim()} onClick={handleProcessIntake}><Sparkles size={18} /> {isStructuring ? t('symptomIntakeScreen.preparingText') : t('symptomIntakeScreen.structure')}</button>
        </div>
      )}

      {errorMessage && <div role="alert" style={{ marginTop: 14, padding: '12px 14px', borderRadius: 10, backgroundColor: '#fff7ed', border: '1px solid #fed7aa', color: '#9a3412', fontSize: '0.84rem' }}><AlertCircle size={16} style={{ verticalAlign: 'middle', marginRight: 6 }} />{t(errorMessage)}</div>}
      {errorMessage === 'symptomIntakeScreen.activeVisit' && <button type="button" className="btn btn-secondary btn-block" style={{ marginTop: 12 }} onClick={() => navigate('/intake', { replace: true })}>{t('homeScreen.returnToVisit')}</button>}

      {visitType === 'REVISITING' && <div style={{ textAlign: 'center', marginTop: 18, borderTop: '1px solid var(--border-subtle)', paddingTop: 16 }}><p style={{ fontSize: '0.8rem', color: 'var(--slate-500)', marginBottom: 8 }}>{t('symptomIntakeScreen.noNew')}</p><button type="button" className="btn btn-secondary btn-block" disabled={isStructuring} onClick={handleSkipForRevisiting}><FastForward size={16} />{' '}{t('symptomIntakeScreen.skip')}</button></div>}
    </div>
  );
}
