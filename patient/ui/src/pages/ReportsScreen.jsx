import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  FileText,
  Search,
  Building2,
  Calendar,
  ChevronRight,
  ShieldCheck,
  CheckCircle2,
  Activity,
  Download,
  AlertCircle,
} from 'lucide-react';
import { usePatient } from '../context/PatientContext';
import { patientApi } from '../services/patientApi';
import { StatusBadge } from '../components/StatusBadge';

export function ReportsScreen() {
  const navigate = useNavigate();
  const { patient } = usePatient();

  const [reports, setReports] = useState([]);
  const [labGrants, setLabGrants] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    loadReports();
  }, [patient]);

  const loadReports = async () => {
    setLoading(true);
    setError('');
    try {
      const [data, grants] = await Promise.all([
        patientApi.getPublishedReports(),
        patientApi.getLabGrants(),
      ]);
      setReports(data);
      setLabGrants(grants);
    } catch (err) {
      setError(err.message || 'Your published reports could not be loaded.');
    } finally {
      setLoading(false);
    }
  };

  const filteredReports = reports.filter(
    (r) =>
      (r.test_type || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (r.laboratory_name || '').toLowerCase().includes(searchTerm.toLowerCase())
  );
  const cancelledRequests = labGrants.filter((grant) => grant.status === 'CANCELLED');
  const reportLabel = (grant) => ({
    CBC: 'CBC (Complete Blood Count)',
    HEMOGLOBIN: 'Hemoglobin',
    PLATELET_COUNT: 'Platelet Count',
  }[grant.requested_test_type] || grant.requested_test_type || 'Laboratory report');

  return (
    <div className="fade-in" style={{ padding: '8px 0' }}>
      <header className="page-heading">
        <span className="page-eyebrow">Your health, in your hands</span>
        <h1>
          My Diagnostic Reports
        </h1>
        <p style={{ fontSize: '0.86rem', color: 'var(--slate-600)' }}>
          Published CBC blood reports owned by you. Available for yourself and authorized Revisiting doctors.
        </p>
      </header>

      {/* Search Bar */}
      <div style={{ position: 'relative', marginBottom: 20 }}>
        <Search
          size={18}
          color="var(--slate-400)"
          style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)' }}
        />
        <input
          type="search"
          aria-label="Search reports by test or laboratory"
          placeholder="Search by test or laboratory name..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          style={{
            width: '100%',
            padding: '12px 14px 12px 42px',
            borderRadius: 12,
            border: '1px solid var(--border-medium)',
            fontSize: '0.92rem',
            backgroundColor: '#ffffff',
          }}
        />
      </div>

      {cancelledRequests.length > 0 && (
        <section aria-label="Cancelled laboratory requests" style={{ marginBottom: 22 }}>
          <h2 style={{ fontSize: '1.02rem', color: 'var(--navy-900)', marginBottom: 10 }}>Cancelled Requests</h2>
          <div style={{ display: 'grid', gap: 10 }}>
            {cancelledRequests.map((grant) => (
              <div key={grant.id || grant._id} className="v-card" style={{ padding: '14px 16px', borderLeft: '4px solid #dc2626' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
                  <div>
                    <strong style={{ color: 'var(--navy-900)' }}>{reportLabel(grant)}</strong>
                    <div style={{ fontSize: '0.78rem', color: 'var(--slate-500)', marginTop: 3 }}>{grant.laboratory_name}</div>
                  </div>
                  <span className="status-pill" style={{ color: '#b91c1c', backgroundColor: '#fee2e2' }}>CANCELLED</span>
                </div>
                <p style={{ margin: '9px 0 0', fontSize: '0.82rem', color: 'var(--slate-700)' }}>
                  <strong>Reason:</strong> {grant.cancellation_reason || 'The laboratory did not provide a reason.'}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Reports Feed */}
      {loading ? (
        <div role="status" className="v-card" style={{ textAlign: 'center', padding: '40px 0', color: 'var(--slate-500)' }}>
          <div style={{ display: 'inline-block', width: 28, height: 28, border: '3px solid var(--teal-200)', borderTopColor: 'var(--teal-600)', borderRadius: '50%', animation: 'spin 1s linear infinite' }} />
          <p style={{ marginTop: 12, fontSize: '0.86rem' }}>Fetching published records...</p>
        </div>
      ) : error ? (
        <div className="v-card page-state page-state-error" role="alert"><AlertCircle size={30} /><p>{error}</p><button className="btn btn-secondary" onClick={loadReports}>Try again</button></div>
      ) : filteredReports.length === 0 ? (
        <div className="v-card" style={{ padding: '36px 20px', textAlign: 'center' }}>
          <FileText size={38} color="var(--slate-300)" style={{ margin: '0 auto 12px auto' }} />
          <h4 style={{ fontSize: '1.05rem', color: 'var(--navy-900)', marginBottom: 4 }}>{searchTerm ? 'No matching reports' : 'No Published Reports'}</h4>
          <p style={{ fontSize: '0.84rem', color: 'var(--slate-500)' }}>
            {searchTerm ? 'Try a different test or laboratory name.' : 'When an accredited lab publishes your CBC report, it appears here automatically.'}
          </p>
          {searchTerm && <button className="btn btn-secondary" style={{ marginTop: 14 }} onClick={() => setSearchTerm('')}>Clear search</button>}
        </div>
      ) : (
        <div className="reports-grid">
          {filteredReports.map((report) => (
            <button
              type="button"
              key={report._id}
              className="v-card record-card"
              onClick={() => navigate(`/report/${report._id}`)}
              style={{
                padding: '18px 18px',
                cursor: 'pointer',
                borderRadius: 'var(--radius-lg)',
              }}
            >
              <div className="record-card-heading" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 10 }}>
                <div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                    <h3 style={{ fontSize: '1.1rem', color: 'var(--navy-900)' }}>{report.test_type}</h3>
                    <StatusBadge status={report.status} />
                  </div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--teal-700)', fontWeight: 600, display: 'flex', alignItems: 'center', gap: 6 }}>
                    <Building2 size={14} />
                    {report.laboratory_name}
                  </div>
                </div>

                <span style={{ fontSize: '0.72rem', color: 'var(--slate-500)', fontFamily: 'var(--font-mono)' }}>
                  {report.report_identifier}
                </span>
              </div>

              {/* Quick Observation Highlights */}
              {report.observations && report.observations.length > 0 && (
                <div style={{
                  display: 'flex',
                  gap: 8,
                  flexWrap: 'wrap',
                  margin: '10px 0 14px 0',
                  paddingTop: 10,
                  borderTop: '1px solid var(--border-subtle)',
                }}>
                  {report.observations.slice(0, 3).map((obs, idx) => (
                    <div
                      key={idx}
                      style={{
                        fontSize: '0.76rem',
                        backgroundColor: 'var(--slate-50)',
                        border: '1px solid var(--border-subtle)',
                        borderRadius: 8,
                        padding: '4px 8px',
                        display: 'flex',
                        alignItems: 'center',
                        gap: 6,
                      }}
                    >
                      <span style={{ color: 'var(--slate-600)' }}>{obs.test_name_normalized}:</span>
                      <strong style={{ color: 'var(--navy-900)' }}>{obs.value} {obs.unit}</strong>
                      <span className={`status-pill ${(obs.flag || '').toLowerCase()}`} style={{ fontSize: '0.62rem', padding: '1px 5px' }}>
                        {obs.flag}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, justifyContent: 'space-between', alignItems: 'center', fontSize: '0.78rem', color: 'var(--slate-500)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Calendar size={13} />
                  <span>Published {new Date(report.published_at || report.created_at).toLocaleDateString()}</span>
                </div>

                <div style={{ color: 'var(--teal-600)', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 4 }}>
                  <span>View Details</span>
                  <ChevronRight size={16} />
                </div>
              </div>
            </button>
          ))}
        </div>
      )}

      {/* Bounded Access Reminder */}
      <div style={{
        marginTop: 24,
        padding: '12px 14px',
        backgroundColor: '#f8fafc',
        borderRadius: 12,
        border: '1px solid var(--border-subtle)',
        display: 'flex',
        alignItems: 'center',
        gap: 10,
      }}>
        <ShieldCheck size={20} color="var(--teal-600)" style={{ flexShrink: 0 }} />
        <p style={{ fontSize: '0.78rem', color: 'var(--slate-600)', margin: 0 }}>
          <strong>Self-Owned Record:</strong> You have permanent access to all published reports. Laboratory access to your identity expired upon publication.
        </p>
      </div>
    </div>
  );
}
