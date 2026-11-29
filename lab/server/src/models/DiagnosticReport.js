const mongoose = require('mongoose');

const diagnosticReportSchema = new mongoose.Schema({
  patient_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Patient',
    required: true,
  },
  laboratory_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Laboratory',
    required: true,
  },
  diagnostic_order_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'DiagnosticOrder',
    default: null,
  },
  request_source: {
    type: String,
    enum: ['DOCTOR_ORDER', 'PATIENT_INITIATED'],
    default: null,
  },
  test_type: {
    type: String,
    default: 'CBC',
  },
  status: {
    type: String,
    enum: ['UPLOADED', 'PROCESSING', 'NEEDS_REVIEW', 'PUBLISHED', 'CANCELLED'],
    default: 'PROCESSING',
    index: true,
  },
  original_file_name: {
    type: String,
    default: 'CBC_Report_Generated.pdf',
  },
  report_source_type: {
    type: String,
    default: 'LAB_GENERATED_DIGITAL',
  },
  raw_text_content: {
    type: String,
    default: '',
  },
  extraction_source: {
    type: mongoose.Schema.Types.Mixed,
    default: null,
  },
  extraction_patient_context: {
    type: mongoose.Schema.Types.Mixed,
    default: null,
  },
  extraction_identity_check: {
    type: mongoose.Schema.Types.Mixed,
    default: null,
  },
  extraction_coverage: {
    type: mongoose.Schema.Types.Mixed,
    default: null,
  },
  extraction_validation: {
    type: mongoose.Schema.Types.Mixed,
    default: null,
  },
  extraction_warnings: {
    type: [String],
    default: [],
  },
  extraction_issues: {
    type: [mongoose.Schema.Types.Mixed],
    default: undefined,
  },
  publish_blocking_reasons: {
    type: [String],
    default: [],
  },
  extraction_review_required: {
    type: Boolean,
    default: false,
  },
  extraction_completed_at: {
    type: Date,
    default: null,
  },
  report_hash: {
    type: String,
    default: null,
  },
  created_at: {
    type: Date,
    default: Date.now,
  },
  published_at: {
    type: Date,
    default: null,
  },
  patient_insights: {
    type: mongoose.Schema.Types.Mixed,
    default: null,
  },
  cancellation_reason: {
    type: String,
    default: null,
    trim: true,
  },
  cancelled_at: {
    type: Date,
    default: null,
  },
  cancelled_by: {
    type: String,
    default: null,
  },
  lab_access_grant_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'LabAccessGrant',
    unique: true,
    sparse: true,
  },
  workflow_revision: {
    type: Number,
    default: 0,
  },
});

diagnosticReportSchema.index({ patient_id: 1, status: 1, published_at: -1 });
diagnosticReportSchema.index({ laboratory_id: 1, status: 1, created_at: -1 });
diagnosticReportSchema.index({ report_hash: 1 });

module.exports = mongoose.model('DiagnosticReport', diagnosticReportSchema);
