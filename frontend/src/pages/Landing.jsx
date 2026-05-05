import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import { useEffect } from 'react';

const Landing = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (user) navigate(user.role === 'driver' ? '/driver' : '/mechanic');
  }, [user, navigate]);

  return (
    <div style={{ minHeight: '100vh', overflowX: 'hidden' }}>
      {/* Hero */}
      <section style={{
        minHeight: 'calc(100vh - 60px)',
        display: 'flex',
        alignItems: 'center',
        position: 'relative',
        padding: '80px 20px',
      }}>
        {/* Background grid */}
        <div style={{
          position: 'absolute', inset: 0,
          backgroundImage: `
            linear-gradient(rgba(245,158,11,0.03) 1px, transparent 1px),
            linear-gradient(90deg, rgba(245,158,11,0.03) 1px, transparent 1px)
          `,
          backgroundSize: '60px 60px',
          pointerEvents: 'none',
        }} />
        {/* Glow */}
        <div style={{
          position: 'absolute',
          top: '20%', left: '50%',
          transform: 'translate(-50%,-50%)',
          width: 600, height: 600,
          borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(245,158,11,0.08) 0%, transparent 70%)',
          pointerEvents: 'none',
        }} />

        <div className="container" style={{ position: 'relative', zIndex: 1 }}>
          <div style={{ maxWidth: 700 }}>
            {/* Tag */}
            <div style={{
              display: 'inline-flex', alignItems: 'center', gap: 8,
              background: 'var(--accent-dim)',
              border: '1px solid rgba(245,158,11,0.25)',
              borderRadius: 99, padding: '6px 16px',
              fontSize: '0.78rem', fontWeight: 600,
              color: 'var(--accent)',
              fontFamily: 'Syne, sans-serif',
              letterSpacing: '0.06em',
              textTransform: 'uppercase',
              marginBottom: 28,
            }}>
              <span className="pulse-dot" />
              Live Mechanics Near You
            </div>

            <h1 style={{
              fontSize: 'clamp(2.8rem, 7vw, 5rem)',
              fontWeight: 800,
              lineHeight: 1.05,
              marginBottom: 24,
              letterSpacing: '-0.03em',
            }}>
              Stuck on the<br />
              road?{' '}
              <span style={{
                color: 'var(--accent)',
                position: 'relative',
              }}>
                We got you.
              </span>
            </h1>

            <p style={{
              fontSize: '1.15rem',
              color: 'var(--text-muted)',
              maxWidth: 500,
              marginBottom: 40,
              lineHeight: 1.7,
            }}>
              Post your breakdown. Real mechanics nearby accept your job in seconds.
              Like Blinkit — but for roadside rescue.
            </p>

            <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap' }}>
              <Link to="/register?role=driver" className="btn btn-primary" style={{ fontSize: '1rem', padding: '14px 32px' }}>
                🚗 I need help
              </Link>
              <Link to="/register?role=mechanic" className="btn btn-outline" style={{ fontSize: '1rem', padding: '14px 32px' }}>
                🔧 I'm a mechanic
              </Link>
            </div>

            <p style={{ marginTop: 20, fontSize: '0.82rem', color: 'var(--text-dim)' }}>
              Already have an account?{' '}
              <Link to="/login" style={{ color: 'var(--accent)' }}>Sign in →</Link>
            </p>
          </div>
        </div>
      </section>

      {/* How it works */}
      <section style={{
        borderTop: '1px solid var(--border)',
        padding: '80px 20px',
        background: 'var(--bg-card)',
      }}>
        <div className="container">
          <div style={{ textAlign: 'center', marginBottom: 56 }}>
            <p style={{ fontSize: '0.78rem', letterSpacing: '0.1em', color: 'var(--accent)', fontFamily: 'Syne', fontWeight: 700, textTransform: 'uppercase', marginBottom: 12 }}>How it works</p>
            <h2 style={{ fontSize: '2.4rem', letterSpacing: '-0.02em' }}>Help in 3 steps</h2>
          </div>
          <div className="grid-3">
            {[
              { icon: '📍', step: '01', title: 'Post your problem', desc: 'Describe what went wrong and share your location. Takes 30 seconds.' },
              { icon: '⚡', step: '02', title: 'Mechanic accepts', desc: 'Nearby mechanics see your job live and accept it instantly. You get notified right away.' },
              { icon: '✅', step: '03', title: 'Problem solved', desc: 'Mechanic arrives, fixes your vehicle. Rate the experience when done.' },
            ].map((item) => (
              <div key={item.step} className="card fade-in" style={{ position: 'relative', overflow: 'hidden' }}>
                <div style={{
                  position: 'absolute', top: 16, right: 16,
                  fontFamily: 'Syne', fontWeight: 800,
                  fontSize: '3rem', color: 'var(--border)',
                  lineHeight: 1,
                }}>{item.step}</div>
                <div style={{ fontSize: '2rem', marginBottom: 16 }}>{item.icon}</div>
                <h3 style={{ fontSize: '1.1rem', marginBottom: 10 }}>{item.title}</h3>
                <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', lineHeight: 1.6 }}>{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Problem categories */}
      <section style={{ padding: '80px 20px' }}>
        <div className="container">
          <h2 style={{ textAlign: 'center', fontSize: '2rem', marginBottom: 40, letterSpacing: '-0.02em' }}>
            We handle every breakdown
          </h2>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, justifyContent: 'center' }}>
            {[
              ['🔩', 'Engine Failure'],
              ['🛞', 'Flat Tyre'],
              ['🔋', 'Dead Battery'],
              ['⛽', 'Out of Fuel'],
              ['🛑', 'Brake Issues'],
              ['⚡', 'Electrical'],
              ['💥', 'Accident Damage'],
              ['❓', 'Other'],
            ].map(([icon, label]) => (
              <div key={label} style={{
                display: 'flex', alignItems: 'center', gap: 10,
                background: 'var(--bg-card)',
                border: '1px solid var(--border)',
                borderRadius: 99, padding: '10px 20px',
                fontSize: '0.9rem', fontWeight: 500,
                transition: 'border-color 0.2s',
                cursor: 'default',
              }}>
                <span>{icon}</span>
                <span>{label}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section style={{
        borderTop: '1px solid var(--border)',
        padding: '80px 20px',
        textAlign: 'center',
      }}>
        <div className="container">
          <h2 style={{ fontSize: 'clamp(2rem, 5vw, 3.5rem)', marginBottom: 20, letterSpacing: '-0.03em' }}>
            Join as a <span style={{ color: 'var(--accent)' }}>mechanic</span>.<br />
            Earn on your schedule.
          </h2>
          <p style={{ color: 'var(--text-muted)', maxWidth: 500, margin: '0 auto 36px', lineHeight: 1.7 }}>
            See breakdown jobs near you in real time. Accept the ones that suit you. Build your reputation with ratings.
          </p>
          <Link to="/register?role=mechanic" className="btn btn-primary" style={{ fontSize: '1rem', padding: '14px 36px' }}>
            Start Earning →
          </Link>
        </div>
      </section>

      <footer style={{ borderTop: '1px solid var(--border)', padding: '28px 20px', textAlign: 'center' }}>
        <p style={{ fontSize: '0.8rem', color: 'var(--text-dim)' }}>
          © 2025 RoadRescue — Roadside help, delivered fast.
        </p>
      </footer>
    </div>
  );
};

export default Landing;
