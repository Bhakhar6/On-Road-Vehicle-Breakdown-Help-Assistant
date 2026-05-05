import { useState, useEffect } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import api from '../api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

const AuthPage = ({ mode }) => {
  const [searchParams] = useSearchParams();
  const defaultRole = searchParams.get('role') || 'driver';

  const [form, setForm] = useState({
    name: '', email: '', password: '', phone: '',
    role: defaultRole,
    // mechanic
    specialization: '', experience: '', bio: '',
    workshopAddress: '', workshopLat: '', workshopLng: '',
    // driver
    vehicleType: '', vehicleNumber: '',
  });
  const [gpsLoading, setGpsLoading] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const { login, user } = useAuth();
  const { addToast } = useToast();
  const navigate = useNavigate();
  const isLogin = mode === 'login';

  useEffect(() => {
    if (user) navigate(user.role === 'driver' ? '/driver' : '/mechanic');
  }, [user, navigate]);

  const set = (key) => (e) => setForm((p) => ({ ...p, [key]: e.target.value }));

  // ── GPS: reverse geocode lat/lng → address using free Nominatim ──────────────
  const fetchGPSLocation = async () => {
    if (!navigator.geolocation) {
      addToast('Geolocation is not supported by your browser', 'error');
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
          const address = data.display_name || `${latitude}, ${longitude}`;
          setForm((p) => ({
            ...p,
            workshopAddress: address,
            workshopLat: latitude.toString(),
            workshopLng: longitude.toString(),
          }));
          addToast('📍 Location detected!', 'success');
        } catch {
          // If reverse geocode fails, still save coordinates
          setForm((p) => ({
            ...p,
            workshopAddress: `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`,
            workshopLat: latitude.toString(),
            workshopLng: longitude.toString(),
          }));
          addToast('📍 Coordinates saved (address lookup failed)', 'info');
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

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    // Validate workshop location for mechanics
    if (!isLogin && form.role === 'mechanic' && !form.workshopAddress) {
      setError('Please enter your workshop address or use GPS to set your location');
      return;
    }

    setLoading(true);
    try {
      const endpoint = isLogin ? '/auth/login' : '/auth/register';
      const payload = isLogin ? { email: form.email, password: form.password } : form;
      const { data } = await api.post(endpoint, payload);
      login(data.token, data.user);
      addToast(isLogin ? 'Welcome back!' : 'Account created!', 'success');
      navigate(data.user.role === 'driver' ? '/driver' : '/mechanic');
    } catch (err) {
      const msg = err.response?.data?.msg || 'Something went wrong';
      setError(msg);
      addToast(msg, 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{
      minHeight: 'calc(100vh - 60px)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '40px 20px',
      position: 'relative',
    }}>
      {/* bg glow */}
      <div style={{
        position: 'fixed', top: '30%', left: '50%',
        transform: 'translate(-50%,-50%)',
        width: 500, height: 500,
        borderRadius: '50%',
        background: 'radial-gradient(circle, rgba(245,158,11,0.06) 0%, transparent 70%)',
        pointerEvents: 'none',
      }} />

      <div style={{ width: '100%', maxWidth: 480, position: 'relative', zIndex: 1 }}>
        {/* Header */}
        <div style={{ textAlign: 'center', marginBottom: 36 }}>
          <div style={{ fontSize: '2.5rem', marginBottom: 12 }}>
            {isLogin ? '👋' : '🚀'}
          </div>
          <h1 style={{ fontSize: '2rem', letterSpacing: '-0.03em', marginBottom: 8 }}>
            {isLogin ? 'Welcome back' : 'Create account'}
          </h1>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>
            {isLogin
              ? 'Sign in to access your dashboard'
              : 'Join RoadRescue and never be stranded again'}
          </p>
        </div>

        <div className="card fade-in">
          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>

            {/* Role selector (register only) */}
            {!isLogin && (
              <div>
                <label style={{
                  display: 'block',
                  fontSize: '0.78rem', fontWeight: 700,
                  color: 'var(--text-muted)', fontFamily: 'Syne',
                  letterSpacing: '0.05em', textTransform: 'uppercase',
                  marginBottom: 10,
                }}>I am a</label>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  {[
                    { value: 'driver',   icon: '🚗', label: 'Driver',   desc: 'I need help' },
                    { value: 'mechanic', icon: '🔧', label: 'Mechanic', desc: 'I provide help' },
                  ].map((r) => (
                    <button
                      key={r.value}
                      type="button"
                      onClick={() => setForm((p) => ({ ...p, role: r.value }))}
                      style={{
                        background: form.role === r.value ? 'var(--accent-dim)' : 'var(--bg-card2)',
                        border: `2px solid ${form.role === r.value ? 'var(--accent)' : 'var(--border)'}`,
                        borderRadius: 10, padding: '14px',
                        cursor: 'pointer', textAlign: 'left',
                        transition: 'all 0.2s',
                      }}
                    >
                      <div style={{ fontSize: '1.5rem', marginBottom: 4 }}>{r.icon}</div>
                      <div style={{ fontFamily: 'Syne', fontWeight: 700, fontSize: '0.9rem', color: form.role === r.value ? 'var(--accent)' : 'var(--text)' }}>{r.label}</div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{r.desc}</div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Common fields */}
            {!isLogin && (
              <div className="input-group">
                <label>Full Name</label>
                <input value={form.name} onChange={set('name')} placeholder="John Doe" required />
              </div>
            )}

            <div className="input-group">
              <label>Email</label>
              <input type="email" value={form.email} onChange={set('email')} placeholder="you@email.com" required />
            </div>

            <div className="input-group">
              <label>Password</label>
              <input type="password" value={form.password} onChange={set('password')} placeholder="••••••••" required minLength={6} />
            </div>

            {!isLogin && (
              <div className="input-group">
                <label>Phone Number</label>
                <input type="tel" value={form.phone} onChange={set('phone')} placeholder="+91 98765 43210" required />
              </div>
            )}

            {/* ── Mechanic-specific fields ─────────────────────────────── */}
            {!isLogin && form.role === 'mechanic' && (
              <>
                <div className="input-group">
                  <label>Specialization</label>
                  <input
                    value={form.specialization}
                    onChange={set('specialization')}
                    placeholder="Engine Repair, Tyre Change, Battery..."
                    required
                  />
                </div>

                <div className="grid-2">
                  <div className="input-group">
                    <label>Experience (years)</label>
                    <input
                      type="number"
                      value={form.experience}
                      onChange={set('experience')}
                      placeholder="5"
                      min="0" max="50"
                      required
                    />
                  </div>
                  <div className="input-group">
                    <label>Short Bio</label>
                    <input value={form.bio} onChange={set('bio')} placeholder="Certified mechanic..." />
                  </div>
                </div>

                {/* ── Workshop Location ──────────────────────────────────── */}
                <div style={{
                  background: 'var(--bg-card2)',
                  border: '1px solid var(--border)',
                  borderRadius: 10,
                  padding: 16,
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
                    <div>
                      <p style={{ fontFamily: 'Syne', fontWeight: 700, fontSize: '0.85rem' }}>
                        📍 Workshop Location <span style={{ color: 'var(--red)', fontSize: '0.75rem' }}>*required</span>
                      </p>
                      <p style={{ fontSize: '0.76rem', color: 'var(--text-muted)', marginTop: 2 }}>
                        Drivers within 10 km will see your jobs
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={fetchGPSLocation}
                      disabled={gpsLoading}
                      className="btn btn-primary btn-sm"
                      style={{ flexShrink: 0, gap: 6 }}
                    >
                      {gpsLoading ? (
                        <><span className="spinner" style={{ width: 14, height: 14, borderWidth: 2 }} /> Detecting...</>
                      ) : (
                        '🎯 Use GPS'
                      )}
                    </button>
                  </div>

                  <div className="input-group" style={{ marginBottom: 10 }}>
                    <label>Workshop Address / Landmark</label>
                    <input
                      value={form.workshopAddress}
                      onChange={set('workshopAddress')}
                      placeholder="e.g., Sector 18, Noida or use GPS above"
                      required
                    />
                  </div>

                  {/* Coords display (auto-filled by GPS, or manual) */}
                  <div className="grid-2">
                    <div className="input-group">
                      <label>Latitude (optional)</label>
                      <input
                        type="number"
                        step="any"
                        value={form.workshopLat}
                        onChange={set('workshopLat')}
                        placeholder="28.6139"
                      />
                    </div>
                    <div className="input-group">
                      <label>Longitude (optional)</label>
                      <input
                        type="number"
                        step="any"
                        value={form.workshopLng}
                        onChange={set('workshopLng')}
                        placeholder="77.2090"
                      />
                    </div>
                  </div>

                  {form.workshopLat && form.workshopLng && (
                    <p style={{
                      marginTop: 10, fontSize: '0.75rem',
                      color: 'var(--green)',
                      display: 'flex', alignItems: 'center', gap: 5,
                    }}>
                      ✅ Coordinates saved — you'll see requests within 10 km of this point
                    </p>
                  )}
                </div>
              </>
            )}

            {/* ── Driver-specific fields ─────────────────────────────────── */}
            {!isLogin && form.role === 'driver' && (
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
            )}

            {error && <div className="error-msg">{error}</div>}

            <button type="submit" className="btn btn-primary btn-full" disabled={loading} style={{ marginTop: 4 }}>
              {loading ? (
                <span style={{ display: 'flex', alignItems: 'center', gap: 8, justifyContent: 'center' }}>
                  <span className="spinner" style={{ width: 18, height: 18, borderWidth: 2 }} />
                  {isLogin ? 'Signing in...' : 'Creating account...'}
                </span>
              ) : (
                isLogin ? 'Sign In →' : 'Create Account →'
              )}
            </button>
          </form>

          <div className="divider" />

          <p style={{ textAlign: 'center', fontSize: '0.85rem', color: 'var(--text-muted)' }}>
            {isLogin ? "Don't have an account? " : 'Already have an account? '}
            <Link to={isLogin ? '/register' : '/login'} style={{ color: 'var(--accent)', fontWeight: 600 }}>
              {isLogin ? 'Register →' : 'Sign in →'}
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};

export default AuthPage;
