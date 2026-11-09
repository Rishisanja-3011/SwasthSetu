const express = require('express');
const mongoose = require('mongoose');
const multer = require('multer');

const {
  Doctor,
  Patient,
  Encounter,
  SymptomIntake,
  ConsultationNote,
  DiagnosticOrder,
  DiagnosticReport,
  ReportFile,
  LabObservation,
  AuditEvent,
  Notification,
  ConsultationTurn,
  ConsultationSummary,
} = require('../models');
const { requireAuth, requireRole } = require('../middleware/requireAuth');
const { downloadOriginalPdf } = require('../services/reportFiles');
const {
  MAX_AUDIO_BYTES,
  ConsultationTranslationError,
  normalizeLanguage,
  translateConsultationAudio,
} = require('../services/consultationTranslationService');

const router = express.Router();

const consultationAudioUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_AUDIO_BYTES, files: 1, fields: 8, parts: 10 },
});

router.use(requireAuth, requireRole('DOCTOR'));

async function loadOwnedDoctor(req, res, next) {
  try {
    const doctor = await Doctor.findOne({ user_id: req.auth.sub });
    if (!doctor) {
      return res.status(404).json({ success: false, error: 'DOCTOR_PROFILE_NOT_FOUND' });
    }
    req.doctor = doctor;
    return next();
  } catch (error) {
    return next(error);
  }
}

router.use(loadOwnedDoctor);

function isValidObjectId(value) {
  return mongoose.isValidObjectId(value);
}

function publicDoctor(doctor, stats = {}) {
  return {
    id: doctor._id,
    _id: doctor._id,
    name: doctor.name,
    specialty: doctor.specialty,
    clinic_name: doctor.clinic_name,
    doctor_code: doctor.qr_code_id,
    qr_code_id: doctor.qr_code_id,
    ...stats,
  };
}

function lifecycleState(encounter) {
  if (encounter.status === 'CLOSED') return 'CONSULTATION_COMPLETED';
  if (encounter.queue_status === 'INTAKE_PENDING') return 'INTAKE_PENDING';
  if (encounter.queue_status === 'DOCTOR_REVIEWING') return 'DOCTOR_REVIEWING';
  if (encounter.queue_status === 'IN_CONSULTATION') return 'CONSULTATION_STARTED';
  if (encounter.queue_status === 'CALLED') return 'PLEASE_COME_IN';
  return 'WAITING';
}

function publicEncounter(encounter, queueNumber = encounter.queue_number) {
  const patient = encounter.patient_id;
  return {
    id: encounter._id,
    _id: encounter._id,
    patient_id: patient?._id || encounter.patient_id,
    doctor_id: encounter.doctor_id?._id || encounter.doctor_id,
    visit_type: encounter.visit_type,
    status: encounter.status,
    queue_status: encounter.queue_status,
    lifecycle_state: lifecycleState(encounter),
    queue_number: queueNumber,
    created_at: encounter.created_at,
    started_at: encounter.started_at,
    ended_at: encounter.ended_at,
  };
}

function publicIntake(intake) {
  if (!intake) return null;
  // A prepared but unconfirmed intake is visible only to its patient review
  // screen. It must never enter a doctor's queue or cockpit.
  if (intake.patient_confirmed !== true && !intake.confirmed_at) return null;
  const structuredData = intake.structured_data && typeof intake.structured_data === 'object'
    ? intake.structured_data
    : {};
  const clinicalIntake = structuredData.clinical_intake && typeof structuredData.clinical_intake === 'object'
    ? structuredData.clinical_intake
    : structuredData;
  const transcript = typeof intake.transcript === 'string' && intake.transcript.trim()
    ? intake.transcript
    : typeof structuredData.transcript === 'string'
      ? structuredData.transcript
      : structuredData.transcript?.text || '';
  const confidence = structuredData.confidence && typeof structuredData.confidence === 'object'
    ? structuredData.confidence.overall ?? intake.confidence
    : structuredData.confidence ?? intake.confidence;
  return {
    id: intake._id,
    _id: intake._id,
    encounter_id: intake.encounter_id,
    patient_id: intake.patient_id,
    input_mode: intake.input_mode,
    language: structuredData.language || structuredData.selected_language || intake.language || '',
    selected_language: structuredData.selected_language || intake.language || '',
    detected_language: structuredData.detected_language || intake.detected_language || '',
    language_match: structuredData.language_match ?? null,
    language_confidence: structuredData.language_confidence ?? intake.language_confidence ?? 0,
    transcription_source: structuredData.transcript?.source || intake.transcription_source || '',
    transcription_confidence: structuredData.confidence?.transcription ?? intake.transcription_confidence ?? 0,
    transcript,
    raw_transcript: transcript,
    chief_complaint: intake.chief_complaint || clinicalIntake.chief_complaint || '',
    duration: intake.duration || clinicalIntake.duration || '',
    symptoms: Array.isArray(intake.symptoms) && intake.symptoms.length > 0
      ? intake.symptoms
      : Array.isArray(clinicalIntake.symptoms) ? clinicalIntake.symptoms : [],
    negative_symptoms: Array.isArray(clinicalIntake.negative_symptoms) ? clinicalIntake.negative_symptoms : [],
    possible_symptom_categories: Array.isArray(clinicalIntake.possible_symptom_categories)
      ? clinicalIntake.possible_symptom_categories
      : [],
    allergies: Array.isArray(clinicalIntake.allergies) ? clinicalIntake.allergies : [],
    allergy_status: clinicalIntake.allergy_status || '',
    relevant_history: Array.isArray(clinicalIntake.relevant_history) ? clinicalIntake.relevant_history : [],
    medications: Array.isArray(clinicalIntake.medications) ? clinicalIntake.medications : [],
    urgency: clinicalIntake.urgency || '',
    extraction_status: structuredData.extraction_status || intake.extraction_status || '',
    session_created_at: intake.created_at,
    structured_data: intake.structured_data,
    confidence,
    provenance: structuredData.provenance || intake.provenance,
    patient_confirmed: intake.patient_confirmed === true || Boolean(intake.confirmed_at),
    patient_confirmed_at: intake.patient_confirmed_at || intake.confirmed_at,
    pipeline_version: structuredData.pipeline_version || intake.pipeline_version || '',
    confirmed_at: intake.confirmed_at,
    audio_deleted: intake.audio_deleted,
    created_at: intake.created_at,
  };
}

