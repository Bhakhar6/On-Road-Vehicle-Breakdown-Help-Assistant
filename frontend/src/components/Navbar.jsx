import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const Navbar = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  const isActive = (path) => location.pathname === path;

  return (
    <nav style={{
      background: 'rgba(13,13,15,0.92)',
      backdropFilter: 'blur(20px)',
      borderBottom: '1px solid var(--border)',
      position: 'sticky',
      top: 0,
      zIndex: 100,
    }}>
      <div className="container" style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        height: 60,
      }}>
        {/* Logo */}
        <Link to="/" style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{
            width: 32, height: 32,
            background: 'var(--accent)',
            borderRadius: 8,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: '1rem',
          }}>🔧</div>
          <span style={{
            fontFamily: 'Syne, sans-serif',
            fontWeight: 800,
            fontSize: '1.1rem',
            letterSpacing: '-0.02em',
          }}>
            Road<span style={{ color: 'var(--accent)' }}>Rescue</span>
          </span>
        </Link>

        {/* Nav links */}
        {user ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {user.role === 'driver' && (
              <>
                <NavLink to="/driver" active={isActive('/driver')}>Dashboard</NavLink>
                <NavLink to="/driver/history" active={isActive('/driver/history')}>History</NavLink>
              </>
            )}
            {user.role === 'mechanic' && (
              <>
                <NavLink to="/mechanic" active={isActive('/mechanic')}>Jobs</NavLink>
                <NavLink to="/mechanic/history" active={isActive('/mechanic/history')}>History</NavLink>
              </>
            )}

            <div style={{ width: 1, height: 20, background: 'var(--border)', margin: '0 4px' }} />

            {/* User chip */}
            <Link to={user.role === 'driver' ? '/driver/profile' : '/mechanic/profile'} style={{
              display: 'flex', alignItems: 'center', gap: 8,
              background: 'var(--bg-card2)',
              border: '1px solid var(--border)',
              borderRadius: 99,
              padding: '5px 14px 5px 8px',
              fontSize: '0.82rem',
            }}>
              <div style={{
                width: 24, height: 24, borderRadius: '50%',
                background: user.role === 'mechanic' ? 'var(--accent-dim)' : 'var(--blue-dim)',
                border: `2px solid ${user.role === 'mechanic' ? 'var(--accent)' : 'var(--blue)'}`,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: '0.7rem',
              }}>
                {user.role === 'mechanic' ? '🔧' : '🚗'}
              </div>
              <span style={{ color: 'var(--text-muted)', fontWeight: 500 }}>{user.name.split(' ')[0]}</span>
            </Link>

            <button className="btn btn-ghost btn-sm" onClick={handleLogout} style={{ fontSize: '0.8rem' }}>
              Logout
            </button>
          </div>
        ) : (
          <div style={{ display: 'flex', gap: 8 }}>
            <Link to="/login" className="btn btn-ghost btn-sm">Login</Link>
            <Link to="/register" className="btn btn-primary btn-sm">Get Started</Link>
          </div>
        )}
      </div>
    </nav>
  );
};

const NavLink = ({ to, active, children }) => (
  <Link to={to} style={{
    padding: '6px 14px',
    borderRadius: 8,
    fontSize: '0.85rem',
    fontWeight: active ? 600 : 400,
    color: active ? 'var(--accent)' : 'var(--text-muted)',
    background: active ? 'var(--accent-dim)' : 'transparent',
    transition: 'all 0.15s',
    fontFamily: 'Syne, sans-serif',
  }}>
    {children}
  </Link>
);

export default Navbar;
