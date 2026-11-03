const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const express = require('express');

const models = require('../src/models');
const doctorRouter = require('../src/routes/doctorRoutes');
const { issueToken } = require('../src/security/tokens');
const {
  ConsultationTranslationError,
  normalizeLanguage,
  translateConsultationAudio,
} = require('../src/services/consultationTranslationService');

const USER_ID = '000000000000000000000901';
const DOCTOR_ID = '000000000000000000000902';
const PATIENT_ID = '000000000000000000000903';
const ENCOUNTER_ID = '000000000000000000000904';

function query(value) {
  const result = {
    populate() { return result; },
    then(resolve, reject) { return Promise.resolve(value).then(resolve, reject); },
  };
  return result;
}

function request(server, method, pathname, body = {}) {
  return new Promise((resolve, reject) => {
    const payload = JSON.stringify(body);
    const req = http.request({
      host: '127.0.0.1',
      port: server.address().port,
      method,
      path: pathname,
      headers: {
        authorization: `Bearer ${issueToken({ subject: USER_ID, role: 'DOCTOR' })}`,
        'content-type': 'application/json',
        'content-length': Buffer.byteLength(payload),
      },
    }, (res) => {
      const chunks = [];
      res.on('data', (chunk) => chunks.push(chunk));
      res.on('end', () => resolve({ status: res.statusCode, body: JSON.parse(Buffer.concat(chunks).toString('utf8')) }));
    });
    req.on('error', reject);
    req.end(payload);
  });
}

function startServer(t) {
  const app = express();
  app.use(express.json());
  app.use('/api/doctor', doctorRouter);
  const server = app.listen(0, '127.0.0.1');
  t.after(() => new Promise((resolve) => server.close(resolve)));
  return new Promise((resolve) => server.once('listening', () => resolve(server)));
}

test('doctor notes and report orders are rejected until consultation starts', async (t) => {
  const state = {
    encounter: {
      _id: ENCOUNTER_ID,
      patient_id: { _id: PATIENT_ID, name: 'Patient' },
      doctor_id: { _id: DOCTOR_ID },
      status: 'OPEN',
      queue_status: 'DOCTOR_REVIEWING',
      started_at: null,
      visit_type: 'NEW',
    },
    noteWrites: 0,
    orderWrites: 0,
  };

  t.mock.method(models.Doctor, 'findOne', async () => ({ _id: DOCTOR_ID, user_id: USER_ID, name: 'Dr. Guard' }));
  t.mock.method(models.Encounter, 'findOne', () => query(state.encounter));
  t.mock.method(models.ConsultationNote, 'findOneAndUpdate', async () => {
    state.noteWrites += 1;
    return { _id: 'note', notes_text: 'saved', encounter_id: ENCOUNTER_ID };
  });
  t.mock.method(models.DiagnosticOrder, 'create', async () => {
    state.orderWrites += 1;
    return [{ _id: 'order' }];
  });
  t.mock.method(models.AuditEvent, 'create', async () => undefined);

  const server = await startServer(t);
  const notes = await request(server, 'POST', `/api/doctor/encounter/${ENCOUNTER_ID}/notes`, { notes_text: 'before start' });
  const order = await request(server, 'POST', `/api/doctor/encounter/${ENCOUNTER_ID}/order-diagnostic`, { test_type: 'CBC' });

  assert.equal(notes.status, 403);
  assert.equal(notes.body.error, 'CONSULTATION_NOT_STARTED');
  assert.equal(order.status, 403);
  assert.equal(order.body.error, 'CONSULTATION_NOT_STARTED');
  assert.equal(state.noteWrites, 0);
  assert.equal(state.orderWrites, 0);

  state.encounter.queue_status = 'CALLED';
  state.encounter.started_at = new Date();
  const afterStart = await request(server, 'POST', `/api/doctor/encounter/${ENCOUNTER_ID}/notes`, { notes_text: 'during consultation' });
  assert.equal(afterStart.status, 200);
  assert.equal(state.noteWrites, 1);
});

test('patient-initiated grant fields and cancellation notification fields are valid', () => {
  const grant = new models.LabAccessGrant({
    patient_id: PATIENT_ID,
    laboratory_id: DOCTOR_ID,
    request_source: 'PATIENT_INITIATED',
    requested_test_type: 'HEMOGLOBIN',
    status: 'CANCELLED',
    cancellation_reason: 'Sample collection is unavailable today.',
    cancelled_at: new Date(),
  });
  assert.equal(grant.validateSync(), undefined);

  const notification = new models.Notification({
    patient_id: PATIENT_ID,
    type: 'REPORT_REQUEST_CANCELLED',
    title: 'Hemoglobin report request cancelled',
    message: 'The laboratory cancelled the request.',
    cancellation_reason: grant.cancellation_reason,
    lab_access_grant_id: grant._id,
  });
  assert.equal(notification.validateSync(), undefined);
});

test('consultation turns and summaries preserve transcript provenance without raw audio', async () => {
  const turn = new models.ConsultationTurn({
    encounter_id: ENCOUNTER_ID,
    doctor_id: DOCTOR_ID,
    patient_id: PATIENT_ID,
    turn_number: 1,
    speaker: 'PATIENT',
    source_language: 'hi',
    target_language: 'en',
    original_text: 'तीन दिन से बुखार है',
    translated_text: 'Fever for three days',
  });
  assert.equal(turn.validateSync(), undefined);
  assert.equal(turn.audio_deleted, true);

  const summary = new models.ConsultationSummary({
    encounter_id: ENCOUNTER_ID,
    doctor_id: DOCTOR_ID,
    patient_id: PATIENT_ID,
    summary_text: 'Unified consultation summary',
    sections: { consultation_turns: [{ turn_id: turn._id }] },
  });
  assert.equal(summary.validateSync(), undefined);
  assert.equal(normalizeLanguage('hi-IN'), 'hi');
  assert.equal(normalizeLanguage('xx'), null);

  await assert.rejects(
    () => translateConsultationAudio({
      audioBuffer: Buffer.from('audio'),
      mimeType: 'audio/webm',
      sourceLanguage: 'hi',
      targetLanguage: 'en',
    }),
    (error) => error instanceof ConsultationTranslationError
      && error.code === 'CONSULTATION_TRANSLATION_UNAVAILABLE',
  );
});
