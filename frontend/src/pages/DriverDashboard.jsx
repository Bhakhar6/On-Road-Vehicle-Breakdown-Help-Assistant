import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import api from '../api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useSocket } from '../hooks/useSocket';

const PROBLEM_CATEGORIES = [
  { value: 'engine', label: '🔩 Engine Failure' },
  { value: 'tyre', label: '🛞 Flat Tyre' },
  { value: 'battery', label: '🔋 Dead Battery' },
  { value: 'fuel', label: '⛽ Out of Fuel' },
  { value: 'brakes', label: '🛑 Brake Issues' },
  { value: 'electrical', label: '⚡ Electrical' },
  { value: 'accident', label: '💥 Accident Damage' },
  { value: 'other', label: '❓ Other' },
];

const DriverDashboard = () => {
  const { user } = useAuth();
  const { addToast } = useToast();
  const [activeRequest, setActiveRequest] = useState(null);
  const [loadingActive, setLoadingActive] = useState(true);
  const [posting, setPosting] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [form, setForm] = useState({
    vehicleType: user?.vehicleType || '',
    vehicleNumber: user?.vehicleNumber || '',
    problemCategory: '',
    problemDescription: '',
    locationAddress: '',
    locationLat: '',
    locationLng: '',
    urgency: 'medium',
  });
  const [gpsLoading, setGpsLoading] = useState(false);
  const [formError, setFormError] = useState('');
  const [ratingModal, setRatingModal] = useState(false);
  const [ratingValue, setRatingValue] = useState(5);
  const [ratingFeedback, setRatingFeedback] = useState('');
  const [ratingSubmitting, setRatingSubmitting] = useState(false);

  const fetchActive = useCallback(async () => {
    try {
      const { data } = await api.get('/requests/active');
      setActiveRequest(data);
    } catch {
      setActiveRequest(null);
    } finally {
      setLoadingActive(false);
    }
  }, []);

  useEffect(() => { fetchActive(); }, [fetchActive]);

  // Real-time socket events
  useSocket(user?._id, 'driver', {
    request_accepted: (data) => {
      setActiveRequest(data);
      addToast(`✅ ${data.acceptedBy?.name} accepted your request!`, 'success', 6000);
    },
    request_updated: (data) => {
      setActiveRequest(data);
      if (data.status === 'in_progress') addToast('🔧 Mechanic is now working on your vehicle!', 'info');
    },
    job_completed: (data) => {
      setActiveRequest(data);
      addToast('🎉 Job completed! Rate your mechanic.', 'success', 8000);
      setRatingModal(true);
    },
  });

  const fetchGPSLocation = async () => {
    if (!navigator.geolocation) {
      addToast('Geolocation not supported', 'error');
      return;
    }
    setGpsLoading(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude, longitude } = pos.coords;
        try {
          const res = await fetch(
            `https://nominatim.openstreetmap.org/reverse?lat=${latitude}&lon=${longitude}&format=json`
          );
          const data = await res.json();
          const address = data.display_name || `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`;
          setForm((p) => ({
            ...p,
            locationAddress: address,
            locationLat: latitude.toString(),
            locationLng: longitude.toString(),
          }));
          addToast('📍 Location detected!', 'success');
        } catch {
          setForm((p) => ({
            ...p,
            locationAddress: `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`,
            locationLat: latitude.toString(),
            locationLng: longitude.toString(),
          }));
          addToast('📍 Coordinates saved', 'info');
        } finally {
          setGpsLoading(false);
        }
      },
      (err) => {
        setGpsLoading(false);
        addToast('Could not get location: ' + err.message, 'error');
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handlePost = async (e) => {
    e.preventDefault();
    setFormError('');
    if (!form.problemCategory) return setFormError('Please select a problem category');
    if (!form.locationAddress) return setFormError('Please enter your location');

    setPosting(true);
    try {
      const { data } = await api.post('/requests', {
        vehicleType: form.vehicleType,
        vehicleNumber: form.vehicleNumber,
        problemCategory: form.problemCategory,
        problemDescription: form.problemDescription,
        location: {
          address: form.locationAddress,
          lat: form.locationLat ? parseFloat(form.locationLat) : undefined,
          lng: form.locationLng ? parseFloat(form.locationLng) : undefined,
        },
        urgency: form.urgency,
      });
      setActiveRequest(data.request);
      addToast('🚨 Request posted! Waiting for mechanics...', 'success');
    } catch (err) {
      const msg = err.response?.data?.msg || 'Failed to post request';
      setFormError(msg);
      addToast(msg, 'error');
    } finally {
      setPosting(false);
    }
  };

  const handleCancel = async () => {
    if (!window.confirm('Are you sure you want to cancel this request?')) return;
    setCancelling(true);
    try {
      await api.patch(`/requests/${activeRequest._id}/cancel`);
      setActiveRequest(null);
      addToast('Request cancelled.', 'info');
    } catch (err) {
      addToast(err.response?.data?.msg || 'Failed to cancel', 'error');
    } finally {
      setCancelling(false);
    }
  };

  const handleRating = async () => {
    setRatingSubmitting(true);
    try {
      await api.patch(`/requests/${activeRequest._id}/rate`, { rating: ratingValue, feedback: ratingFeedback });
      setRatingModal(false);
      addToast('Thanks for rating!', 'success');
      fetchActive();
    } catch (err) {
      addToast(err.response?.data?.msg || 'Rating failed', 'error');
    } finally {
      setRatingSubmitting(false);
    }
  };

  const set = (k) => (e) => setForm((p) => ({ ...p, [k]: e.target.value }));

  const statusMeta = {
    open: { color: 'var(--green)', bg: 'var(--green-dim)', icon: '📡', label: 'Searching for mechanics...' },
    accepted: { color: 'var(--blue)', bg: 'var(--blue-dim)', icon: '✅', label: 'Mechanic is on the way!' },
    in_progress: { color: 'var(--orange)', bg: 'var(--orange-dim)', icon: '🔧', label: 'Repair in progress' },
    completed: { color: 'var(--text-muted)', bg: 'rgba(100,100,120,0.1)', icon: '✓', label: 'Completed' },
    cancelled: { color: 'var(--red)', bg: 'var(--red-dim)', icon: '✕', label: 'Cancelled' },
  };

  if (loadingActive) return (
    <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '60vh' }}>
      <div className="spinner" />
    </div>
  );

  return (
    <div style={{ maxWidth: 700, margin: '0 auto', padding: '40px 20px' }}>
      {/* Greeting */}
      <div style={{ marginBottom: 32 }}>
        <h1 style={{ fontSize: '1.8rem', letterSpacing: '-0.02em' }}>
          Hey, {user?.name?.split(' ')[0]} 👋
        </h1>
        <p style={{ color: 'var(--text-muted)', marginTop: 4 }}>
          {activeRequest ? 'Track your active breakdown request below.' : "Post a breakdown request and we'll find a mechanic fast."}
        </p>
      </div>

      {/* Active request tracker */}
      {activeRequest && ['open', 'accepted', 'in_progress', 'completed'].includes(activeRequest.status) && (
        <div className="card fade-in" style={{
          marginBottom: 32,
          border: `1px solid ${statusMeta[activeRequest.status]?.color}40`,
          background: statusMeta[activeRequest.status]?.bg,
        }}>
          {/* Status bar */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span style={{ fontSize: '1.5rem' }}>{statusMeta[activeRequest.status]?.icon}</span>
              <div>
                <div style={{ fontFamily: 'Syne', fontWeight: 700, fontSize: '0.95rem' }}>
                  {statusMeta[activeRequest.status]?.label}
                </div>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                  Posted {new Date(activeRequest.createdAt).toLocaleTimeString()}
                </div>
              </div>
            </div>
            <span className={`badge badge-${activeRequest.status}`}>{activeRequest.status.replace('_', ' ')}</span>
          </div>

          {/* Steps tracker */}
          <StepsTracker status={activeRequest.status} />

          {/* Request details */}
          <div style={{ background: 'var(--bg-card)', borderRadius: 10, padding: 16, marginTop: 16, display: 'flex', flexDirection: 'column', gap: 8 }}>
            <InfoRow icon="🚗" label="Vehicle" value={`${activeRequest.vehicleType} ${activeRequest.vehicleNumber || ''}`} />
            <InfoRow icon="⚠️" label="Problem" value={activeRequest.problemDescription} />
            <InfoRow icon="📍" label="Location" value={activeRequest.location?.address} />
            <InfoRow icon="🔥" label="Urgency" value={activeRequest.urgency} />
          </div>

          {/* Mechanic card (if accepted) */}
          {activeRequest.acceptedBy && activeRequest.status !== 'open' && (
            <div style={{
              marginTop: 16,
              background: 'var(--bg-card)',
              borderRadius: 10,
              padding: 16,
              border: '1px solid var(--border-light)',
            }}>
              <p style={{ fontSize: '0.75rem', fontFamily: 'Syne', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 12 }}>
                Your Mechanic
              </p>
              <div style={{ display: 'flex', gap: 14, alignItems: 'flex-start' }}>
                <div style={{
                  width: 48, height: 48, borderRadius: '50%',
                  background: 'var(--accent-dim)',
                  border: '2px solid var(--accent)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontSize: '1.4rem', flexShrink: 0,
                }}>🔧</div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontFamily: 'Syne', fontWeight: 700, fontSize: '1rem' }}>{activeRequest.acceptedBy.name}</div>
                  <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginTop: 2 }}>
                    {activeRequest.acceptedBy.specialization} · ⭐ {activeRequest.acceptedBy.rating || 'New'}
                  </div>
                  <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
                    <a href={`tel:${activeRequest.acceptedBy.phone}`} className="btn btn-primary btn-sm">
                      📞 Call
                    </a>
                    {activeRequest.estimatedArrival && (
                      <span style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: '0.82rem', color: 'var(--accent)' }}>
                        🕐 ETA: {activeRequest.estimatedArrival}
                      </span>
                    )}
                  </div>
                </div>
              </div>
              {activeRequest.mechanicNote && (
                <div style={{ marginTop: 12, padding: '10px 14px', background: 'var(--bg-card2)', borderRadius: 8, fontSize: '0.85rem', color: 'var(--text-muted)', borderLeft: '3px solid var(--accent)' }}>
                  💬 "{activeRequest.mechanicNote}"
                </div>
              )}
            </div>
          )}

          {/* Completed + not yet rated */}
          {activeRequest.status === 'completed' && !activeRequest.rating && (
            <button className="btn btn-primary btn-full" style={{ marginTop: 16 }} onClick={() => setRatingModal(true)}>
              ⭐ Rate your mechanic
            </button>
          )}

          {/* Cancel button */}
          {['open'].includes(activeRequest.status) && (
            <button
              className="btn btn-danger btn-sm"
              style={{ marginTop: 16 }}
              onClick={handleCancel}
              disabled={cancelling}
            >
              {cancelling ? 'Cancelling...' : '✕ Cancel Request'}
            </button>
          )}
        </div>
      )}

      {/* Post request form (only if no active request) */}
      {!activeRequest || ['completed', 'cancelled'].includes(activeRequest.status) ? (
        <div className="card fade-in">
          <h2 style={{ fontSize: '1.2rem', marginBottom: 20, display: 'flex', alignItems: 'center', gap: 8 }}>
            🚨 Post a Breakdown Request
          </h2>
          <form onSubmit={handlePost} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div className="grid-2">
              <div className="input-group">
                <label>Vehicle Type</label>
                <select value={form.vehicleType} onChange={set('vehicleType')} required>
                  <option value="">Select</option>
                  {['Car', 'Bike', 'Truck', 'Auto', 'Bus'].map((v) => (
                    <option key={v}>{v}</option>
                  ))}
                </select>
              </div>
              <div className="input-group">
                <label>Vehicle Number</label>
                <input value={form.vehicleNumber} onChange={set('vehicleNumber')} placeholder="UP 16 AB 1234" />
              </div>
            </div>

            {/* Problem category grid */}
            <div>
              <label style={{
                display: 'block',
                fontSize: '0.78rem',
                fontWeight: 700,
                color: 'var(--text-muted)',
                fontFamily: 'Syne',
                letterSpacing: '0.05em',
                textTransform: 'uppercase',
                marginBottom: 10,
              }}>Problem Type</label>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8 }}>
                {PROBLEM_CATEGORIES.map((cat) => (
                  <button
                    key={cat.value}
                    type="button"
                    onClick={() => setForm((p) => ({ ...p, problemCategory: cat.value }))}
                    style={{
                      background: form.problemCategory === cat.value ? 'var(--accent-dim)' : 'var(--bg-card2)',
                      border: `1px solid ${form.problemCategory === cat.value ? 'var(--accent)' : 'var(--border)'}`,
                      borderRadius: 8,
                      padding: '10px 8px',
                      cursor: 'pointer',
                      textAlign: 'center',
                      fontSize: '0.75rem',
                      color: form.problemCategory === cat.value ? 'var(--accent)' : 'var(--text-muted)',
                      fontWeight: 500,
                      transition: 'all 0.15s',
                    }}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="input-group">
              <label>Describe the Problem</label>
              <textarea
                value={form.problemDescription}
                onChange={set('problemDescription')}
                placeholder="e.g., Car won't start, battery seems dead, clicking sound when turning key..."
                rows={3}
                required
                style={{ resize: 'vertical' }}
              />
            </div>

            {/* Location with GPS */}
            <div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
                <label style={{
                  fontSize: '0.78rem', fontWeight: 700,
                  color: 'var(--text-muted)', fontFamily: 'Syne',
                  letterSpacing: '0.05em', textTransform: 'uppercase',
                }}>
                  Your Location
                </label>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={fetchGPSLocation}
                  disabled={gpsLoading}
                  style={{ fontSize: '0.72rem', padding: '5px 12px', gap: 5 }}
                >
                  {gpsLoading ? (
                    <><span className="spinner" style={{ width: 12, height: 12, borderWidth: 2 }} /> Detecting...</>
                  ) : (
                    '🎯 Use GPS'
                  )}
                </button>
              </div>
              <input
                style={{
                  background: 'var(--bg-card2)',
                  border: `1px solid ${form.locationLat ? 'var(--green)' : 'var(--border)'}`,
                  color: 'var(--text)', padding: '12px 14px',
                  borderRadius: 'var(--radius-sm)', fontSize: '0.92rem',
                  width: '100%', transition: 'border-color 0.2s',
                }}
                value={form.locationAddress}
                onChange={(e) => setForm((p) => ({ ...p, locationAddress: e.target.value, locationLat: '', locationLng: '' }))}
                placeholder="e.g., Near Sector 18 Metro, Noida — or use GPS above"
                required
              />
              {form.locationLat && form.locationLng && (
                <p style={{ marginTop: 6, fontSize: '0.73rem', color: 'var(--green)', display: 'flex', alignItems: 'center', gap: 4 }}>
                  ✅ GPS coords saved — mechanics within 10 km will be notified
                </p>
              )}
            </div>

            <div className="input-group">
              <label>Urgency</label>
              <div style={{ display: 'flex', gap: 8 }}>
                {[
                  { v: 'low', label: '🟢 Low', color: 'var(--blue)' },
                  { v: 'medium', label: '🟡 Medium', color: 'var(--accent)' },
                  { v: 'high', label: '🟠 High', color: 'var(--orange)' },
                  { v: 'critical', label: '🔴 Critical', color: 'var(--red)' },
                ].map((u) => (
                  <button
                    key={u.v}
                    type="button"
                    onClick={() => setForm((p) => ({ ...p, urgency: u.v }))}
                    style={{
                      flex: 1,
                      background: form.urgency === u.v ? `${u.color}20` : 'var(--bg-card2)',
                      border: `1px solid ${form.urgency === u.v ? u.color : 'var(--border)'}`,
                      borderRadius: 8, padding: '8px 4px',
                      cursor: 'pointer',
                      fontSize: '0.75rem',
                      color: form.urgency === u.v ? u.color : 'var(--text-muted)',
                      fontWeight: 600,
                      transition: 'all 0.15s',
                    }}
                  >
                    {u.label}
                  </button>
                ))}
              </div>
            </div>

            {formError && <div className="error-msg">{formError}</div>}

            <button type="submit" className="btn btn-primary btn-full" disabled={posting}>
              {posting ? (
                <span style={{ display: 'flex', alignItems: 'center', gap: 8, justifyContent: 'center' }}>
                  <span className="spinner" style={{ width: 18, height: 18, borderWidth: 2 }} />
                  Posting...
                </span>
              ) : (
                '🚨 Post Request Now'
              )}
            </button>
          </form>
        </div>
      ) : null}

      {/* Rating modal */}
      {ratingModal && (
        <Modal onClose={() => setRatingModal(false)}>
          <div style={{ textAlign: 'center', padding: '8px 0 20px' }}>
            <div style={{ fontSize: '3rem', marginBottom: 12 }}>⭐</div>
            <h2 style={{ fontSize: '1.5rem', marginBottom: 8 }}>Rate your mechanic</h2>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', marginBottom: 24 }}>
              How was your experience with {activeRequest?.acceptedBy?.name}?
            </p>
            <div style={{ display: 'flex', justifyContent: 'center', gap: 8, marginBottom: 20 }}>
              {[1, 2, 3, 4, 5].map((star) => (
                <button key={star} type="button" onClick={() => setRatingValue(star)} style={{
                  background: 'none', border: 'none', fontSize: '2rem', cursor: 'pointer',
                  opacity: star <= ratingValue ? 1 : 0.3,
                  transform: star <= ratingValue ? 'scale(1.1)' : 'scale(1)',
                  transition: 'all 0.15s',
                }}>⭐</button>
              ))}
            </div>
            <div className="input-group" style={{ marginBottom: 20 }}>
              <textarea
                value={ratingFeedback}
                onChange={(e) => setRatingFeedback(e.target.value)}
                placeholder="Optional feedback..."
                rows={3}
                style={{ textAlign: 'left' }}
              />
            </div>
            <button className="btn btn-primary btn-full" onClick={handleRating} disabled={ratingSubmitting}>
              {ratingSubmitting ? 'Submitting...' : 'Submit Rating'}
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
};

const StepsTracker = ({ status }) => {
  const steps = ['open', 'accepted', 'in_progress', 'completed'];
  const idx = steps.indexOf(status);
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 0, marginTop: 4 }}>
      {steps.map((step, i) => (
        <div key={step} style={{ display: 'flex', alignItems: 'center', flex: 1 }}>
          <div style={{
            width: 28, height: 28, borderRadius: '50%', flexShrink: 0,
            background: i <= idx ? 'var(--accent)' : 'var(--bg-card)',
            border: `2px solid ${i <= idx ? 'var(--accent)' : 'var(--border)'}`,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: '0.7rem', fontWeight: 700, color: i <= idx ? '#000' : 'var(--text-dim)',
            transition: 'all 0.3s',
          }}>
            {i < idx ? '✓' : i + 1}
          </div>
          {i < steps.length - 1 && (
            <div style={{
              flex: 1, height: 2,
              background: i < idx ? 'var(--accent)' : 'var(--border)',
              transition: 'background 0.3s',
            }} />
          )}
        </div>
      ))}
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

const Modal = ({ children, onClose }) => (
  <div style={{
    position: 'fixed', inset: 0, zIndex: 1000,
    background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(4px)',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    padding: 20,
  }} onClick={(e) => e.target === e.currentTarget && onClose()}>
    <div className="card fade-in" style={{ width: '100%', maxWidth: 420, position: 'relative' }}>
      <button onClick={onClose} style={{
        position: 'absolute', top: 14, right: 14,
        background: 'var(--bg-card2)', border: '1px solid var(--border)',
        borderRadius: 6, padding: '4px 8px', cursor: 'pointer',
        color: 'var(--text-muted)', fontSize: '0.85rem',
      }}>✕</button>
      {children}
    </div>
  </div>
);

export default DriverDashboard;
