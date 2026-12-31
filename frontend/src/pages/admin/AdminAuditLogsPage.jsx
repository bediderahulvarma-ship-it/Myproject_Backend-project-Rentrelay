import { useCallback, useEffect, useState } from 'react';
import api from '../../services/api';
import StatusBadge from '../../components/StatusBadge';
import LoadingState from '../../components/LoadingState';
import ErrorState from '../../components/ErrorState';
import { formatDateTime } from '../../utils/formatters';

export default function AdminAuditLogsPage() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchLogs = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/admin/audit-logs?limit=50');
      setLogs(res.data?.auditLogs || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchLogs();
  }, [fetchLogs]);

  return (
    <div>
      <div className="dashboard-header">
        <div>
          <h1 className="page-title">System Audit Logs</h1>
          <p className="page-subtitle">Immutable activity trail across authentication, bookings, and handovers.</p>
        </div>
      </div>

      {loading ? (
        <LoadingState message="Loading audit logs..." variant="table" />
      ) : error ? (
        <ErrorState message={error} onRetry={fetchLogs} />
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Timestamp</th>
                <th>Action</th>
                <th>Entity</th>
                <th>Actor</th>
                <th>Description</th>
              </tr>
            </thead>
            <tbody>
              {logs.map((log) => (
                <tr key={log._id}>
                  <td className="font-mono" style={{ whiteSpace: 'nowrap', fontSize: '0.8rem' }}>
                    {formatDateTime(log.createdAt)}
                  </td>
                  <td>
                    <strong>{log.action}</strong>
                  </td>
                  <td>
                    <StatusBadge status={log.entityType} />
                  </td>
                  <td>
                    {log.userId ? `${log.userId.name} (${log.userId.role})` : 'System'}
                  </td>
                  <td>{log.description}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