async function ownedEncounter(req, res) {
  if (!isValidObjectId(req.params.encounterId)) {
    res.status(404).json({ success: false, error: 'ENCOUNTER_NOT_FOUND' });
    return null;
  }

  const encounter = await Encounter.findOne({
    _id: req.params.encounterId,
    doctor_id: req.doctor._id,
  })
    .populate('patient_id')
    .populate('doctor_id');

  if (!encounter) {
    res.status(404).json({ success: false, error: 'ENCOUNTER_NOT_FOUND' });
    return null;
  }
  return encounter;
}

async function audit(req, encounter, action, outcome = 'SUCCESS', details = {}) {
  await AuditEvent.create({
    actor_type: 'DOCTOR',
    actor_id: req.doctor._id.toString(),
    action,
    resource_type: 'Encounter',
    resource_id: encounter._id.toString(),
    patient_id: encounter.patient_id?._id || encounter.patient_id,
    outcome,
    details,
  });
}

function consultationStarted(encounter) {
  return Boolean(
    encounter.started_at
      && ['CALLED', 'IN_CONSULTATION'].includes(encounter.queue_status),
  );
}

function publicTurn(turn) {
  return {
    id: turn._id,
    _id: turn._id,
    encounter_id: turn.encounter_id,
    turn_number: turn.turn_number,
    speaker: turn.speaker,
    source_language: turn.source_language,
    target_language: turn.target_language,
    original_text: turn.original_text,
    translated_text: turn.translated_text,
    transcription_confidence: turn.transcription_confidence,
    translation_status: turn.translation_status,
    audio_deleted: true,
    created_at: turn.created_at,
  };
}

function publicSummary(summary) {
  if (!summary) return null;
  return {
    id: summary._id,
    _id: summary._id,
    encounter_id: summary.encounter_id,
    status: summary.status,
    summary_text: summary.summary_text,
    sections: summary.sections || {},
    version: summary.version,
    confirmed_at: summary.confirmed_at,
    created_at: summary.created_at,
    updated_at: summary.updated_at,
  };
}

function listValue(value) {
  if (Array.isArray(value)) return value.filter(Boolean).map(String);
  if (value === undefined || value === null || String(value).trim() === '') return [];
  return [String(value).trim()];
}

