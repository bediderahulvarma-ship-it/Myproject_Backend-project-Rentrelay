import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../../services/api';
import StatusBadge from '../../components/StatusBadge';
import LoadingState from '../../components/LoadingState';
import ErrorState from '../../components/ErrorState';
import { formatDate } from '../../utils/formatters';

export default function OperatorHandoversPage() {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchActiveFlow = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/bookings?limit=50');
      const all = res.data?.bookings || [];
      setBookings(all.filter((b) => ['approved', 'active', 'returned'].includes(b.status)));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchActiveFlow();
  }, [fetchActiveFlow]);

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Pickup &amp; Return Management</h1>
          <p className="page-subtitle">
            Record equipment handovers for approved bookings and return inspections for active
            rentals.
          </p>
        </div>
      </div>

      {loading ? (
        <LoadingState message="Loading active handovers..." />
      ) : error ? (
        <ErrorState message={error} onRetry={fetchActiveFlow} />
      ) : bookings.length === 0 ? (
        <div className="card">
          <div className="card-body" style={{ color: '#64748b' }}>
            No approved, active, or returned bookings awaiting handover actions.
          </div>
        </div>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Equipment</th>
                <th>Customer</th>
                <th>Dates</th>
                <th>Status</th>
                <th>Next Step</th>
              </tr>
            </thead>
            <tbody>
              {bookings.map((b) => (
                <tr key={b._id}>
                  <td>
                    <strong>{b.equipmentId?.name}</strong> (Qty {b.quantity})
                  </td>
                  <td>
                    {b.customerId?.name}
                    <div style={{ fontSize: '0.78rem', color: '#64748b' }}>{b.customerId?.phone}</div>
                  </td>
                  <td>
                    {formatDate(b.startDate)} → {formatDate(b.endDate)}
                  </td>
                  <td>
                    <StatusBadge status={b.status} />
                  </td>
                  <td>
                    <Link to={`/bookings/${b._id}`} className="btn btn-primary btn-sm">
                      {b.status === 'approved'
                        ? 'Record Pickup'
                        : b.status === 'active'
                          ? 'Inspect Return'
                          : 'Complete Rental'}
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
