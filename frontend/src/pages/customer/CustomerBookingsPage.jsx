import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { bookingApi } from '../../services/api';
import DashboardHeader from '../../components/DashboardHeader';
import BookingCard from '../../components/BookingCard';
import LoadingState from '../../components/LoadingState';
import ErrorState from '../../components/ErrorState';
import EmptyState from '../../components/EmptyState';
import ConfirmationModal from '../../components/ConfirmationModal';
import Button from '../../components/Button';
import { CustomSelect } from '../../components/FormFields';

export default function CustomerBookingsPage() {
  const [bookings, setBookings] = useState([]);
  const [statusFilter, setStatusFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelling, setCancelling] = useState(false);

  const fetchBookings = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await bookingApi.getMyBookings({ status: statusFilter, limit: 50 });
      setBookings(res.data?.bookings || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    fetchBookings();
  }, [fetchBookings]);

  const handleConfirmCancel = async () => {
    if (!cancelTarget) return;
    setCancelling(true);
    setError('');
    try {
      await bookingApi.cancel(cancelTarget._id, 'Cancelled by customer');
      setCancelTarget(null);
      await fetchBookings();
    } catch (err) {
      setError(err.message);
      setCancelTarget(null);
    } finally {
      setCancelling(false);
    }
  };

  return (
    <div>
      <DashboardHeader
        title="My Bookings"
        subtitle="Manage your active, pending, and completed equipment rentals."
        action={
          <div style={{ width: 190 }}>
            <CustomSelect
              id="customer-booking-status"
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

      {loading ? (
        <LoadingState message="Loading your bookings..." />
      ) : error ? (
        <ErrorState message={error} onRetry={fetchBookings} />
      ) : bookings.length === 0 ? (
        <EmptyState
          title="No bookings found"
          message="No bookings match the selected status."
          action={
            <Link to="/equipment" className="btn btn-primary btn-sm">
              Browse Catalog
            </Link>
          }
        />
      ) : (
        <div className="grid-cards">
          {bookings.map((b) => (
            <BookingCard
              key={b._id}
              booking={b}
              showCustomerQrAction
              actions={
                ['pending', 'approved'].includes(b.status) ? (
                  <Button
                    variant="danger"
                    size="sm"
                    onClick={() => setCancelTarget(b)}
                  >
                    Cancel
                  </Button>
                ) : null
              }
            />
          ))}
        </div>
      )}

      <ConfirmationModal
        open={Boolean(cancelTarget)}
        title="Cancel Booking?"
        message={`Cancel booking for '${cancelTarget?.equipmentId?.name}'? Reserved dates will be released immediately.`}
        confirmLabel="Cancel Booking"
        variant="danger"
        loading={cancelling}
        onCancel={() => setCancelTarget(null)}
        onConfirm={handleConfirmCancel}
      />
    </div>
  );
}