function buildConsultationSummary({ intake, turns, notesText }) {
  const intakeData = publicIntake(intake) || {};
  const conversation = turns.map((turn) => ({
    speaker: turn.speaker,
    original_text: turn.original_text,
    translated_text: turn.translated_text,
    source_language: turn.source_language,
    target_language: turn.target_language,
    created_at: turn.created_at,
  }));
  const lines = ['UNIFIED CONSULTATION SUMMARY', '', 'Original patient intake:'];
  const isSkippedIntake = intakeData.input_mode === 'SKIPPED' || intakeData.extraction_status === 'SKIPPED';
  const hasIntakeContent = Boolean(
    intakeData.chief_complaint ||
    (Array.isArray(intakeData.symptoms) && intakeData.symptoms.length > 0) ||
    intakeData.raw_transcript ||
    intakeData.transcript
  );

  if (isSkippedIntake || !hasIntakeContent) {
    lines.push('Pre-consultation intake was skipped by returning patient for this follow-up consultation.');
  } else {
    const intakeFields = [
      ['Chief complaint', intakeData.chief_complaint],
      ['Duration', intakeData.duration],
      ['Symptoms', listValue(intakeData.symptoms).join(', ')],
      ['Negative symptoms', listValue(intakeData.negative_symptoms).join(', ')],
      ['Allergies', listValue(intakeData.allergies).join(', ') || intakeData.allergy_status],
      ['Relevant history', listValue(intakeData.relevant_history).join(', ')],
      ['Medications', listValue(intakeData.medications).join(', ')],
    ];
    intakeFields.forEach(([label, value]) => {
      lines.push(`${label}: ${value || 'Not available'}`);
    });
  }

  lines.push('', 'Verified consultation conversation:');
  if (conversation.length === 0) {
    lines.push('No multilingual consultation turns recorded.');
  } else {
    conversation.forEach((turn, index) => {
      // When speaker is DOCTOR: turn.original_text is what the doctor spoke in doctor's language.
      // When speaker is PATIENT: turn.translated_text is what was translated into doctor's language.
      const doctorLanguageText = turn.speaker === 'DOCTOR' ? (turn.original_text || turn.translated_text) : (turn.translated_text || turn.original_text);
      lines.push(`${index + 1}. ${turn.speaker}: ${doctorLanguageText}`);
    });
  }
  lines.push('', 'Doctor-entered clinical notes:', notesText?.trim() || 'Not provided.');

  return {
    summary_text: lines.join('\n'),
    sections: {
      original_intake: {
        transcript: intakeData.raw_transcript || intakeData.transcript || '',
        chief_complaint: intakeData.chief_complaint || '',
        duration: intakeData.duration || '',
        symptoms: listValue(intakeData.symptoms),
        negative_symptoms: listValue(intakeData.negative_symptoms),
        allergies: listValue(intakeData.allergies),
        relevant_history: listValue(intakeData.relevant_history),
        medications: listValue(intakeData.medications),
      },
      consultation_turns: conversation,
      doctor_notes: notesText?.trim() || '',
      generated_by: 'DETERMINISTIC_CONSULTATION_COMBINER',
    },
  };
}

router.get('/list', async (req, res) => {
  return res.json({ success: true, doctors: [publicDoctor(req.doctor)] });
});

router.get('/profile/:doctorId', async (req, res) => {
  try {
    if (String(req.params.doctorId) !== String(req.doctor._id)) {
      return res.status(403).json({ success: false, error: 'DOCTOR_OWNERSHIP_REQUIRED' });
    }

    const [waitingCount, completedToday] = await Promise.all([
      Encounter.countDocuments({
        doctor_id: req.doctor._id,
        status: 'OPEN',
        queue_status: { $in: ['WAITING', 'DOCTOR_REVIEWING', 'CALLED', 'IN_CONSULTATION'] },
      }),
      Encounter.countDocuments({
        doctor_id: req.doctor._id,
        status: 'CLOSED',
        ended_at: { $gte: new Date(new Date().setHours(0, 0, 0, 0)) },
      }),
    ]);

    return res.json({
      success: true,
      doctor: publicDoctor(req.doctor, { waiting_count: waitingCount, completed_today: completedToday }),
    });
  } catch (error) {
    console.error('Doctor profile error:', error);
    return res.status(500).json({ success: false, error: 'DOCTOR_PROFILE_FAILED' });
  }
});

router.get('/queue/:doctorId', async (req, res) => {
  try {
    if (String(req.params.doctorId) !== String(req.doctor._id)) {
      return res.status(403).json({ success: false, error: 'DOCTOR_OWNERSHIP_REQUIRED' });
    }

    const encounters = await Encounter.find({
      doctor_id: req.doctor._id,
      status: 'OPEN',
      queue_status: { $in: ['WAITING', 'DOCTOR_REVIEWING', 'CALLED', 'IN_CONSULTATION'] },
    })
      .populate('patient_id')
      .sort({ created_at: 1 });

    const queue = await Promise.all(encounters.map(async (encounter, index) => {
      const intake = await SymptomIntake.findOne({ encounter_id: encounter._id });
      const publicIntakeData = publicIntake(intake);
      const patient = encounter.patient_id;
      return {
        ...publicEncounter(encounter, index + 1),
        encounter_id: encounter._id,
        token_number: `#${index + 1}`,
        patient_id: patient?._id,
        patient_name: patient?.name || 'Unknown Patient',
        patient_identifier: patient?.patient_identifier || 'PT-UNKNOWN',
        age: patient?.age,
        gender: patient?.gender,
        has_intake: Boolean(publicIntakeData),
        chief_complaint: publicIntakeData?.chief_complaint || 'Intake pending',
        duration: publicIntakeData?.duration || '',
        symptoms: publicIntakeData?.symptoms || [],
        intake: publicIntakeData,
      };
    }));

    return res.json({
      success: true,
      doctor_code: req.doctor.qr_code_id,
      doctor_name: req.doctor.name,
      queue,
      total_waiting: queue.length,
    });
  } catch (error) {
    console.error('Doctor queue error:', error);
    return res.status(500).json({ success: false, error: 'DOCTOR_QUEUE_FAILED' });
  }
});

