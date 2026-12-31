import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import useAuth from '../../hooks/useAuth';
import { equipmentApi } from '../../services/api';
import DashboardHeader from '../../components/DashboardHeader';
import DataTable from '../../components/DataTable';
import StatusBadge from '../../components/StatusBadge';
import Button from '../../components/Button';
import LoadingState from '../../components/LoadingState';
import ErrorState from '../../components/ErrorState';
import ConfirmationModal from '../../components/ConfirmationModal';
import { formatCurrency } from '../../utils/formatters';

export default function OperatorInventoryPage() {
  const { user } = useAuth();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const fetchInventory = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await equipmentApi.listMine({ limit: 50 });
      setItems(res.data?.equipment || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchInventory();
  }, [fetchInventory]);

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setError('');
    try {
      await equipmentApi.remove(deleteTarget._id);
      setDeleteTarget(null);
      await fetchInventory();
    } catch (err) {
      setError(err.message);
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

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
      label: 'Rate / Day',
      render: (row) => formatCurrency(row.pricePerDay),
    },
    { key: 'quantity', label: 'Units' },
    {
      key: 'status',
      label: 'Availability',
      render: (row) => <StatusBadge status={row.status} />,
    },
    {
      key: 'actions',
      label: 'Actions',
      render: (row) => (
        <div style={{ display: 'flex', gap: 8 }}>
          <Link to={`/operator/equipment/${row._id}/edit`} className="btn btn-outline btn-sm">
            Edit
          </Link>
          <Button variant="danger" size="sm" onClick={() => setDeleteTarget(row)}>
            Delete
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div>
      <DashboardHeader
        title="My Equipment"
        subtitle="Add, update, and manage your equipment inventory in MongoDB."
        action={
          user?.accountStatus === 'active' ? (
            <Link to="/operator/equipment/add" className="btn btn-primary btn-sm">
              + Add Equipment
            </Link>
          ) : null
        }
      />

      {loading ? (
        <LoadingState message="Loading your inventory..." />
      ) : error ? (
        <ErrorState message={error} onRetry={fetchInventory} />
      ) : (
        <DataTable
          columns={columns}
          rows={items}
          emptyText="No equipment listed under your account yet."
        />
      )}

      <ConfirmationModal
        open={Boolean(deleteTarget)}
        title="Delete Equipment?"
        message={`Remove '${deleteTarget?.name}' from MongoDB? Deletion is blocked if active or pending bookings exist.`}
        confirmLabel="Delete"
        variant="danger"
        loading={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
      />
    </div>
  );
}
