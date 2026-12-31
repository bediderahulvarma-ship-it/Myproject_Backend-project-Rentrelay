import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { equipmentApi } from '../../services/api';
import DashboardHeader from '../../components/DashboardHeader';
import DataTable from '../../components/DataTable';
import StatusBadge from '../../components/StatusBadge';
import Button from '../../components/Button';
import LoadingState from '../../components/LoadingState';
import ErrorState from '../../components/ErrorState';
import ConfirmationModal from '../../components/ConfirmationModal';
import { formatCurrency } from '../../utils/formatters';

export default function AdminEquipmentPage() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const fetchAll = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await equipmentApi.list({ limit: 50 });
      setItems(res.data?.equipment || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setError('');
    try {
      await equipmentApi.remove(deleteTarget._id);
      setDeleteTarget(null);
      await fetchAll();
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
      render: (row) => <span className="price-mono">{formatCurrency(row.pricePerDay)}</span>,
    },
    {
      key: 'quantity',
      label: 'Qty',
      render: (row) => <span className="font-mono">{row.quantity}</span>,
    },
    {
      key: 'status',
      label: 'Status',
      render: (row) => (
        <div>
          <StatusBadge status={row.status} />
          {row.status === 'maintenance' && row.damageLockReason && (
            <div style={{ fontSize: '0.75rem', color: 'var(--status-red)', marginTop: 4 }}>
              Locked: {row.damageLockReason.slice(0, 60)}
            </div>
          )}
        </div>
      ),
    },
    {
      key: 'actions',
      label: 'Actions',
      render: (row) => (
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {row.status === 'maintenance' && (
            <Button
              variant="success"
              size="sm"
              onClick={async () => {
                setError('');
                try {
                  await equipmentApi.clearDamage(row._id, {
                    clearanceNotes: 'Cleared from Admin Equipment table.',
                  });
                  await fetchAll();
                } catch (err) {
                  setError(err.message);
                }
              }}
            >
              Clear Damage
            </Button>
          )}
          <Link to={`/equipment/${row._id}`} className="btn btn-outline btn-sm">
            View
          </Link>
          <Link to={`/admin/equipment/${row._id}/edit`} className="btn btn-outline btn-sm">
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
        title="Equipment Management"
        subtitle="Create, update, and manage rental cameras, cars, and bikes."
        action={
          <Link to="/admin/equipment/add" className="btn btn-primary btn-sm">
            + Add Equipment
          </Link>
        }
      />

      {loading ? (
        <LoadingState message="Loading equipment..." variant="table" />
      ) : error ? (
        <ErrorState message={error} onRetry={fetchAll} />
      ) : (
        <DataTable columns={columns} rows={items} emptyText="No equipment listed yet." />
      )}

      <ConfirmationModal
        open={Boolean(deleteTarget)}
        title="Delete Equipment?"
        message={`Delete '${deleteTarget?.name}' from the catalog? Deletion is blocked if active or pending bookings exist.`}
        confirmLabel="Delete"
        variant="danger"
        loading={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
      />
    </div>
  );
}