router.post('/encounter/:encounterId/review', async (req, res) => {
  try {
    const encounter = await ownedEncounter(req, res);
    if (!encounter) return undefined;
    if (encounter.status === 'CLOSED') {
      return res.status(403).json({ success: false, error: 'BOUNDED_ACCESS_EXPIRED' });
    }
    if (encounter.queue_status === 'WAITING') {
      encounter.queue_status = 'DOCTOR_REVIEWING';
      await encounter.save();
      await audit(req, encounter, 'DOCTOR_REVIEW_SYMPTOMS');
    }

    return res.json({ success: true, encounter: publicEncounter(encounter) });
  } catch (error) {
    console.error('Doctor review error:', error);
    return res.status(500).json({ success: false, error: 'DOCTOR_REVIEW_FAILED' });
  }
});

router.get('/encounter/:encounterId/cockpit', async (req, res) => {
  try {
    const encounter = await ownedEncounter(req, res);
    if (!encounter) return undefined;
    if (encounter.queue_status === 'INTAKE_PENDING') {
      return res.status(409).json({ success: false, error: 'INTAKE_NOT_CONFIRMED' });
    }
    if (encounter.status === 'CLOSED') {
      await audit(req, encounter, 'HISTORICAL_ACCESS_DENIED_CLOSED_ENCOUNTER', 'DENIED', {
        reason: 'Closed encounters cannot be queried by doctors.',
      });
      return res.status(403).json({
        success: false,
        error: 'BOUNDED_ACCESS_EXPIRED',
        status: 'CLOSED',
        ended_at: encounter.ended_at,
      });
    }

    const [intake, currentNote, currentOrders, currentTurns, currentSummary, priorNotes, priorEncounters, reports] = await Promise.all([
      SymptomIntake.findOne({ encounter_id: encounter._id }),
      ConsultationNote.findOne({ encounter_id: encounter._id }),
      DiagnosticOrder.find({ encounter_id: encounter._id }).sort({ created_at: -1 }),
      ConsultationTurn.find({ encounter_id: encounter._id }).sort({ turn_number: 1 }),
      ConsultationSummary.findOne({ encounter_id: encounter._id }),
      encounter.visit_type === 'REVISITING'
        ? ConsultationNote.find({
          doctor_id: req.doctor._id,
          patient_id: encounter.patient_id._id,
          encounter_id: { $ne: encounter._id },
        }).sort({ created_at: -1 })
        : [],
      encounter.visit_type === 'REVISITING'
        ? Encounter.find({
          doctor_id: req.doctor._id,
          patient_id: encounter.patient_id._id,
          _id: { $ne: encounter._id },
        }).select('_id visit_type status queue_status created_at started_at ended_at').sort({ created_at: -1 })
        : [],
      encounter.visit_type === 'REVISITING'
        ? DiagnosticReport.find({ patient_id: encounter.patient_id._id, status: 'PUBLISHED' })
          .populate('laboratory_id')
          .sort({ published_at: -1 })
        : [],
    ]);

    const publishedReports = await Promise.all(reports.map(async (report) => ({
      id: report._id,
      _id: report._id,
      test_type: report.test_type,
      laboratory_name: report.laboratory_id?.name || 'Registered Laboratory',
      laboratory_code: report.laboratory_id?.qr_code_id || null,
      published_at: report.published_at,
      original_file_name: report.original_file_name,
      observations: await LabObservation.find({ report_id: report._id }),
    })));

    const priorIntakeDocuments = priorEncounters.length > 0
      ? await SymptomIntake.find({ encounter_id: { $in: priorEncounters.map((item) => item._id) } })
      : [];
    const priorSummaryDocuments = priorEncounters.length > 0
      ? await ConsultationSummary.find({
        encounter_id: { $in: priorEncounters.map((item) => item._id) },
        status: 'CONFIRMED',
      }).sort({ confirmed_at: -1 })
      : [];
    const priorIntakesByEncounter = new Map(
      priorIntakeDocuments.map((item) => [String(item.encounter_id), item]),
    );
    const priorIntakes = priorEncounters.map((priorEncounter) => ({
      encounter_id: priorEncounter._id,
      visit_type: priorEncounter.visit_type,
      status: priorEncounter.status,
      queue_status: priorEncounter.queue_status,
      created_at: priorEncounter.created_at,
      intake: publicIntake(priorIntakesByEncounter.get(String(priorEncounter._id))),
      summary: publicSummary(priorSummaryDocuments.find((item) => String(item.encounter_id) === String(priorEncounter._id))),
    }));

    await audit(req, encounter, 'DOCTOR_OPENED_CLINICAL_COCKPIT', 'SUCCESS', {
      visit_type: encounter.visit_type,
      prior_notes_count: priorNotes.length,
      reports_count: publishedReports.length,
    });

    return res.json({
      success: true,
      encounter: publicEncounter(encounter),
      patient: {
        id: encounter.patient_id._id,
        _id: encounter.patient_id._id,
        name: encounter.patient_id.name,
        patient_identifier: encounter.patient_id.patient_identifier,
        age: encounter.patient_id.age,
        date_of_birth: encounter.patient_id.date_of_birth,
        gender: encounter.patient_id.gender,
        phone: encounter.patient_id.phone,
      },
      intake: publicIntake(intake),
      current_note: currentNote?.notes_text || '',
      current_orders: currentOrders,
      conversation_turns: currentTurns.map(publicTurn),
      consultation_summary: publicSummary(currentSummary),
      prior_notes: priorNotes,
      prior_intakes: priorIntakes,
      published_reports: publishedReports,
    });
  } catch (error) {
    console.error('Doctor cockpit error:', error);
    return res.status(500).json({ success: false, error: 'DOCTOR_COCKPIT_FAILED' });
  }
});

