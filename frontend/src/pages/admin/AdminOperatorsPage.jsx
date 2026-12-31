import { useCallback, useEffect, useState } from 'react';
import api from '../../services/api';
import StatusBadge from '../../components/StatusBadge';
import LoadingState from '../../components/LoadingState';
import ErrorState from '../../components/ErrorState';
import { formatDateTime } from '../../utils/formatters';

export default function AdminOperatorsPage() {
  const [operators, setOperators] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  const fetchOperators = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/admin/users?role=operator&limit=100');
      setOperators(res.data?.users || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchOperators();
  }, [fetchOperators]);

  const handleApprove = async (id) => {
    setFeedback('');
    try {
      await api.patch(`/admin/operators/${id}/approve`, {});
      setFeedback('Operator approved successfully.');
      await fetchOperators();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Operator Approvals</h1>
          <p className="page-subtitle">
            Review pending rental operator registrations before granting inventory access.
          </p>
        </div>
      </div>

      {feedback && <div className="alert alert-success">{feedback}</div>}

      {loading ? (
        <LoadingState message="Loading operators..." />
      ) : error ? (
        <ErrorState message={error} onRetry={fetchOperators} />
      ) : operators.length === 0 ? (
        <div className="card">
          <div className="card-body" style={{ color: '#64748b' }}>
            No operator accounts registered yet.
          </div>
        </div>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Operator</th>
                <th>Email</th>
                <th>Phone</th>
                <th>Registered</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {operators.map((op) => (
                <tr key={op._id}>
                  <td>
                    <strong>{op.name}</strong>
                  </td>
                  <td>{op.email}</td>
                  <td>{op.phone}</td>
                  <td>{formatDateTime(op.createdAt)}</td>
                  <td>
                    <StatusBadge status={op.accountStatus} />
                  </td>
                  <td>
                    {op.accountStatus === 'pending' ? (
                      <button
                        type="button"
                        className="btn btn-success btn-sm"
                        onClick={() => handleApprove(op._id)}
                      >
                        Approve Operator
                      </button>
                    ) : (
                      <span style={{ fontSize: '0.82rem', color: '#64748b' }}>Reviewed</span>
                    )}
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
