import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { bookingApi } from '../../services/api';
import DashboardHeader from '../../components/DashboardHeader';
import DataTable from '../../components/DataTable';
import StatusBadge from '../../components/StatusBadge';
import Button from '../../components/Button';
import LoadingState from '../../components/LoadingState';
import ErrorState from '../../components/ErrorState';
import { CustomSelect } from '../../components/FormFields';
import { formatCurrency, formatDate } from '../../utils/formatters';

export default function AdminBookingsPage() {
  const [bookings, setBookings] = useState([]);
  const [statusFilter, setStatusFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionMsg, setActionMsg] = useState('');

  const fetchAll = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await bookingApi.list({ status: statusFilter, limit: 100 });
      setBookings(res.data?.bookings || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  const handleBookingAction = async (bookingId, action) => {
    setError('');
    setActionMsg('');
    try {
      if (action === 'approve') await bookingApi.approve(bookingId);
      else if (action === 'reject') await bookingApi.reject(bookingId);
      else if (action === 'complete') await bookingApi.complete(bookingId);
      setActionMsg(`Booking ${action} action completed.`);
      await fetchAll();
    } catch (err) {
      setError(err.message);
    }
  };

  const columns = [
    {
      key: 'equipment',
      label: 'Equipment',
      render: (row) => (
        <div>
          <strong>{row.equipmentId?.name || 'Equipment'}</strong>
          <div className="equipment-brand-line">Qty {row.quantity}</div>
        </div>
      ),
    },
    {
      key: 'customer',
      label: 'Customer',
      render: (row) => row.customerId?.name || '—',
    },
    {
      key: 'dates',
      label: 'Dates',
      render: (row) => (
        <span className="font-mono" style={{ fontSize: '0.8rem', whiteSpace: 'nowrap' }}>
          {formatDate(row.startDate)} → {formatDate(row.endDate)}
        </span>
      ),
    },
    {
      key: 'totalAmount',
      label: 'Total',
      render: (row) => <span className="price-mono">{formatCurrency(row.totalAmount)}</span>,
    },
    {
      key: 'status',
      label: 'Status',
      render: (row) => <StatusBadge status={row.status} />,
    },
    {
      key: 'actions',
      label: 'Actions',
      render: (row) => (
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {row.status === 'pending' && (
            <>
              <Button
                variant="success"
                size="sm"
                onClick={() => handleBookingAction(row._id, 'approve')}
              >
                Approve
              </Button>
              <Button
                variant="danger"
                size="sm"
                onClick={() => handleBookingAction(row._id, 'reject')}
              >
                Reject
              </Button>
            </>
          )}
          {(row.status === 'returned' || row.status === 'inspected') && (
            <Button
              variant="success"
              size="sm"
              onClick={() => handleBookingAction(row._id, 'complete')}
            >
              Complete
            </Button>
          )}
          {['approved', 'rented', 'active'].includes(row.status) && (
            <Link to={`/admin/handovers/${row._id}`} className="btn btn-primary btn-sm">
              QR Scan
            </Link>
          )}
          <Link to={`/bookings/${row._id}`} className="btn btn-outline btn-sm">
            Open
          </Link>
        </div>
      ),
    },
  ];

  return (
    <div>
      <DashboardHeader
        title="Booking Management"
        subtitle="View, approve, reject, and track all customer rental bookings."
        action={
          <div style={{ width: 190 }}>
            <CustomSelect
              id="admin-booking-status"
              ariaLabel="Filter bookings by status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              options={[
                { value: 'all', label: 'All Statuses' },
                { value: 'pending', label: 'Pending' },
                { value: 'approved', label: 'Approved' },
                { value: 'rented', label: 'Rented' },
                { value: 'returned', label: 'Returned' },
                { value: 'inspected', label: 'Inspected' },
                { value: 'completed', label: 'Completed' },
                { value: 'rejected', label: 'Rejected' },
                { value: 'cancelled', label: 'Cancelled' },
                { value: 'expired', label: 'Expired' },
              ]}
            />
          </div>
        }
      />

      {actionMsg && <div className="alert alert-success">{actionMsg}</div>}

      {loading ? (
        <LoadingState message="Loading bookings..." variant="table" />
      ) : error ? (
        <ErrorState message={error} onRetry={fetchAll} />
      ) : (
        <DataTable columns={columns} rows={bookings} emptyText="No bookings found." />
      )}
    </div>
  );
}