router.get('/encounter/:encounterId/reports/:reportId/original', async (req, res) => {
  try {
    const encounter = await ownedEncounter(req, res);
    if (!encounter) return undefined;
    if (encounter.status === 'CLOSED') {
      await audit(req, encounter, 'HISTORICAL_REPORT_ACCESS_DENIED_CLOSED_ENCOUNTER', 'DENIED', {
        report_id: req.params.reportId,
      });
      return res.status(403).json({
        success: false,
        error: 'BOUNDED_ACCESS_EXPIRED',
        status: 'CLOSED',
        ended_at: encounter.ended_at,
      });
    }
    if (encounter.visit_type !== 'REVISITING') {
      return res.status(403).json({ success: false, error: 'REVISITING_CONSULTATION_REQUIRED' });
    }
    if (encounter.queue_status === 'INTAKE_PENDING') {
      return res.status(409).json({ success: false, error: 'INTAKE_NOT_CONFIRMED' });
    }
    if (!isValidObjectId(req.params.reportId)) {
      return res.status(404).json({ success: false, error: 'PUBLISHED_REPORT_NOT_FOUND' });
    }

    const report = await DiagnosticReport.findOne({
      _id: req.params.reportId,
      patient_id: encounter.patient_id._id,
      status: 'PUBLISHED',
    });
    if (!report || !report.diagnostic_order_id) {
      return res.status(404).json({ success: false, error: 'PUBLISHED_REPORT_NOT_FOUND' });
    }

    // A report is usable here only when its diagnostic order belongs to this
    // doctor and patient. If the order points at an encounter, that encounter
    // must also belong to the same doctor and patient; this prevents a doctor
    // from guessing a report id from another patient's history.
    const order = await DiagnosticOrder.findOne({
      _id: report.diagnostic_order_id,
      patient_id: encounter.patient_id._id,
      doctor_id: req.doctor._id,
    });
    if (!order) return res.status(404).json({ success: false, error: 'PUBLISHED_REPORT_NOT_FOUND' });
    if (order.encounter_id) {
      const sourceEncounter = await Encounter.findOne({
        _id: order.encounter_id,
        patient_id: encounter.patient_id._id,
        doctor_id: req.doctor._id,
      }).select('_id');
      if (!sourceEncounter) return res.status(404).json({ success: false, error: 'PUBLISHED_REPORT_NOT_FOUND' });
    }

    const originalFile = await ReportFile.findOne({ report_id: report._id });
    if (!originalFile) return res.status(404).json({ success: false, error: 'ORIGINAL_REPORT_FILE_NOT_FOUND' });

    await AuditEvent.create({
      actor_type: 'DOCTOR',
      actor_id: req.doctor._id.toString(),
      action: 'DOCTOR_DOWNLOADED_PUBLISHED_REPORT_ORIGINAL',
      resource_type: 'DiagnosticReport',
      resource_id: report._id.toString(),
      patient_id: encounter.patient_id._id,
      outcome: 'SUCCESS',
      details: {
        encounter_id: encounter._id.toString(),
        diagnostic_order_id: order._id.toString(),
        visit_type: encounter.visit_type,
      },
    });

    return downloadOriginalPdf(res, originalFile);
  } catch (error) {
    console.error('Doctor original report download error:', error);
    return res.status(500).json({ success: false, error: 'ORIGINAL_REPORT_DOWNLOAD_FAILED' });
  }
});

