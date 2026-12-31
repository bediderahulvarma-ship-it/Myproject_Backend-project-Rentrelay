import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import useAuth from '../../hooks/useAuth';
import { bookingApi, equipmentApi } from '../../services/api';
import DashboardHeader from '../../components/DashboardHeader';
import StatCard from '../../components/StatCard';
import DataTable from '../../components/DataTable';
import StatusBadge from '../../components/StatusBadge';
import LoadingState from '../../components/LoadingState';
import ErrorState from '../../components/ErrorState';
import { formatCurrency } from '../../utils/formatters';

export default function OperatorDashboardPage() {
  const { user } = useAuth();
  const [equipment, setEquipment] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [eqRes, bkRes] = await Promise.all([
        equipmentApi.listMine({ limit: 50 }),
        bookingApi.list({ limit: 50 }),
      ]);
      setEquipment(eqRes.data?.equipment || []);
      setBookings(bkRes.data?.bookings || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const columns = [
    {
      key: 'name',
      label: 'Equipment',
      render: (row) => (
        <div>
          <strong>{row.name}</strong>
          <div className="equipment-brand-line">
            {row.brand} {row.model}
          </div>
        </div>
      ),
    },
    { key: 'category', label: 'Category' },
    {
      key: 'pricePerDay',
      label: 'Daily Rate',
      render: (row) => formatCurrency(row.pricePerDay),
    },
    {
      key: 'status',
      label: 'Status',
      render: (row) => <StatusBadge status={row.status} />,
    },
  ];

  return (
    <div>
      <DashboardHeader
        title="Operator Overview"
        subtitle="Manage your equipment inventory and incoming rental requests."
        action={
          user?.accountStatus === 'active' ? (
            <Link to="/operator/equipment/add" className="btn btn-primary btn-sm">
              + Add Equipment
            </Link>
          ) : null
        }
      />

      {user?.accountStatus === 'pending' && (
        <div className="alert alert-warning">
          Your operator account is <strong>pending administrator approval</strong>. Adding or
          updating equipment will unlock once an admin approves your account.
        </div>
      )}

      {loading ? (
        <LoadingState message="Loading operator workspace..." />
      ) : error ? (
        <ErrorState message={error} onRetry={loadData} />
      ) : (
        <>
          <div className="grid-stats">
            <StatCard label="Listed Equipment" value={equipment.length} />
            <StatCard
              label="Available Now"
              value={equipment.filter((e) => e.status === 'available').length}
            />
            <StatCard
              label="Pending Requests"
              value={bookings.filter((b) => b.status === 'pending').length}
            />
            <StatCard
              label="Active Rentals"
              value={bookings.filter((b) => b.status === 'active').length}
            />
          </div>

          <h2 className="section-title" style={{ fontSize: '1.15rem', marginBottom: 12 }}>
            Your Equipment Snapshot
          </h2>
          <DataTable
            columns={columns}
            rows={equipment.slice(0, 5)}
            emptyText="You have not added any equipment yet."
          />
        </>
      )}
    </div>
  );
}
