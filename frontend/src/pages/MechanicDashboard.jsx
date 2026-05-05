import { useState, useEffect, useCallback } from 'react';
import api from '../api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useSocket } from '../hooks/useSocket';

const MechanicDashboard = () => {
  const { user, updateUser } = useAuth();
  const { addToast } = useToast();
  const [openRequests, setOpenRequests] = useState([]);
  const [activeJob, setActiveJob] = useState(null);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [acceptModal, setAcceptModal] = useState(null);
  const [acceptForm, setAcceptForm] = useState({ estimatedArrival: '15-20 minutes', mechanicNote: '' });
  const [accepting, setAccepting] = useState(false);
  const [togglingAvailability, setTogglingAvailability] = useState(false);

  const fetchData = useCallback(async () => {
    try {
      const [openRes, activeRes, statsRes] = await Promise.all([
        api.get('/requests/open'),
        api.get('/requests/mechanic-active'),
        api.get('/mechanic/stats'),
      ]);
      setOpenRequests(openRes.data);
      setActiveJob(activeRes.data);
      setStats(statsRes.data);
    } catch (err) {
      addToast('Failed to load data', 'error');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);

  // Real-time updates
  useSocket(user?._id, 'mechanic', {
    new_request: (req) => {
      setOpenRequests((prev) => {
        if (prev.find((r) => r._id === req._id)) return prev;
        addToast('🚨 New breakdown request nearby!', 'warning');
        return [req, ...prev];
      });
    },
    request_taken: ({ requestId }) => {
      setOpenRequests((prev) => prev.filter((r) => r._id !== requestId));
    },
    request_cancelled: ({ requestId }) => {
      setOpenRequests((prev) => prev.filter((r) => r._id !== requestId));
      if (activeJob?._id === requestId) {
        setActiveJob(null);
        addToast('Driver cancelled the request.', 'warning');
      }
    },
  });

  const toggleAvailability = async () => {
    setTogglingAvailability(true);
    try {
      const { data } = await api.patch('/mechanic/availability');
      updateUser({ ...user, isAvailable: data.isAvailable });
      addToast(data.isAvailable ? '✅ You are now Available' : '⏸ You are now Unavailable', 'info');
    } catch {
      addToast('Failed to update availability', 'error');
    } finally {
      setTogglingAvailability(false);
    }
  };

  const handleAccept = async () => {
    if (!acceptModal) return;
    setAccepting(true);
    try {
      const { data } = await api.patch(`/requests/${acceptModal._id}/accept`, acceptForm);
      setActiveJob(data.request);
      setOpenRequests((prev) => prev.filter((r) => r._id !== acceptModal._id));
      setAcceptModal(null);
      addToast('🎉 Job accepted! Head to the driver.', 'success');
    } catch (err) {
      addToast(err.response?.data?.msg || 'Failed to accept', 'error');
    } finally {
      setAccepting(false);
    }
  };

  const handleProgress = async () => {
    try {
      await api.patch(`/requests/${activeJob._id}/progress`);
      setActiveJob((prev) => ({ ...prev, status: 'in_progress' }));
      addToast('🔧 Status updated to In Progress', 'info');
    } catch (err) {
      addToast(err.response?.data?.msg || 'Failed to update', 'error');
    }
  };

  const handleComplete = async () => {
    if (!window.confirm('Mark this job as completed?')) return;
    try {
      await api.patch(`/requests/${activeJob._id}/complete`);
      setActiveJob(null);
      setStats((prev) => prev ? { ...prev, totalJobs: prev.totalJobs + 1 } : prev);
      addToast('✅ Job completed! Great work!', 'success');
    } catch (err) {
      addToast(err.response?.data?.msg || 'Failed to complete', 'error');
    }
  };

  const urgencyColor = { low: 'var(--blue)', medium: 'var(--accent)', high: 'var(--orange)', critical: 'var(--red)' };
  const categoryIcons = { engine: '🔩', tyre: '🛞', battery: '🔋', fuel: '⛽', brakes: '🛑', electrical: '⚡', accident: '💥', other: '❓' };

  if (loading) return (
    <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '60vh' }}>
      <div className="spinner" />
    </div>
  );

  return (
    <div style={{ maxWidth: 900, margin: '0 auto', padding: '40px 20px' }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 32, flexWrap: 'wrap', gap: 16 }}>
        <div>
          <h1 style={{ fontSize: '1.8rem', letterSpacing: '-0.02em' }}>
            {user?.name?.split(' ')[0]}'s Dashboard 🔧
          </h1>
          <p style={{ color: 'var(--text-muted)', marginTop: 4 }}>
            {user?.specialization || 'General Mechanic'}
          </p>
        </div>
        {/* Availability toggle */}
        <button
          onClick={toggleAvailability}
          disabled={togglingAvailability || !!activeJob}
          style={{
            display: 'flex', alignItems: 'center', gap: 10,
            background: user?.isAvailable ? 'var(--green-dim)' : 'var(--bg-card2)',
            border: `1px solid ${user?.isAvailable ? 'rgba(34,197,94,0.3)' : 'var(--border)'}`,
            borderRadius: 99, padding: '10px 20px', cursor: 'pointer',
            opacity: (togglingAvailability || !!activeJob) ? 0.5 : 1,
            transition: 'all 0.2s',
          }}
        >
          {user?.isAvailable ? (
            <><span className="pulse-dot" /><span style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--green)' }}>Available</span></>
          ) : (
            <><span style={{ width: 8, height: 8, background: 'var(--text-dim)', borderRadius: '50%', display: 'inline-block' }} /><span style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-muted)' }}>Unavailable</span></>
          )}
        </button>
      </div>

      {/* Stats */}
      {stats && (
        <div className="grid-3" style={{ marginBottom: 32 }}>
          {[
            { label: 'Jobs Done', value: stats.totalJobs, icon: '✅', color: 'var(--green)' },
            { label: 'Avg Rating', value: stats.avgRating ? `${stats.avgRating} ⭐` : 'No ratings', icon: '⭐', color: 'var(--accent)' },
            { label: 'Live Requests', value: openRequests.length, icon: '📡', color: 'var(--blue)' },
          ].map((s) => (
            <div key={s.label} className="card" style={{ textAlign: 'center', border: `1px solid ${s.color}25` }}>
              <div style={{ fontSize: '1.8rem', marginBottom: 6 }}>{s.icon}</div>
              <div style={{ fontFamily: 'Syne', fontWeight: 800, fontSize: '1.5rem', color: s.color }}>{s.value}</div>
              <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: 2 }}>{s.label}</div>
            </div>
          ))}
        </div>
      )}

      {/* Active job */}
      {activeJob && (
        <div className="card fade-in" style={{
          marginBottom: 32,
          background: 'var(--orange-dim)',
          border: '1px solid rgba(249,115,22,0.3)',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
            <h2 style={{ fontSize: '1.1rem', display: 'flex', alignItems: 'center', gap: 8 }}>
              🔧 Active Job
            </h2>
            <span className={`badge badge-${activeJob.status}`}>{activeJob.status.replace('_', ' ')}</span>
          </div>

          <div style={{ background: 'var(--bg-card)', borderRadius: 10, padding: 16, marginBottom: 16 }}>
            <div style={{ display: 'flex', gap: 12, alignItems: 'center', marginBottom: 14 }}>
              <div style={{
                width: 44, height: 44, borderRadius: '50%',
                background: 'var(--blue-dim)', border: '2px solid var(--blue)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: '1.2rem',
              }}>🚗</div>
              <div>
                <div style={{ fontFamily: 'Syne', fontWeight: 700 }}>{activeJob.driver?.name || activeJob.driverName}</div>
                <a href={`tel:${activeJob.driver?.phone || activeJob.driverPhone}`} style={{ fontSize: '0.82rem', color: 'var(--accent)' }}>
                  📞 {activeJob.driver?.phone || activeJob.driverPhone}
                </a>
              </div>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <InfoRow icon={categoryIcons[activeJob.problemCategory]} label="Problem" value={activeJob.problemDescription} />
              <InfoRow icon="📍" label="Location" value={activeJob.location?.address} />
              <InfoRow icon="🚗" label="Vehicle" value={`${activeJob.vehicleType} ${activeJob.vehicleNumber || ''}`} />
            </div>
          </div>

          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            {activeJob.status === 'accepted' && (
              <button className="btn btn-ghost" onClick={handleProgress}>
                🔧 Mark In Progress
              </button>
            )}
            <button className="btn btn-success" onClick={handleComplete}>
              ✅ Complete Job
            </button>
          </div>
        </div>
      )}

      {/* Live job feed */}
      <div>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
          <h2 style={{ fontSize: '1.1rem', display: 'flex', alignItems: 'center', gap: 8 }}>
            📡 Live Requests
            {openRequests.length > 0 && (
              <span style={{ background: 'var(--red)', color: '#fff', borderRadius: 99, padding: '2px 8px', fontSize: '0.75rem', fontFamily: 'Syne' }}>
                {openRequests.length}
              </span>
            )}
          </h2>
          <button className="btn btn-ghost btn-sm" onClick={fetchData}>🔄 Refresh</button>
        </div>

        {!user?.isAvailable && !activeJob && (
          <div style={{
            textAlign: 'center', padding: '40px 20px',
            background: 'var(--bg-card)', borderRadius: 'var(--radius)',
            border: '1px dashed var(--border)',
          }}>
            <div style={{ fontSize: '2.5rem', marginBottom: 12 }}>⏸</div>
            <p style={{ fontFamily: 'Syne', fontWeight: 600, marginBottom: 8 }}>You're currently unavailable</p>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>Toggle your availability above to start seeing requests.</p>
          </div>
        )}

        {user?.isAvailable && openRequests.length === 0 && !loading && (
          <div style={{
            textAlign: 'center', padding: '60px 20px',
            background: 'var(--bg-card)', borderRadius: 'var(--radius)',
            border: '1px dashed var(--border)',
          }}>
            <div style={{ fontSize: '3rem', marginBottom: 14 }}>📡</div>
            <p style={{ fontFamily: 'Syne', fontWeight: 600, marginBottom: 8 }}>Waiting for requests...</p>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>New breakdowns will appear here in real time.</p>
          </div>
        )}

        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {openRequests.map((req) => (
            <div key={req._id} className="card fade-in" style={{
              border: `1px solid ${urgencyColor[req.urgency]}30`,
              transition: 'transform 0.2s, box-shadow 0.2s',
            }}
              onMouseEnter={(e) => { e.currentTarget.style.transform = 'translateY(-2px)'; e.currentTarget.style.boxShadow = 'var(--shadow)'; }}
              onMouseLeave={(e) => { e.currentTarget.style.transform = ''; e.currentTarget.style.boxShadow = ''; }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 14 }}>
                <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                  <div style={{
                    width: 44, height: 44, borderRadius: 10,
                    background: `${urgencyColor[req.urgency]}20`,
                    border: `1px solid ${urgencyColor[req.urgency]}40`,
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    fontSize: '1.4rem',
                  }}>
                    {categoryIcons[req.problemCategory]}
                  </div>
                  <div>
                    <div style={{ fontFamily: 'Syne', fontWeight: 700, fontSize: '0.95rem' }}>
                      {req.driverName}
                    </div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: 2 }}>
                      {req.vehicleType} · {timeAgo(req.createdAt)}
                    </div>
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <span className={`badge badge-${req.urgency}`}>{req.urgency}</span>
                  {req.distanceKm !== null && req.distanceKm !== undefined && (
                    <span style={{
                      display: 'inline-flex', alignItems: 'center', gap: 4,
                      background: 'var(--blue-dim)', color: 'var(--blue)',
                      border: '1px solid rgba(59,130,246,0.2)',
                      borderRadius: 99, padding: '4px 10px',
                      fontSize: '0.72rem', fontWeight: 700,
                      fontFamily: 'Syne', letterSpacing: '0.02em',
                    }}>
                      📍 {req.distanceKm} km away
                    </span>
                  )}
                </div>
              </div>

              <div style={{ marginBottom: 14 }}>
                <p style={{ fontSize: '0.88rem', color: 'var(--text)', marginBottom: 6 }}>{req.problemDescription}</p>
                <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 5 }}>
                  📍 {req.location?.address}
                </p>
              </div>

              <div style={{ display: 'flex', gap: 8, alignItems: 'center', justifyContent: 'space-between' }}>
                <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                  📞 {req.driverPhone}
                </span>
                <button
                  className="btn btn-primary btn-sm"
                  disabled={!!activeJob}
                  onClick={() => { setAcceptModal(req); setAcceptForm({ estimatedArrival: '15-20 minutes', mechanicNote: '' }); }}
                  title={activeJob ? 'Complete your current job first' : ''}
                >
                  Accept Job →
                </button>
              </div>

              {activeJob && (
                <p style={{ fontSize: '0.75rem', color: 'var(--text-dim)', marginTop: 8 }}>
                  ⚠ Complete your current job before accepting another
                </p>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Accept modal */}
      {acceptModal && (
        <div style={{
          position: 'fixed', inset: 0, zIndex: 1000,
          background: 'rgba(0,0,0,0.75)', backdropFilter: 'blur(4px)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          padding: 20,
        }}>
          <div className="card fade-in" style={{ width: '100%', maxWidth: 440 }}>
            <h2 style={{ fontSize: '1.3rem', marginBottom: 4 }}>Accept this job?</h2>
            <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: 20 }}>
              {acceptModal.driverName} · {acceptModal.vehicleType} · {acceptModal.problemDescription}
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div className="input-group">
                <label>Estimated Arrival Time</label>
                <input
                  value={acceptForm.estimatedArrival}
                  onChange={(e) => setAcceptForm((p) => ({ ...p, estimatedArrival: e.target.value }))}
                  placeholder="e.g., 15-20 minutes"
                />
              </div>
              <div className="input-group">
                <label>Note to Driver (optional)</label>
                <textarea
                  value={acceptForm.mechanicNote}
                  onChange={(e) => setAcceptForm((p) => ({ ...p, mechanicNote: e.target.value }))}
                  placeholder="e.g., I'm on my way, please stay with the vehicle"
                  rows={2}
                />
              </div>
            </div>
            <div style={{ display: 'flex', gap: 10, marginTop: 20 }}>
              <button className="btn btn-ghost" style={{ flex: 1 }} onClick={() => setAcceptModal(null)}>Cancel</button>
              <button className="btn btn-success" style={{ flex: 2 }} onClick={handleAccept} disabled={accepting}>
                {accepting ? 'Accepting...' : '✅ Confirm Accept'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

const InfoRow = ({ icon, label, value }) => (
  <div style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
    <span style={{ fontSize: '0.9rem', flexShrink: 0 }}>{icon}</span>
    <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)', fontWeight: 600, minWidth: 60 }}>{label}:</span>
    <span style={{ fontSize: '0.85rem', color: 'var(--text)', flex: 1 }}>{value || '—'}</span>
  </div>
);

const timeAgo = (dateStr) => {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  return `${Math.floor(mins / 60)}h ago`;
};

export default MechanicDashboard;
