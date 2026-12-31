import { useCallback, useEffect, useState } from 'react';
import { bookingApi } from '../../services/api';
import DashboardHeader from '../../components/DashboardHeader';
import BookingCard from '../../components/BookingCard';
import Button from '../../components/Button';
import LoadingState from '../../components/LoadingState';
import ErrorState from '../../components/ErrorState';
import EmptyState from '../../components/EmptyState';

export default function OperatorBookingsPage({ historyOnly = false }) {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');
  const [actionMsg, setActionMsg] = useState('');

  const fetchBookings = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await bookingApi.list({ limit: 50 });
      const all = res.data?.bookings || [];
      if (historyOnly) {
        setBookings(
          all.filter((b) => ['returned', 'completed', 'rejected', 'cancelled'].includes(b.status))
        );
      } else {
        setBookings(all);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [historyOnly]);

  useEffect(() => {
    fetchBookings();
  }, [fetchBookings]);

  const handleAction = async (bookingId, action) => {
    setActionError('');
    setActionMsg('');
    try {
      if (action === 'approve') await bookingApi.approve(bookingId);
      else if (action === 'reject') await bookingApi.reject(bookingId);
      else if (action === 'complete') await bookingApi.complete(bookingId);
      setActionMsg(`Booking ${action} action completed successfully.`);
      await fetchBookings();
    } catch (err) {
      setActionError(err.message);
    }
  };

  return (
    <div>
      <DashboardHeader
        title={historyOnly ? 'Booking History' : 'Rental Requests'}
        subtitle={
          historyOnly
            ? 'Completed, returned, rejected, and cancelled bookings for your equipment.'
            : 'Approve, reject, or complete customer rental bookings.'
        }
      />

      {actionMsg && <div className="alert alert-success">{actionMsg}</div>}
      {actionError && <div className="alert alert-error">{actionError}</div>}

      {loading ? (
        <LoadingState message="Loading booking requests..." />
      ) : error ? (
        <ErrorState message={error} onRetry={fetchBookings} />
      ) : bookings.length === 0 ? (
        <EmptyState
          title="No bookings found"
          message="Customer booking requests for your equipment will appear here."
        />
      ) : (
        <div className="grid-cards">
          {bookings.map((booking) => (
            <BookingCard
              key={booking._id}
              booking={booking}
              actions={
                !historyOnly && booking.status === 'pending' ? (
                  <>
                    <Button
                      variant="success"
                      size="sm"
                      onClick={() => handleAction(booking._id, 'approve')}
                    >
                      Approve
                    </Button>
                    <Button
                      variant="danger"
                      size="sm"
                      onClick={() => handleAction(booking._id, 'reject')}
                    >
                      Reject
                    </Button>
                  </>
                ) : !historyOnly && booking.status === 'returned' ? (
                  <Button
                    variant="success"
                    size="sm"
                    onClick={() => handleAction(booking._id, 'complete')}
                  >
                    Mark Completed
                  </Button>
                ) : null
              }
            />
          ))}
        </div>
      )}
    </div>
  );
}