router.post('/encounter/:encounterId/start', async (req, res) => {
  try {
    const encounter = await ownedEncounter(req, res);
    if (!encounter) return undefined;
    if (encounter.status === 'CLOSED') {
      return res.status(403).json({ success: false, error: 'BOUNDED_ACCESS_EXPIRED' });
    }
    if (!['WAITING', 'DOCTOR_REVIEWING', 'CALLED'].includes(encounter.queue_status)) {
      return res.status(409).json({ success: false, error: 'INVALID_QUEUE_TRANSITION' });
    }

    encounter.queue_status = 'CALLED';
    encounter.started_at = encounter.started_at || new Date();
    await encounter.save();
    await audit(req, encounter, 'CONSULTATION_STARTED_PATIENT_CALLED', 'SUCCESS', {
      queue_status: encounter.queue_status,
      started_at: encounter.started_at,
    });

    return res.json({ success: true, encounter: publicEncounter(encounter) });
  } catch (error) {
    console.error('Doctor start consultation error:', error);
    return res.status(500).json({ success: false, error: 'DOCTOR_START_FAILED' });
  }
});

router.post('/encounter/:encounterId/notes', async (req, res) => {
  try {
    const encounter = await ownedEncounter(req, res);
    if (!encounter) return undefined;
    if (encounter.status === 'CLOSED') {
      return res.status(403).json({ success: false, error: 'BOUNDED_ACCESS_EXPIRED' });
    }
    if (!consultationStarted(encounter)) {
      return res.status(403).json({ success: false, error: 'CONSULTATION_NOT_STARTED' });
    }
    const notesText = typeof req.body.notes_text === 'string' ? req.body.notes_text.trim() : '';
    if (!notesText) return res.status(400).json({ success: false, error: 'NOTES_TEXT_REQUIRED' });

    const note = await ConsultationNote.findOneAndUpdate(
      { encounter_id: encounter._id },
      {
        encounter_id: encounter._id,
        doctor_id: req.doctor._id,
        patient_id: encounter.patient_id._id,
        notes_text: notesText,
      },
      { new: true, upsert: true, setDefaultsOnInsert: true },
    );
    await audit(req, encounter, 'CONSULTATION_NOTE_SAVED', 'SUCCESS', {
      resource_type: 'ConsultationNote',
      resource_id: note._id.toString(),
      provenance: 'DOCTOR_ENTERED',
    });

    return res.json({
      success: true,
      note: {
        id: note._id,
        encounter_id: note.encounter_id,
        notes_text: note.notes_text,
        provenance: 'DOCTOR_ENTERED',
        created_at: note.created_at,
      },
    });
  } catch (error) {
    console.error('Doctor notes error:', error);
    return res.status(500).json({ success: false, error: 'DOCTOR_NOTES_FAILED' });
  }
});

