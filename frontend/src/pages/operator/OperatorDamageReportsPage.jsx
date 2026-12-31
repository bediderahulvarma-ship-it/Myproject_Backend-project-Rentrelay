import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { equipmentApi, resolveImageUrl } from '../../services/api';
import useAuth from '../../hooks/useAuth';
import StatusBadge from '../../components/StatusBadge';
import LoadingState from '../../components/LoadingState';
import ErrorState from '../../components/ErrorState';
import { formatDateTime } from '../../utils/formatters';

export default function DamageReportsPage() {
  const { user } = useAuth();
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionMsg, setActionMsg] = useState('');

  const fetchReports = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/damage-reports?limit=50');
      setReports(res.data?.damageReports || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchReports();
  }, [fetchReports]);

  const updateStatus = async (id, status) => {
    setActionMsg('');
    try {
      const resolutionNotes =
        status === 'resolved' ? 'Resolved after inspection and maintenance check.' : undefined;
      await api.patch(`/damage-reports/${id}`, { status, resolutionNotes });
      setActionMsg('Damage report status updated.');
      await fetchReports();
    } catch (err) {
      setError(err.message);
    }
  };

  const clearEquipmentLock = async (equipmentId) => {
    setActionMsg('');
    try {
      await equipmentApi.clearDamage(equipmentId, {
        clearanceNotes: 'Cleared by administrator after damage inspection resolution.',
      });
      setActionMsg('Equipment cleared and restored to available.');
      await fetchReports();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div>
      <div className="dashboard-header">
        <div>
          <h1 className="page-title">Damage Reports</h1>
          <p className="page-subtitle">Review equipment damage incidents and resolution status.</p>
        </div>
      </div>

      {actionMsg && <div className="alert alert-success">{actionMsg}</div>}

      {loading ? (
        <LoadingState message="Loading damage reports..." variant="table" />
      ) : error ? (
        <ErrorState message={error} onRetry={fetchReports} />
      ) : reports.length === 0 ? (
        <div className="card">
          <div className="card-body" style={{ color: 'var(--text-muted)' }}>
            No damage reports filed.
          </div>
        </div>
      ) : (
        <div style={{ display: 'grid', gap: 16 }}>
          {reports.map((rep) => (
            <div key={rep._id} className="card">
              <div className="card-body" style={{ display: 'grid', gap: 10 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
                  <div>
                    <strong style={{ color: 'var(--text-primary)' }}>
                      {rep.equipmentId?.name || 'Equipment'}
                    </strong>
                    <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                      Reported <span className="font-mono">{formatDateTime(rep.createdAt)}</span> •
                      Operator: {rep.operatorId?.name}
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                    <StatusBadge status={rep.severity} />
                    <StatusBadge status={rep.status} />
                  </div>
                </div>

                <p style={{ fontSize: '0.92rem' }}>{rep.description}</p>

                {rep.images?.length > 0 && (
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    {rep.images.map((img) => (
                      <img
                        key={img}
                        src={resolveImageUrl(img)}
                        alt="Damage evidence"
                        style={{ width: 96, height: 72, objectFit: 'cover', borderRadius: 6 }}
                      />
                    ))}
                  </div>
                )}

                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                  {rep.status !== 'resolved' && (
                    <button
                      type="button"
                      className="btn btn-success btn-sm"
                      onClick={() => updateStatus(rep._id, 'resolved')}
                    >
                      Mark Resolved
                    </button>
                  )}
                  {user?.role === 'admin' && rep.equipmentId?._id && (
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => clearEquipmentLock(rep.equipmentId._id)}
                    >
                      Clear Equipment to Available
                    </button>
                  )}
                  {rep.bookingId?._id && (
                    <Link to={`/bookings/${rep.bookingId._id}`} className="btn btn-outline btn-sm">
                      View Booking
                    </Link>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
