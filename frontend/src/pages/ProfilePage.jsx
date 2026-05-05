import { useState } from 'react';
import api from '../api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

const ProfilePage = () => {
  const { user, updateUser } = useAuth();
  const { addToast } = useToast();

  const [form, setForm] = useState({
    name:           user?.name || '',
    phone:          user?.phone || '',
    specialization: user?.specialization || '',
    experience:     user?.experience || '',
    bio:            user?.bio || '',
    vehicleType:    user?.vehicleType || '',
    vehicleNumber:  user?.vehicleNumber || '',
    workshopAddress: user?.workshopLocation?.address || '',
    workshopLat:     user?.workshopLocation?.lat?.toString() || '',
    workshopLng:     user?.workshopLocation?.lng?.toString() || '',
  });
  const [saving, setSaving] = useState(false);
  const [gpsLoading, setGpsLoading] = useState(false);

  const set = (k) => (e) => setForm((p) => ({ ...p, [k]: e.target.value }));

  const fetchGPSLocation = async () => {
    if (!navigator.geolocation) { addToast('Geolocation not supported', 'error'); return; }
    setGpsLoading(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude, longitude } = pos.coords;
        try {
          const res = await fetch(`https://nominatim.openstreetmap.org/reverse?lat=${latitude}&lon=${longitude}&format=json`);
          const data = await res.json();
          setForm((p) => ({
            ...p,
            workshopAddress: data.display_name || `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`,
            workshopLat: latitude.toString(),
            workshopLng: longitude.toString(),
          }));
          addToast('📍 Location updated!', 'success');
        } catch {
          setForm((p) => ({
            ...p,
            workshopAddress: `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`,
            workshopLat: latitude.toString(),
            workshopLng: longitude.toString(),
          }));
        } finally { setGpsLoading(false); }
      },
      (err) => { setGpsLoading(false); addToast('Location error: ' + err.message, 'error'); },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const { data } = await api.put('/auth/profile', form);
      updateUser(data);
      addToast('Profile updated!', 'success');
    } catch (err) {
      addToast(err.response?.data?.msg || 'Failed to update', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div style={{ maxWidth: 560, margin: '0 auto', padding: '40px 20px' }}>
      <div style={{ marginBottom: 32 }}>
        <h1 style={{ fontSize: '1.8rem', letterSpacing: '-0.02em' }}>Your Profile</h1>
        <p style={{ color: 'var(--text-muted)', marginTop: 4 }}>Manage your account information</p>
      </div>

      {/* Avatar block */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 32 }}>
        <div style={{
          width: 64, height: 64, borderRadius: '50%',
          background: user?.role === 'mechanic' ? 'var(--accent-dim)' : 'var(--blue-dim)',
          border: `3px solid ${user?.role === 'mechanic' ? 'var(--accent)' : 'var(--blue)'}`,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontSize: '2rem',
        }}>
          {user?.role === 'mechanic' ? '🔧' : '🚗'}
        </div>
        <div>
          <div style={{ fontFamily: 'Syne', fontWeight: 700, fontSize: '1.1rem' }}>{user?.name}</div>
          <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginTop: 2 }}>
            {user?.role === 'mechanic' ? `Mechanic · ${user?.specialization || ''}` : `Driver · ${user?.vehicleType || ''}`}
          </div>
          <div style={{ fontSize: '0.78rem', color: 'var(--text-dim)', marginTop: 2 }}>{user?.email}</div>
        </div>
      </div>

      <div className="card">
        <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="grid-2">
            <div className="input-group">
              <label>Full Name</label>
              <input value={form.name} onChange={set('name')} required />
            </div>
            <div className="input-group">
              <label>Phone</label>
              <input value={form.phone} onChange={set('phone')} required />
            </div>
          </div>

          {user?.role === 'mechanic' ? (
            <>
              <div className="input-group">
                <label>Specialization</label>
                <input value={form.specialization} onChange={set('specialization')} placeholder="Engine Repair, Tyre Change..." />
              </div>
              <div className="grid-2">
                <div className="input-group">
                  <label>Experience (years)</label>
                  <input type="number" value={form.experience} onChange={set('experience')} min="0" />
                </div>
                <div className="input-group">
                  <label>Short Bio</label>
                  <input value={form.bio} onChange={set('bio')} />
                </div>
              </div>

              {/* Workshop location editor */}
              <div style={{
                background: 'var(--bg-card2)',
                border: '1px solid var(--border)',
                borderRadius: 10, padding: 16,
              }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
                  <div>
                    <p style={{ fontFamily: 'Syne', fontWeight: 700, fontSize: '0.85rem' }}>📍 Workshop Location</p>
                    <p style={{ fontSize: '0.76rem', color: 'var(--text-muted)', marginTop: 2 }}>
                      Drivers within 10 km will see your jobs
                    </p>
                  </div>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={fetchGPSLocation}
                    disabled={gpsLoading}
                    style={{ flexShrink: 0 }}
                  >
                    {gpsLoading ? (
                      <><span className="spinner" style={{ width: 14, height: 14, borderWidth: 2 }} /> Detecting...</>
                    ) : '🎯 Update GPS'}
                  </button>
                </div>

                <div className="input-group" style={{ marginBottom: 10 }}>
                  <label>Workshop Address</label>
                  <input
                    value={form.workshopAddress}
                    onChange={set('workshopAddress')}
                    placeholder="e.g., Near Delhi Gate, Old Delhi"
                  />
                </div>

                <div className="grid-2">
                  <div className="input-group">
                    <label>Latitude</label>
                    <input type="number" step="any" value={form.workshopLat} onChange={set('workshopLat')} placeholder="28.6139" />
                  </div>
                  <div className="input-group">
                    <label>Longitude</label>
                    <input type="number" step="any" value={form.workshopLng} onChange={set('workshopLng')} placeholder="77.2090" />
                  </div>
                </div>

                {form.workshopLat && form.workshopLng && (
                  <p style={{ marginTop: 10, fontSize: '0.75rem', color: 'var(--green)', display: 'flex', alignItems: 'center', gap: 5 }}>
                    ✅ Coordinates set — you'll see requests within 10 km
                  </p>
                )}
              </div>

              {/* Stats */}
              <div style={{ display: 'flex', gap: 16, padding: '14px', background: 'var(--bg-card2)', borderRadius: 10 }}>
                <div style={{ textAlign: 'center', flex: 1 }}>
                  <div style={{ fontFamily: 'Syne', fontWeight: 800, fontSize: '1.5rem', color: 'var(--green)' }}>{user.totalJobs || 0}</div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Jobs Done</div>
                </div>
                <div style={{ textAlign: 'center', flex: 1 }}>
                  <div style={{ fontFamily: 'Syne', fontWeight: 800, fontSize: '1.5rem', color: 'var(--accent)' }}>{user.rating || '—'}</div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Avg Rating</div>
                </div>
              </div>
            </>
          ) : (
            <div className="grid-2">
              <div className="input-group">
                <label>Vehicle Type</label>
                <select value={form.vehicleType} onChange={set('vehicleType')}>
                  <option value="">Select</option>
                  {['Car', 'Bike', 'Truck', 'Auto', 'Bus'].map((v) => <option key={v}>{v}</option>)}
                </select>
              </div>
              <div className="input-group">
                <label>Vehicle Number</label>
                <input value={form.vehicleNumber} onChange={set('vehicleNumber')} placeholder="UP 16 AB 1234" />
              </div>
            </div>
          )}

          <button type="submit" className="btn btn-primary btn-full" disabled={saving}>
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </form>
      </div>
    </div>
  );
};

export default ProfilePage;