router.post('/encounter/:encounterId/consultation-turn', (req, res, next) => {
  consultationAudioUpload.single('audio')(req, res, (error) => {
    if (!error) return next();
    if (error.code === 'LIMIT_FILE_SIZE') {
      return res.status(413).json({ success: false, error: 'CONSULTATION_AUDIO_TOO_LARGE' });
    }
    return res.status(400).json({ success: false, error: 'INVALID_CONSULTATION_AUDIO' });
  });
}, async (req, res) => {
  try {
    const encounter = await ownedEncounter(req, res);
    if (!encounter) return undefined;
    if (encounter.status === 'CLOSED') {
      return res.status(403).json({ success: false, error: 'BOUNDED_ACCESS_EXPIRED' });
    }
    if (!consultationStarted(encounter)) {
      return res.status(403).json({ success: false, error: 'CONSULTATION_NOT_STARTED' });
    }

    const speaker = String(req.body.speaker || '').trim().toUpperCase();
    if (!['DOCTOR', 'PATIENT'].includes(speaker)) {
      return res.status(400).json({ success: false, error: 'CONSULTATION_SPEAKER_REQUIRED' });
    }
    const sourceLanguage = normalizeLanguage(req.body.source_language);
    const targetLanguage = normalizeLanguage(req.body.target_language);
    if (!sourceLanguage || !targetLanguage) {
      return res.status(400).json({ success: false, error: 'CONSULTATION_LANGUAGE_UNSUPPORTED' });
    }
    if (!req.file) {
      return res.status(400).json({ success: false, error: 'CONSULTATION_AUDIO_REQUIRED' });
    }

    const result = await translateConsultationAudio({
      audioBuffer: req.file.buffer,
      mimeType: req.file.mimetype,
      sourceLanguage,
      targetLanguage,
    });
    const previousTurn = await ConsultationTurn.findOne({ encounter_id: encounter._id })
      .sort({ turn_number: -1 })
      .select('turn_number');
    const turn = await ConsultationTurn.create({
      encounter_id: encounter._id,
      doctor_id: req.doctor._id,
      patient_id: encounter.patient_id._id,
      turn_number: (previousTurn?.turn_number || 0) + 1,
      speaker,
      source_language: result.source_language,
      target_language: result.target_language,
      original_text: result.original_text,
      translated_text: result.translated_text,
      transcription_confidence: result.transcription_confidence,
      translation_status: 'COMPLETED',
      audio_deleted: true,
    });
    await audit(req, encounter, 'MULTILINGUAL_CONSULTATION_TURN_RECORDED', 'SUCCESS', {
      turn_id: String(turn._id),
      turn_number: turn.turn_number,
      speaker,
      source_language: result.source_language,
      target_language: result.target_language,
      audio_retained: false,
    });

    return res.status(201).json({
      success: true,
      turn: publicTurn(turn),
      audio_content: result.audio_content,
      audio_content_type: result.audio_content_type,
    });
  } catch (error) {
    if (error instanceof ConsultationTranslationError) {
      return res.status(error.code === 'CONSULTATION_TRANSLATION_UNAVAILABLE' ? 503 : 422).json({
        success: false,
        error: error.code,
        message: error.message,
      });
    }
    console.error('Consultation translation turn error:', error);
    return res.status(500).json({ success: false, error: 'CONSULTATION_TURN_FAILED' });
  }
});

router.post('/encounter/:encounterId/consultation-summary/prepare', async (req, res) => {
  try {
    const encounter = await ownedEncounter(req, res);
    if (!encounter) return undefined;
    if (encounter.status === 'CLOSED') return res.status(403).json({ success: false, error: 'BOUNDED_ACCESS_EXPIRED' });
    if (!consultationStarted(encounter)) return res.status(403).json({ success: false, error: 'CONSULTATION_NOT_STARTED' });

    const [intake, turns, note] = await Promise.all([
      SymptomIntake.findOne({ encounter_id: encounter._id }),
      ConsultationTurn.find({ encounter_id: encounter._id }).sort({ turn_number: 1 }),
      ConsultationNote.findOne({ encounter_id: encounter._id }),
    ]);
    const draft = buildConsultationSummary({ intake, turns, notesText: note?.notes_text || '' });
    const summary = await ConsultationSummary.findOneAndUpdate(
      { encounter_id: encounter._id, doctor_id: req.doctor._id, patient_id: encounter.patient_id._id },
      {
        $set: {
          status: 'DRAFT',
          summary_text: draft.summary_text,
          sections: draft.sections,
          confirmed_at: null,
          updated_at: new Date(),
        },
        $setOnInsert: {
          encounter_id: encounter._id,
          doctor_id: req.doctor._id,
          patient_id: encounter.patient_id._id,
          version: 1,
        },
      },
      { new: true, upsert: true, setDefaultsOnInsert: true },
    );
    return res.json({ success: true, summary: publicSummary(summary) });
  } catch (error) {
    console.error('Consultation summary preparation error:', error);
    return res.status(500).json({ success: false, error: 'CONSULTATION_SUMMARY_PREPARE_FAILED' });
  }
});

router.post('/encounter/:encounterId/consultation-summary/confirm', async (req, res) => {
  try {
    const encounter = await ownedEncounter(req, res);
    if (!encounter) return undefined;
    if (encounter.status === 'CLOSED') return res.status(403).json({ success: false, error: 'BOUNDED_ACCESS_EXPIRED' });
    if (!consultationStarted(encounter)) return res.status(403).json({ success: false, error: 'CONSULTATION_NOT_STARTED' });
    const summaryText = typeof req.body.summary_text === 'string' ? req.body.summary_text.trim() : '';
    if (!summaryText) return res.status(400).json({ success: false, error: 'CONSULTATION_SUMMARY_REQUIRED' });
    if (summaryText.length > 30000) return res.status(413).json({ success: false, error: 'CONSULTATION_SUMMARY_TOO_LARGE' });

    const summary = await ConsultationSummary.findOne({
      encounter_id: encounter._id,
      doctor_id: req.doctor._id,
      patient_id: encounter.patient_id._id,
    });
    if (!summary) return res.status(409).json({ success: false, error: 'CONSULTATION_SUMMARY_PREPARE_REQUIRED' });
    summary.status = 'CONFIRMED';
    summary.summary_text = summaryText;
    summary.sections = { ...(summary.sections || {}), doctor_reviewed: true };
    summary.confirmed_at = new Date();
    summary.version = (summary.version || 0) + 1;
    await summary.save();
    await audit(req, encounter, 'CONSULTATION_SUMMARY_CONFIRMED', 'SUCCESS', {
      summary_id: String(summary._id),
      version: summary.version,
    });
    return res.json({ success: true, summary: publicSummary(summary) });
  } catch (error) {
    console.error('Consultation summary confirmation error:', error);
    return res.status(500).json({ success: false, error: 'CONSULTATION_SUMMARY_CONFIRM_FAILED' });
  }
});

