import { useState, useEffect } from 'react';
import api from '../api';
import { useToast } from '../context/ToastContext';

const categoryIcons = {
  engine: '🔩', tyre: '🛞', battery: '🔋', fuel: '⛽',
  brakes: '🛑', electrical: '⚡', accident: '💥', other: '❓',
};

const MechanicHistory = () => {
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const { addToast } = useToast();

  useEffect(() => {
    api.get('/requests/mechanic-history')
      .then(({ data }) => setJobs(data))
      .catch(() => addToast('Failed to load history', 'error'))
      .finally(() => setLoading(false));
  }, []);

  const completed = jobs.filter((j) => j.status === 'completed');
  const totalEarnings = completed.length;
  const avgRating = completed.filter((j) => j.rating).length > 0
    ? (completed.filter((j) => j.rating).reduce((s, j) => s + j.rating, 0) / completed.filter((j) => j.rating).length).toFixed(1)
    : null;

  if (loading) return <div style={{ display: 'flex', justifyContent: 'center', padding: 80 }}><div className="spinner" /></div>;

  return (
    <div style={{ maxWidth: 700, margin: '0 auto', padding: '40px 20px' }}>
      <div style={{ marginBottom: 32 }}>
        <h1 style={{ fontSize: '1.8rem', letterSpacing: '-0.02em' }}>Job History</h1>
        <p style={{ color: 'var(--text-muted)', marginTop: 4 }}>Your completed and cancelled jobs</p>
      </div>

      {/* Summary */}
      <div className="grid-2" style={{ marginBottom: 32 }}>
        <div className="card" style={{ textAlign: 'center', border: '1px solid rgba(34,197,94,0.2)' }}>
          <div style={{ fontFamily: 'Syne', fontWeight: 800, fontSize: '2.5rem', color: 'var(--green)' }}>{totalEarnings}</div>
          <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginTop: 4 }}>Jobs Completed</div>
        </div>
        <div className="card" style={{ textAlign: 'center', border: '1px solid rgba(245,158,11,0.2)' }}>
          <div style={{ fontFamily: 'Syne', fontWeight: 800, fontSize: '2.5rem', color: 'var(--accent)' }}>
            {avgRating ? `${avgRating}⭐` : '—'}
          </div>
          <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginTop: 4 }}>Average Rating</div>
        </div>
      </div>

      {jobs.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '60px 20px', background: 'var(--bg-card)', borderRadius: 'var(--radius)', border: '1px dashed var(--border)' }}>
          <div style={{ fontSize: '3rem', marginBottom: 14 }}>📋</div>
          <p style={{ fontFamily: 'Syne', fontWeight: 600 }}>No jobs yet</p>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginTop: 8 }}>Accept jobs from the dashboard to see them here.</p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {jobs.map((job) => (
            <div key={job._id} className="card fade-in">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 }}>
                <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                  <span style={{ fontSize: '1.5rem' }}>{categoryIcons[job.problemCategory]}</span>
                  <div>
                    <div style={{ fontFamily: 'Syne', fontWeight: 700 }}>
                      {job.driver?.name || 'Driver'}
                    </div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                      {new Date(job.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                    </div>
                  </div>
                </div>
                <span className={`badge badge-${job.status}`}>{job.status}</span>
              </div>

              <p style={{ fontSize: '0.88rem', marginBottom: 8, color: 'var(--text)' }}>{job.problemDescription}</p>
              <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: job.rating ? 12 : 0 }}>📍 {job.location?.address}</p>

              {job.rating && (
                <div style={{ padding: '10px 14px', background: 'var(--accent-dim)', borderRadius: 8, border: '1px solid rgba(245,158,11,0.2)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span style={{ fontSize: '1rem' }}>{'⭐'.repeat(job.rating)}</span>
                    <span style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--accent)' }}>{job.rating}/5</span>
                  </div>
                  {job.feedback && <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginTop: 6 }}>"{job.feedback}"</p>}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default MechanicHistory;
