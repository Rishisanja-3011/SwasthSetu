const mongoose = require('mongoose');

const consultationTurnSchema = new mongoose.Schema({
  encounter_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Encounter',
    required: true,
    index: true,
  },
  doctor_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Doctor',
    required: true,
  },
  patient_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Patient',
    required: true,
  },
  turn_number: {
    type: Number,
    required: true,
    min: 1,
  },
  speaker: {
    type: String,
    enum: ['DOCTOR', 'PATIENT'],
    required: true,
  },
  source_language: {
    type: String,
    required: true,
    trim: true,
    lowercase: true,
  },
  target_language: {
    type: String,
    required: true,
    trim: true,
    lowercase: true,
  },
  original_text: {
    type: String,
    required: true,
    trim: true,
  },
  translated_text: {
    type: String,
    required: true,
    trim: true,
  },
  transcription_confidence: {
    type: Number,
    min: 0,
    max: 1,
    default: 0,
  },
  translation_status: {
    type: String,
    enum: ['COMPLETED'],
    default: 'COMPLETED',
  },
  audio_deleted: {
    type: Boolean,
    default: true,
  },
  created_at: {
    type: Date,
    default: Date.now,
  },
});

consultationTurnSchema.index({ encounter_id: 1, turn_number: 1 }, { unique: true });

module.exports = mongoose.model('ConsultationTurn', consultationTurnSchema);