router.post('/encounter/:encounterId/order-diagnostic', async (req, res) => {
  try {
    const encounter = await ownedEncounter(req, res);
    if (!encounter) return undefined;
    if (encounter.status === 'CLOSED') {
      return res.status(403).json({ success: false, error: 'BOUNDED_ACCESS_EXPIRED' });
    }
    if (!consultationStarted(encounter)) {
      return res.status(403).json({ success: false, error: 'CONSULTATION_NOT_STARTED' });
    }

    const testType = typeof req.body.test_type === 'string' && req.body.test_type.trim()
      ? req.body.test_type.trim().toUpperCase()
      : 'CBC';
    const clinicalNotes = typeof req.body.clinical_notes === 'string'
      ? req.body.clinical_notes.trim()
      : '';
    let order;
    await mongoose.connection.transaction(async (session) => {
      [order] = await DiagnosticOrder.create([{
      encounter_id: encounter._id,
      patient_id: encounter.patient_id._id,
      doctor_id: req.doctor._id,
      test_type: testType,
      clinical_notes: clinicalNotes || 'Routine diagnostic evaluation',
      status: 'ORDERED',
      }], { session, ordered: true });
      await Notification.create([{
      // Diagnostic-order updates are patient-facing; doctors use the live queue.
      doctor_id: null,
      encounter_id: encounter._id,
      patient_id: encounter.patient_id._id,
      type: 'DIAGNOSTIC_ORDER_CREATED',
      title: 'Diagnostic test ordered',
      message: `${req.doctor.name} ordered ${order.test_type} for this consultation. You can take this order to a registered laboratory.`,
      visit_type: encounter.visit_type,
      diagnostic_order_id: order._id,
      }], { session, ordered: true });
      await AuditEvent.create([{
        actor_type: 'DOCTOR', actor_id: String(req.doctor._id),
        action: 'DIAGNOSTIC_ORDER_CREATED', resource_type: 'DiagnosticOrder',
        resource_id: String(order._id), patient_id: encounter.patient_id._id,
        outcome: 'SUCCESS', details: { encounter_id: String(encounter._id), test_type: order.test_type },
      }], { session, ordered: true });
    });

    return res.status(201).json({ success: true, order });
  } catch (error) {
    console.error('Doctor diagnostic order error:', error);
    return res.status(500).json({ success: false, error: 'DOCTOR_ORDER_FAILED' });
  }
});

router.post('/encounter/:encounterId/end', async (req, res) => {
  try {
    const encounter = await ownedEncounter(req, res);
    if (!encounter) return undefined;
    if (encounter.status === 'CLOSED') {
      return res.status(400).json({ success: false, error: 'ENCOUNTER_ALREADY_CLOSED' });
    }

    const confirmedSummary = await ConsultationSummary.findOne({
      encounter_id: encounter._id,
      doctor_id: req.doctor._id,
      patient_id: encounter.patient_id._id,
      status: 'CONFIRMED',
    });
    if (!confirmedSummary) {
      return res.status(409).json({
        success: false,
        error: 'CONSULTATION_SUMMARY_CONFIRMATION_REQUIRED',
      });
    }

    encounter.status = 'CLOSED';
    encounter.ended_at = new Date();
    await encounter.save();
    await SymptomIntake.updateMany(
      { encounter_id: encounter._id },
      { $set: { audio_deleted: true } },
    );
    await ConsultationTurn.updateMany(
      { encounter_id: encounter._id },
      { $set: { audio_deleted: true } },
    );
    await audit(req, encounter, 'CONSULTATION_ENDED_BOUNDED_ACCESS_TERMINATED', 'SUCCESS', {
      ended_at: encounter.ended_at,
      raw_audio_deleted: true,
      retained: ['transcript', 'structured_intake', 'consultation_turns', 'confirmed_consultation_summary', 'consultation_notes', 'audit_ledger'],
    });

    return res.json({ success: true, encounter: publicEncounter(encounter) });
  } catch (error) {
    console.error('Doctor end consultation error:', error);
    return res.status(500).json({ success: false, error: 'DOCTOR_END_FAILED' });
  }
});

module.exports = router;
