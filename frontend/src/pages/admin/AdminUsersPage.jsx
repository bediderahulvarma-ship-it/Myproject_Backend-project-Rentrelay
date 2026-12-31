import { useCallback, useEffect, useState } from 'react';
import useAuth from '../../hooks/useAuth';
import { adminApi } from '../../services/api';
import DashboardHeader from '../../components/DashboardHeader';
import DataTable from '../../components/DataTable';
import StatusBadge from '../../components/StatusBadge';
import Button from '../../components/Button';
import LoadingState from '../../components/LoadingState';
import ErrorState from '../../components/ErrorState';
import { CustomSelect } from '../../components/FormFields';

export default function AdminUsersPage() {
  const { user: currentUser } = useAuth();
  const [users, setUsers] = useState([]);
  const [roleFilter, setRoleFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await adminApi.listUsers({ role: roleFilter, limit: 100 });
      setUsers(res.data?.users || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [roleFilter]);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  const handleStatusChange = async (userId, accountStatus) => {
    try {
      await adminApi.updateUserStatus(userId, accountStatus);
      await fetchUsers();
    } catch (err) {
      setError(err.message);
    }
  };

  const columns = [
    {
      key: 'name',
      label: 'User',
      render: (row) => (
        <div>
          <strong>{row.name}</strong>
          <div className="equipment-brand-line">{row.email}</div>
        </div>
      ),
    },
    { key: 'phone', label: 'Phone', render: (row) => row.phone || '—' },
    {
      key: 'role',
      label: 'Role',
      render: (row) => <StatusBadge status={row.role} />,
    },
    {
      key: 'accountStatus',
      label: 'Status',
      render: (row) => <StatusBadge status={row.accountStatus} />,
    },
    {
      key: 'actions',
      label: 'Actions',
      render: (row) =>
        row._id === currentUser?._id ? (
          <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Current Admin</span>
        ) : (
          <div style={{ display: 'flex', gap: 8 }}>
            {row.accountStatus !== 'active' && (
              <Button
                variant="success"
                size="sm"
                onClick={() => handleStatusChange(row._id, 'active')}
              >
                Activate
              </Button>
            )}
            {row.accountStatus !== 'suspended' && (
              <Button
                variant="danger"
                size="sm"
                onClick={() => handleStatusChange(row._id, 'suspended')}
              >
                Suspend
              </Button>
            )}
          </div>
        ),
    },
  ];

  return (
    <div>
      <DashboardHeader
        title="User Management"
        subtitle="Manage registered customers, operators, and account statuses."
        action={
          <div style={{ width: 180 }}>
            <CustomSelect
              id="admin-role-filter"
              ariaLabel="Filter users by role"
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              options={[
                { value: 'all', label: 'All Roles' },
                { value: 'customer', label: 'Customers' },
                { value: 'admin', label: 'Admins' },
              ]}
            />
          </div>
        }
      />

      {loading ? (
        <LoadingState message="Loading users..." variant="table" />
      ) : error ? (
        <ErrorState message={error} onRetry={fetchUsers} />
      ) : (
        <DataTable columns={columns} rows={users} emptyText="No users found." />
      )}
    </div>
  );
}
