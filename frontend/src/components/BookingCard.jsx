import { Link } from 'react-router-dom';
import { Calendar, QrCode, Receipt } from 'lucide-react';
import StatusBadge from './StatusBadge';
import { formatCurrency, formatDate, formatDateTime } from '../utils/formatters';

export default function BookingCard({ booking, actions = null, showCustomerQrAction = false }) {
  const customerLabel = booking.customerId?.name || booking.customerName;
  const isPickupQrReady = showCustomerQrAction && booking.status === 'approved';
  const isReturnQrReady =
    showCustomerQrAction && (booking.status === 'rented' || booking.status === 'active');
  const hasReceiptReady = ['returned', 'inspected', 'completed'].includes(booking.status);

  return (
    <div className="card card-hover">
      <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
          <div>
            <h3 className="equipment-title">{booking.equipmentId?.name || 'Equipment'}</h3>
            <div className="equipment-brand-line">
              {booking.equipmentId?.category || 'Rental'} •{' '}
              <span className="font-mono">Qty: {booking.quantity}</span>
            </div>
          </div>
          <StatusBadge status={booking.status} />
        </div>

        <div
          className="font-mono"
          style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.82rem', color: 'var(--text-secondary)' }}
        >
          <Calendar size={14} />
          <span>
            {formatDate(booking.startDate)} → {formatDate(booking.endDate)}
          </span>
        </div>

        <div style={{ fontSize: '0.77rem', color: 'var(--text-muted)' }}>
          Requested: <span className="font-mono">{formatDateTime(booking.createdAt)}</span>
          {booking.rentedAt && (
            <>
              {' • '}Picked up: <span className="font-mono">{formatDateTime(booking.rentedAt)}</span>
            </>
          )}
          {booking.returnedAt && (
            <>
              {' • '}Returned: <span className="font-mono">{formatDateTime(booking.returnedAt)}</span>
            </>
          )}
        </div>

        {customerLabel && (
          <div style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
            Customer: <strong style={{ color: 'var(--text-primary)' }}>{customerLabel}</strong>
            {booking.customerId?.email ? ` (${booking.customerId.email})` : ''}
          </div>
        )}

        {booking.accessories?.length > 0 && (
          <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
            Add-ons:{' '}
            <strong style={{ color: 'var(--text-primary)' }}>
              {booking.accessories.map((a) => a.name).join(', ')}
            </strong>
          </div>
        )}

        <div className="equipment-card-footer">
          <div>
            <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Total: </span>
            <strong className="price-mono" style={{ fontSize: '1rem' }}>
              {formatCurrency(booking.totalAmount)}
            </strong>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {isPickupQrReady && (
              <Link to={`/bookings/${booking._id}#qr-pass`} className="btn btn-primary btn-sm">
                <QrCode size={14} />
                <span>Pickup QR</span>
              </Link>
            )}
            {isReturnQrReady && (
              <Link to={`/bookings/${booking._id}#qr-pass`} className="btn btn-primary btn-sm">
                <QrCode size={14} />
                <span>Return QR</span>
              </Link>
            )}
            {hasReceiptReady && (
              <Link to={`/bookings/${booking._id}#receipt`} className="btn btn-outline btn-sm">
                <Receipt size={14} />
                <span>Receipt</span>
              </Link>
            )}
            {actions}
            <Link to={`/bookings/${booking._id}`} className="btn btn-outline btn-sm">
              Details
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
