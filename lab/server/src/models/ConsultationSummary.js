const mongoose = require('mongoose');

const consultationSummarySchema = new mongoose.Schema({
  encounter_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Encounter',
    required: true,
    unique: true,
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
  status: {
    type: String,
    enum: ['DRAFT', 'CONFIRMED'],
    default: 'DRAFT',
    index: true,
  },
  summary_text: {
    type: String,
    required: true,
    trim: true,
  },
  sections: {
    type: mongoose.Schema.Types.Mixed,
    default: {},
  },
  version: {
    type: Number,
    default: 1,
    min: 1,
  },
  confirmed_at: {
    type: Date,
    default: null,
  },
  created_at: {
    type: Date,
    default: Date.now,
  },
  updated_at: {
    type: Date,
    default: Date.now,
  },
});

consultationSummarySchema.pre('save', function updateTimestamp(next) {
  this.updated_at = new Date();
  next();
});

module.exports = mongoose.model('ConsultationSummary', consultationSummarySchema);
