import { useState, useEffect } from 'react';
import api from '../api';
import { useToast } from '../context/ToastContext';

const statusColor = {
  open: 'var(--green)', accepted: 'var(--blue)',
  in_progress: 'var(--orange)', completed: 'var(--text-muted)', cancelled: 'var(--red)',
};

const categoryIcons = {
  engine: '🔩', tyre: '🛞', battery: '🔋', fuel: '⛽',
  brakes: '🛑', electrical: '⚡', accident: '💥', other: '❓',
};

const DriverHistory = () => {
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const { addToast } = useToast();

  useEffect(() => {
    api.get('/requests/my')
      .then(({ data }) => setRequests(data))
      .catch(() => addToast('Failed to load history', 'error'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div style={{ display: 'flex', justifyContent: 'center', padding: 80 }}><div className="spinner" /></div>;

  return (
    <div style={{ maxWidth: 700, margin: '0 auto', padding: '40px 20px' }}>
      <div style={{ marginBottom: 32 }}>
        <h1 style={{ fontSize: '1.8rem', letterSpacing: '-0.02em' }}>Your Request History</h1>
        <p style={{ color: 'var(--text-muted)', marginTop: 4 }}>All your breakdown requests</p>
      </div>

      {requests.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '60px 20px', background: 'var(--bg-card)', borderRadius: 'var(--radius)', border: '1px dashed var(--border)' }}>
          <div style={{ fontSize: '3rem', marginBottom: 14 }}>📋</div>
          <p style={{ fontFamily: 'Syne', fontWeight: 600, marginBottom: 8 }}>No requests yet</p>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>When you post a breakdown request, it'll show up here.</p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {requests.map((req) => (
            <div key={req._id} className="card fade-in">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 }}>
                <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                  <span style={{ fontSize: '1.5rem' }}>{categoryIcons[req.problemCategory]}</span>
                  <div>
                    <div style={{ fontFamily: 'Syne', fontWeight: 700 }}>
                      {req.problemCategory.charAt(0).toUpperCase() + req.problemCategory.slice(1)} Issue
                    </div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                      {new Date(req.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                    </div>
                  </div>
                </div>
                <span className={`badge badge-${req.status}`}>{req.status.replace('_', ' ')}</span>
              </div>

              <p style={{ fontSize: '0.88rem', marginBottom: 10, color: 'var(--text)' }}>{req.problemDescription}</p>
              <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>📍 {req.location?.address}</p>

              {req.acceptedBy && (
                <div style={{ marginTop: 12, padding: '10px 14px', background: 'var(--bg-card2)', borderRadius: 8, fontSize: '0.85rem' }}>
                  <span style={{ color: 'var(--text-muted)' }}>Mechanic: </span>
                  <span style={{ fontWeight: 600 }}>{req.acceptedBy.name}</span>
                  {req.rating && (
                    <span style={{ marginLeft: 10, color: 'var(--accent)' }}>
                      {'⭐'.repeat(req.rating)} ({req.rating}/5)
                    </span>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default DriverHistory;
