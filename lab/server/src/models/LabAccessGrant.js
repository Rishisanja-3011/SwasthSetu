const mongoose = require('mongoose');

const labAccessGrantSchema = new mongoose.Schema({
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
  requested_test_type: {
    type: String,
    default: null,
    trim: true,
    uppercase: true,
  },
  request_key: {
    type: String,
    default: null,
    index: true,
  },
  status: {
    type: String,
    enum: ['ACTIVE', 'EXPIRED', 'CANCELLED'],
    default: 'ACTIVE',
    index: true,
  },
  shared_fields: {
    type: [String],
    default: ['name', 'date_of_birth', 'gender', 'phone'],
    validate: {
      validator: (fields) =>
        fields.length === 4 &&
        ['name', 'date_of_birth', 'gender', 'phone'].every((field) => fields.includes(field)),
      message: 'A lab grant must expose exactly the four approved identity fields.',
    },
  },
  published_report_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'DiagnosticReport',
    default: null,
  },
  report_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'DiagnosticReport',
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
  granted_at: {
    type: Date,
    default: Date.now,
  },
});

// Laboratory access ends only when the associated report is published.
labAccessGrantSchema.methods.isValid = function () {
  return this.status === 'ACTIVE';
};

labAccessGrantSchema.index({ patient_id: 1, laboratory_id: 1, status: 1 });

module.exports = mongoose.model('LabAccessGrant', labAccessGrantSchema);
