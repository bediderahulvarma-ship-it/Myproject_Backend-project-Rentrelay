import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarCheck, CheckCircle2, Clock, QrCode } from 'lucide-react';
import useAuth from '../../hooks/useAuth';
import { bookingApi, handoverApi } from '../../services/api';
import DashboardHeader from '../../components/DashboardHeader';
import StatCard from '../../components/StatCard';
import BookingCard from '../../components/BookingCard';
import QrCodeDisplay from '../../components/QrCodeDisplay';
import LoadingState from '../../components/LoadingState';
import ErrorState from '../../components/ErrorState';
import EmptyState from '../../components/EmptyState';

export default function CustomerDashboardPage() {
  const { user } = useAuth();
  const [bookings, setBookings] = useState([]);
  const [activeQrPass, setActiveQrPass] = useState(null);
  const [activeQrBooking, setActiveQrBooking] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchBookings = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await bookingApi.getMyBookings({ limit: 20 });
      const list = res.data?.bookings || [];
      setBookings(list);

      const qrCandidate =
        list.find((b) => b.status === 'approved') ||
        list.find((b) => b.status === 'rented' || b.status === 'active');

      if (qrCandidate) {
        try {
          const qrRes = await handoverApi.getQr(qrCandidate._id);
          setActiveQrPass(qrRes.data || null);
          setActiveQrBooking(qrCandidate);
        } catch {
          setActiveQrPass(null);
          setActiveQrBooking(null);
        }
      } else {
        setActiveQrPass(null);
        setActiveQrBooking(null);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchBookings();
  }, [fetchBookings]);

  const upcoming = bookings.filter((b) =>
    ['pending', 'approved', 'rented', 'active'].includes(b.status)
  );
  const completedCount = bookings.filter((b) => b.status === 'completed').length;

  return (
    <div>
      <DashboardHeader
        title={`Welcome, ${user?.name || 'Customer'}`}
        subtitle="Track rental requests, view your single-use pickup/return QR passes, and download receipts."
        action={
          <Link to="/equipment" className="btn btn-primary btn-sm">
            Explore Equipment
          </Link>
        }
      />

      <div className="grid-stats">
        <StatCard
          label="Total Bookings"
          value={bookings.length}
          tone="cyan"
          icon={CalendarCheck}
          hint="All reservations made"
        />
        <StatCard
          label="Upcoming / Rented"
          value={upcoming.length}
          tone="amber"
          icon={Clock}
          hint="Pending, approved, or rented"
        />
        <StatCard
          label="Completed Rentals"
          value={completedCount}
          tone="emerald"
          icon={CheckCircle2}
          hint="Successfully returned"
        />
      </div>

      {activeQrPass?.qrPayload && activeQrBooking && (
        <div className="card card-body dashboard-panel-accent--cyan" style={{ marginBottom: 26 }}>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 12,
              flexWrap: 'wrap',
              marginBottom: 14,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <QrCode size={18} color="var(--accent)" />
              <div>
                <h2 className="equipment-title">
                  {activeQrBooking.status === 'approved'
                    ? `Active Pickup QR Pass — ${activeQrBooking.equipmentId?.name}`
                    : `Active Return QR Pass — ${activeQrBooking.equipmentId?.name}`}
                </h2>
                <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                  Show this private single-use QR to the RentRelay administrator at the desk.
                </p>
              </div>
            </div>
            <Link to={`/bookings/${activeQrBooking._id}`} className="btn btn-outline btn-sm">
              Open Booking Details
            </Link>
          </div>
          <QrCodeDisplay
            qrData={activeQrPass}
            title={
              activeQrBooking.status === 'approved'
                ? 'Customer Pickup QR (Single-Use)'
                : 'Customer Return QR (Single-Use)'
            }
          />
        </div>
      )}

      {loading ? (
        <LoadingState message="Loading your bookings..." />
      ) : error ? (
        <ErrorState message={error} onRetry={fetchBookings} />
      ) : bookings.length === 0 ? (
        <EmptyState
          title="No bookings yet"
          message="Browse available Cameras, Cars, and Bikes to submit your first rental request."
          action={
            <Link to="/equipment" className="btn btn-primary btn-sm">
              Browse Equipment
            </Link>
          }
        />
      ) : (
        <div style={{ display: 'grid', gap: 28 }}>
          {upcoming.length > 0 && (
            <div>
              <h2 className="section-title" style={{ fontSize: '1.15rem', marginBottom: 14 }}>
                Upcoming &amp; Rented Bookings
              </h2>
              <div className="grid-cards">
                {upcoming.map((booking) => (
                  <BookingCard key={booking._id} booking={booking} showCustomerQrAction />
                ))}
              </div>
            </div>
          )}

          <div>
            <h2 className="section-title" style={{ fontSize: '1.15rem', marginBottom: 14 }}>
              Rental History
            </h2>
            <div className="grid-cards">
              {bookings.slice(0, 8).map((booking) => (
                <BookingCard
                  key={`recent-${booking._id}`}
                  booking={booking}
                  showCustomerQrAction
                />
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
