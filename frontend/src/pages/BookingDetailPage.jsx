import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Check, Circle, Printer, QrCode, Receipt, RefreshCw } from 'lucide-react';
import api, { bookingApi, handoverApi, resolveImageUrl } from '../services/api';
import useAuth from '../hooks/useAuth';
import StatusBadge from '../components/StatusBadge';
import Button from '../components/Button';
import LoadingState from '../components/LoadingState';
import ErrorState from '../components/ErrorState';
import ConfirmationModal from '../components/ConfirmationModal';
import QrCodeDisplay from '../components/QrCodeDisplay';
import { FormInput, FormSelect, FormTextarea } from '../components/FormFields';
import { formatCurrency, formatDate, formatDateTime } from '../utils/formatters';

function buildBookingTimeline(booking) {
  const status = booking?.status;
  const isClosedNegative = ['rejected', 'cancelled', 'expired'].includes(status);
  const rankMap = {
    pending: 0,
    approved: 1,
    rented: 2,
    active: 2,
    returned: 3,
    inspected: 3,
    completed: 4,
  };
  const currentRank = rankMap[status] ?? 0;

  let step2Label = '02 • Approved (Pickup QR Ready)';
  let step2Time = booking?.approvedAt;
  if (status === 'rejected') {
    step2Label = '02 • Request Rejected';
  } else if (status === 'cancelled') {
    step2Label = '02 • Booking Cancelled';
    step2Time = booking?.cancelledAt;
  } else if (status === 'expired') {
    step2Label = '02 • Booking Expired (Unpicked)';
    step2Time = booking?.expiredAt;
  }

  return [
    {
      label: '01 • Pending (Request Submitted)',
      time: booking?.createdAt,
      complete: true,
      active: status === 'pending',
    },
    {
      label: step2Label,
      time: step2Time,
      complete: !isClosedNegative && currentRank >= 1,
      active: status === 'approved' || isClosedNegative,
    },
    {
      label: '03 • Rented (Picked Up & Return QR Issued)',
      time: booking?.rentedAt,
      complete: !isClosedNegative && currentRank >= 2,
      active: status === 'rented' || status === 'active',
    },
    {
      label: '04 • Returned / Inspected',
      time: booking?.inspectedAt || booking?.returnedAt,
      complete: !isClosedNegative && currentRank >= 3,
      active: status === 'returned' || status === 'inspected',
    },
    {
      label: '05 • Completed & Settled',
      time: booking?.completedAt,
      complete: !isClosedNegative && currentRank >= 4,
      active: status === 'completed',
    },
  ];
}

export default function BookingDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [booking, setBooking] = useState(null);
  const [handover, setHandover] = useState(null);
  const [qrData, setQrData] = useState(null);
  const [receiptData, setReceiptData] = useState(null);
  const [damageReports, setDamageReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionMsg, setActionMsg] = useState('');
  const [actionErr, setActionErr] = useState('');
  const [busy, setBusy] = useState(false);

  const [confirmAction, setConfirmAction] = useState(null);
  const [reason, setReason] = useState('');

  // Manual handover pickup form
  const [pickupCondition, setPickupCondition] = useState('');
  const [pickupNotes, setPickupNotes] = useState('');
  const [pickupFiles, setPickupFiles] = useState([]);

  // Manual return inspection form
  const [returnCondition, setReturnCondition] = useState('');
  const [returnNotes, setReturnNotes] = useState('');
  const [returnFiles, setReturnFiles] = useState([]);
  const [returnDamage, setReturnDamage] = useState(false);
  const [returnDamageSummary, setReturnDamageSummary] = useState('');

  // Damage report form
  const [damageDesc, setDamageDesc] = useState('');
  const [damageSeverity, setDamageSeverity] = useState('minor');
  const [damageFiles, setDamageFiles] = useState([]);

  const fetchBooking = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get(`/bookings/${id}`);
      const loadedBooking = res.data.booking;
      setBooking(loadedBooking);
      setHandover(res.data.handoverRecord);
      setDamageReports(res.data.damageReports || []);

      if (
        ['approved', 'rented', 'active', 'returned', 'inspected', 'completed', 'cancelled', 'expired'].includes(
          loadedBooking?.status
        )
      ) {
        try {
          const qrRes = await handoverApi.getQr(id);
          setQrData(qrRes.data);
        } catch {
          setQrData(null);
        }
      } else {
        setQrData(null);
      }

      try {
        const recRes = await bookingApi.getReceipt(id);
        setReceiptData(recRes.data?.receipt || null);
      } catch {
        setReceiptData(null);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchBooking();
  }, [fetchBooking]);

  const runAction = async (fn, successText) => {
    setActionErr('');
    setActionMsg('');
    setBusy(true);
    try {
      await fn();
      setActionMsg(successText);
      await fetchBooking();
    } catch (err) {
      setActionErr(err.message);
    } finally {
      setBusy(false);
      setConfirmAction(null);
    }
  };

  const handlePickupSubmit = async (e) => {
    e.preventDefault();
    const formData = new FormData();
    formData.append('bookingId', booking._id);
    formData.append('pickupCondition', pickupCondition);
    formData.append('pickupNotes', pickupNotes);
    for (const file of pickupFiles) formData.append('pickupImages', file);

    await runAction(
      () => api.postForm('/handover', formData),
      'Equipment pickup handover recorded. Return QR issued to customer.'
    );
  };

  const handleReturnSubmit = async (e) => {
    e.preventDefault();
    const formData = new FormData();
    formData.append('returnCondition', returnCondition);
    formData.append('returnNotes', returnNotes);
    formData.append('damageReported', String(returnDamage));
    if (returnDamage && returnDamageSummary.trim()) {
      formData.append('damageSummary', returnDamageSummary.trim());
    }
    for (const file of returnFiles) formData.append('returnImages', file);

    await runAction(
      () => api.patchForm(`/handover/${booking._id}/return`, formData),
      returnDamage
        ? 'Return recorded with damage report. Equipment locked until cleared by admin.'
        : 'Equipment return inspection recorded.'
    );
  };

  const handleDamageSubmit = async (e) => {
    e.preventDefault();
    const formData = new FormData();
    formData.append('bookingId', booking._id);
    formData.append('description', damageDesc);
    formData.append('severity', damageSeverity);
    for (const file of damageFiles) formData.append('images', file);

    await runAction(async () => {
      await api.postForm('/damage-reports', formData);
      setDamageDesc('');
      setDamageFiles([]);
    }, 'Damage report submitted and equipment locked in maintenance until cleared by admin.');
  };

  if (loading) {
    return (
      <section className="section">
        <div className="container">
          <LoadingState message="Loading booking details..." count={2} />
        </div>
      </section>
    );
  }
  if (error) return <ErrorState message={error} onRetry={fetchBooking} />;
  if (!booking) return null;

  const isOperatorOrAdmin = user?.role === 'operator' || user?.role === 'admin';
  const isCustomerOwner = user?.role === 'customer' && booking.customerId?._id === user?._id;
  const isRentedState = booking.status === 'rented' || booking.status === 'active';
  const isReturnInspectable = booking.status === 'returned' || booking.status === 'inspected';
  const timeline = buildBookingTimeline(booking);

  return (
    <div>
      <button
        type="button"
        onClick={() => navigate(-1)}
        className="btn btn-outline btn-sm"
        style={{ marginBottom: 18 }}
      >
        <ArrowLeft size={15} />
        <span>Back</span>
      </button>

      <div className="dashboard-header">
        <div>
          <h1 className="page-title">Booking Details</h1>
          <p className="page-subtitle font-mono" style={{ fontSize: '0.84rem' }}>
            ID: {booking._id}
          </p>
        </div>
        <StatusBadge status={booking.status} />
      </div>

      {actionMsg && <div className="alert alert-success">{actionMsg}</div>}
      {actionErr && <div className="alert alert-error">{actionErr}</div>}

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
          gap: 20,
          marginBottom: 24,
        }}
      >
        <div className="card">
          <div className="card-body" style={{ display: 'grid', gap: 10, fontSize: '0.9rem' }}>
            <h2 className="equipment-title" style={{ marginBottom: 4 }}>
              Rental Summary
            </h2>
            <div>
              <span style={{ color: 'var(--text-muted)' }}>Equipment: </span>
              <strong style={{ color: 'var(--text-primary)' }}>{booking.equipmentId?.name}</strong>{' '}
              <span style={{ color: 'var(--text-secondary)' }}>({booking.equipmentId?.category})</span>
            </div>
            <div>
              <span style={{ color: 'var(--text-muted)' }}>Rental Window: </span>
              <strong className="font-mono">{formatDate(booking.startDate)}</strong> to{' '}
              <strong className="font-mono">{formatDate(booking.endDate)}</strong>
            </div>
            <div>
              <span style={{ color: 'var(--text-muted)' }}>Quantity: </span>
              <strong className="font-mono">{booking.quantity}</strong> unit(s)
            </div>
            <div>
              <span style={{ color: 'var(--text-muted)' }}>Rate Snapshot: </span>
              <strong className="font-mono">{formatCurrency(booking.pricePerDaySnapshot)}</strong> / day
            </div>
            {booking.accessories?.length > 0 && (
              <div>
                <span style={{ color: 'var(--text-muted)' }}>Optional Add-Ons:</span>
                <ul style={{ margin: '6px 0 0 18px', color: 'var(--text-secondary)' }}>
                  {booking.accessories.map((acc, index) => (
                    <li key={acc.accessoryId || index}>
                      {acc.name}{' '}
                      <span className="font-mono" style={{ color: 'var(--accent)' }}>
                        (+{formatCurrency(acc.pricePerDaySnapshot)}/day)
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <div>
              <span style={{ color: 'var(--text-muted)' }}>Total Rental Amount: </span>
              <strong className="price-mono" style={{ fontSize: '1.08rem', color: 'var(--accent)' }}>
                {formatCurrency(booking.totalAmount)}
              </strong>
            </div>
            <div>
              <span style={{ color: 'var(--text-muted)' }}>Customer: </span>
              <strong>{booking.customerId?.name}</strong> ({booking.customerId?.email})
            </div>
            <div>
              <span style={{ color: 'var(--text-muted)' }}>Pickup Hub Contact: </span>
              <strong>{booking.operatorId?.name}</strong> ({booking.operatorId?.phone || 'N/A'})
            </div>
            {booking.notes && (
              <div style={{ color: 'var(--text-secondary)' }}>Notes: {booking.notes}</div>
            )}
            {booking.rejectionReason && (
              <div className="alert alert-error" style={{ marginBottom: 0 }}>
                Rejection Reason: {booking.rejectionReason}
              </div>
            )}
            {booking.cancellationReason && (
              <div className="alert alert-warning" style={{ marginBottom: 0 }}>
                Cancellation Reason: {booking.cancellationReason}
              </div>
            )}
          </div>
        </div>

        <div className="card">
          <div className="card-body" style={{ display: 'grid', gap: 16 }}>
            <h2 className="equipment-title">Rental Lifecycle &amp; Actions</h2>

            <div className="timeline-list">
              {timeline.map((step) => (
                <div
                  key={step.label}
                  className={`timeline-step ${step.complete ? 'is-complete' : ''} ${step.active ? 'is-active' : ''}`}
                  style={{ justifyContent: 'space-between' }}
                >
                  <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    {step.complete ? <Check size={15} color="var(--status-green)" /> : <Circle size={13} />}
                    <span>{step.label}</span>
                  </span>
                  {step.time && (
                    <span className="font-mono" style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                      {formatDateTime(step.time)}
                    </span>
                  )}
                </div>
              ))}
            </div>

            {isOperatorOrAdmin && booking.status === 'pending' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <Button
                  variant="success"
                  loading={busy}
                  onClick={() =>
                    runAction(
                      () => api.patch(`/bookings/${booking._id}/approve`, {}),
                      'Booking approved and single-use Pickup QR sent to customer dashboard.'
                    )
                  }
                >
                  Approve Booking Request
                </Button>
                <FormInput
                  id="rejectReason"
                  label="Rejection Reason (optional)"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Equipment under maintenance..."
                />
                <Button
                  variant="danger"
                  disabled={busy}
                  onClick={() => setConfirmAction('reject')}
                >
                  Reject Booking Request
                </Button>
              </div>
            )}

            {isCustomerOwner && ['pending', 'approved'].includes(booking.status) && (
              <div>
                <FormInput
                  id="cancelReason"
                  label="Cancellation Reason (optional)"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Plans changed..."
                />
                <Button
                  variant="danger"
                  disabled={busy}
                  onClick={() => setConfirmAction('cancel')}
                >
                  Cancel My Booking
                </Button>
              </div>
            )}

            {isOperatorOrAdmin && isReturnInspectable && (
              <Button
                variant="success"
                loading={busy}
                onClick={() =>
                  runAction(
                    () => api.patch(`/bookings/${booking._id}/complete`, {}),
                    'Booking marked as completed!'
                  )
                }
              >
                Mark Booking Completed
              </Button>
            )}

            {!['pending', 'approved', 'returned', 'inspected'].includes(booking.status) && (
              <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem' }}>
                Current status is <strong style={{ color: 'var(--text-primary)' }}>{booking.status}</strong>.
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Customer-Only QR Pass (never exposed on Admin UI) */}
      {qrData && (
        <div id="qr-pass" className="card" style={{ marginBottom: 24 }}>
          <div className="card-body" style={{ display: 'grid', gap: 16 }}>
            {isCustomerOwner ? (
              <QrCodeDisplay
                qrData={qrData}
                title={
                  qrData.activePurpose === 'return'
                    ? 'Single-Use Return QR Pass (Show Admin on Return)'
                    : 'Single-Use Pickup QR Pass (Show Admin at Pickup)'
                }
              />
            ) : (
              <div style={{ display: 'grid', gap: 12 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                  <div>
                    <h2 className="equipment-title">Customer QR Verification Status</h2>
                    <p style={{ fontSize: '0.84rem', color: 'var(--text-secondary)', marginTop: 4 }}>
                      {qrData.customerOnlyNotice ||
                        'QR codes are displayed exclusively in the customer dashboard for security.'}
                    </p>
                  </div>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <span className="badge badge-blue">Pickup QR: {qrData.pickupQr?.status || 'none'}</span>
                    <span className="badge badge-indigo">Return QR: {qrData.returnQr?.status || 'none'}</span>
                  </div>
                </div>
                {(booking.status === 'approved' || isRentedState) && (
                  <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                    <Link to={`/admin/handovers/${booking._id}`} className="btn btn-primary btn-sm">
                      <QrCode size={15} />
                      <span>Open Admin Camera QR Scanner</span>
                    </Link>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      loading={busy}
                      onClick={() =>
                        runAction(
                          () => handoverApi.regenerateQr(booking._id),
                          'New single-use QR generated for the customer dashboard. Previous QR was revoked.'
                        )
                      }
                    >
                      <RefreshCw size={14} />
                      <span>Regenerate Customer QR</span>
                    </Button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Digital Rental Receipt & Charge Breakdown */}
      {receiptData && (
        <div id="receipt" className="card" style={{ marginBottom: 24 }}>
          <div className="card-body" style={{ display: 'grid', gap: 14 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Receipt size={18} color="var(--accent)" />
                <div>
                  <h2 className="equipment-title">Digital Rental Receipt &amp; Fee Breakdown</h2>
                  <div className="font-mono" style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                    Receipt #{receiptData.receiptNumber} • Issued {formatDateTime(receiptData.issuedAt)}
                  </div>
                </div>
              </div>
              <Button type="button" variant="outline" size="sm" onClick={() => window.print()}>
                <Printer size={14} />
                <span>Print Receipt</span>
              </Button>
            </div>

            <div style={{ display: 'grid', gap: 8, fontSize: '0.88rem' }}>
              <div className="hero-slot-row">
                <span>
                  Base Rental ({receiptData.breakdown.plannedDays} day(s) × {receiptData.quantity}{' '}
                  unit(s) @ {formatCurrency(receiptData.breakdown.dailyUnitRate)}/day)
                </span>
                <strong className="font-mono">{formatCurrency(receiptData.breakdown.baseRentalAmount)}</strong>
              </div>
              {receiptData.breakdown.accessoriesAmount > 0 && (
                <div className="hero-slot-row">
                  <span>Camera Lenses &amp; Accessories ({receiptData.accessories.length} item(s))</span>
                  <strong className="font-mono">{formatCurrency(receiptData.breakdown.accessoriesAmount)}</strong>
                </div>
              )}
              <div className="hero-slot-row">
                <span>
                  Late Return Fee ({receiptData.breakdown.lateDays} late day(s) @{' '}
                  {formatCurrency(receiptData.breakdown.lateFeePerDay)}/day)
                </span>
                <strong
                  className="font-mono"
                  style={{ color: receiptData.breakdown.lateFeeAmount > 0 ? 'var(--status-amber)' : 'var(--text-primary)' }}
                >
                  {formatCurrency(receiptData.breakdown.lateFeeAmount)}
                </strong>
              </div>
              {receiptData.breakdown.damageFeeAmount > 0 && (
                <div className="hero-slot-row">
                  <span>Damage Assessment Fee</span>
                  <strong className="font-mono" style={{ color: 'var(--status-red)' }}>
                    {formatCurrency(receiptData.breakdown.damageFeeAmount)}
                  </strong>
                </div>
              )}
              <div
                className="hero-slot-row"
                style={{ borderColor: 'var(--accent-border)', background: 'var(--accent-subtle)' }}
              >
                <strong>Final Total Amount</strong>
                <strong className="price-mono" style={{ fontSize: '1.1rem', color: 'var(--accent)' }}>
                  {formatCurrency(receiptData.breakdown.finalTotalAmount)}
                </strong>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Manual Pickup Fallback for Operator/Admin */}
      {isOperatorOrAdmin && booking.status === 'approved' && (
        <div className="card" style={{ marginBottom: 24 }}>
          <div className="card-body">
            <h2 className="equipment-title" style={{ marginBottom: 16 }}>
              Manual Equipment Pickup Fallback
            </h2>
            <form onSubmit={handlePickupSubmit}>
              <FormInput
                id="pickupCondition"
                label="Pickup Condition"
                placeholder="e.g. Clean, fully charged, all accessories included"
                value={pickupCondition}
                onChange={(e) => setPickupCondition(e.target.value)}
                required
              />
              <FormTextarea
                id="pickupNotes"
                label="Handover Notes"
                value={pickupNotes}
                onChange={(e) => setPickupNotes(e.target.value)}
              />
              <div className="form-group">
                <label htmlFor="pickupImages" className="form-label">
                  Pickup Photos (PNG/JPG/WEBP, optional)
                </label>
                <input
                  id="pickupImages"
                  type="file"
                  className="form-control"
                  multiple
                  accept="image/png,image/jpeg,image/webp"
                  onChange={(e) => setPickupFiles(Array.from(e.target.files || []))}
                />
              </div>
              <Button type="submit" variant="primary" loading={busy}>
                Record Pickup &amp; Mark Rented
              </Button>
            </form>
          </div>
        </div>
      )}

      {/* Manual Return Inspection Fallback for Operator/Admin */}
      {isOperatorOrAdmin && isRentedState && (
        <div className="card" style={{ marginBottom: 24 }}>
          <div className="card-body">
            <h2 className="equipment-title" style={{ marginBottom: 16 }}>
              Manual Return Inspection Fallback
            </h2>
            <form onSubmit={handleReturnSubmit}>
              <FormInput
                id="returnCondition"
                label="Return Condition"
                placeholder="e.g. Returned in good working condition"
                value={returnCondition}
                onChange={(e) => setReturnCondition(e.target.value)}
                required
              />
              <FormTextarea
                id="returnNotes"
                label="Return Inspection Notes"
                value={returnNotes}
                onChange={(e) => setReturnNotes(e.target.value)}
              />
              <label className="accessory-option" style={{ marginBottom: 14 }}>
                <span style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                  <input
                    type="checkbox"
                    checked={returnDamage}
                    onChange={(e) => setReturnDamage(e.target.checked)}
                  />
                  <span>Equipment returned damaged (locks item in maintenance until admin clears)</span>
                </span>
              </label>
              {returnDamage && (
                <FormInput
                  id="returnDamageSummary"
                  label="Damage Summary"
                  placeholder="Describe scratch, dent, lens crack, etc."
                  value={returnDamageSummary}
                  onChange={(e) => setReturnDamageSummary(e.target.value)}
                />
              )}
              <div className="form-group">
                <label htmlFor="returnImages" className="form-label">
                  Return Photos (PNG/JPG/WEBP, optional)
                </label>
                <input
                  id="returnImages"
                  type="file"
                  className="form-control"
                  multiple
                  accept="image/png,image/jpeg,image/webp"
                  onChange={(e) => setReturnFiles(Array.from(e.target.files || []))}
                />
              </div>
              <Button type="submit" variant="primary" loading={busy}>
                Record Return Inspection
              </Button>
            </form>
          </div>
        </div>
      )}

      {/* Handover History Display */}
      {handover && (
        <div className="card" style={{ marginBottom: 24 }}>
          <div className="card-body" style={{ display: 'grid', gap: 10 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <h2 className="equipment-title">Handover &amp; Return Inspection Record</h2>
              <span className="badge badge-blue">
                {handover.handoverMethod === 'qr' ? 'Verified via QR Scan' : 'Manual Handover'}
              </span>
            </div>
            <div>
              <strong>Pickup Date:</strong>{' '}
              <span className="font-mono">{formatDateTime(handover.pickupDate)}</span> —{' '}
              <strong>Condition:</strong> {handover.pickupCondition}
            </div>
            {handover.verifiedByAdminId && (
              <div style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
                Pickup Verified By: <strong>{handover.verifiedByAdminId.name}</strong> (
                {handover.verifiedByAdminId.email})
              </div>
            )}
            {handover.pickupNotes && (
              <div style={{ color: 'var(--text-secondary)' }}>Pickup Remarks: {handover.pickupNotes}</div>
            )}
            {handover.pickupImages?.length > 0 && (
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {handover.pickupImages.map((img) => (
                  <img
                    key={img}
                    src={resolveImageUrl(img)}
                    alt="Pickup condition"
                    style={{
                      width: 104,
                      height: 76,
                      objectFit: 'cover',
                      borderRadius: 8,
                      border: '1px solid var(--border-default)',
                    }}
                  />
                ))}
              </div>
            )}

            {handover.returnDate && (
              <>
                <div style={{ marginTop: 8 }}>
                  <strong>Return Date:</strong>{' '}
                  <span className="font-mono">{formatDateTime(handover.returnDate)}</span> —{' '}
                  <strong>Condition:</strong> {handover.returnCondition}
                </div>
                {handover.returnVerifiedByAdminId && (
                  <div style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
                    Return Inspected By: <strong>{handover.returnVerifiedByAdminId.name}</strong> (
                    {handover.returnVerifiedByAdminId.email})
                  </div>
                )}
                {handover.returnNotes && (
                  <div style={{ color: 'var(--text-secondary)' }}>Return Remarks: {handover.returnNotes}</div>
                )}
                {handover.damageReported && (
                  <div className="alert alert-error" style={{ marginBottom: 0 }}>
                    Damage Reported During Return: {handover.damageSummary}
                  </div>
                )}
                {handover.returnImages?.length > 0 && (
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    {handover.returnImages.map((img) => (
                      <img
                        key={img}
                        src={resolveImageUrl(img)}
                        alt="Return condition"
                        style={{
                          width: 104,
                          height: 76,
                          objectFit: 'cover',
                          borderRadius: 8,
                          border: '1px solid var(--border-default)',
                        }}
                      />
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}

      {/* Damage Reporting for Operator/Admin */}
      {isOperatorOrAdmin && ['rented', 'active', 'returned', 'inspected', 'completed'].includes(booking.status) && (
        <div className="card" style={{ marginBottom: 24 }}>
          <div className="card-body">
            <h2 className="equipment-title" style={{ marginBottom: 16 }}>
              Submit Damage Report
            </h2>
            <form onSubmit={handleDamageSubmit}>
              <FormSelect
                id="severity"
                label="Severity"
                value={damageSeverity}
                onChange={(e) => setDamageSeverity(e.target.value)}
                options={[
                  { value: 'minor', label: 'Minor' },
                  { value: 'moderate', label: 'Moderate' },
                  { value: 'severe', label: 'Severe' },
                ]}
              />
              <FormTextarea
                id="damageDesc"
                label="Damage Description"
                placeholder="Describe observed damage clearly..."
                value={damageDesc}
                onChange={(e) => setDamageDesc(e.target.value)}
                required
              />
              <div className="form-group">
                <label htmlFor="damageImages" className="form-label">
                  Damage Evidence Photos
                </label>
                <input
                  id="damageImages"
                  type="file"
                  className="form-control"
                  multiple
                  accept="image/png,image/jpeg,image/webp"
                  onChange={(e) => setDamageFiles(Array.from(e.target.files || []))}
                />
              </div>
              <Button type="submit" variant="danger" loading={busy}>
                Submit Damage Report &amp; Lock Equipment
              </Button>
            </form>
          </div>
        </div>
      )}

      {damageReports.length > 0 && (
        <div className="card">
          <div className="card-body">
            <h2 className="equipment-title" style={{ marginBottom: 12 }}>
              Damage Reports for This Booking
            </h2>
            <div style={{ display: 'grid', gap: 12 }}>
              {damageReports.map((rep) => (
                <div
                  key={rep._id}
                  style={{
                    padding: 14,
                    border: '1px solid var(--border-default)',
                    background: 'var(--surface-2)',
                    borderRadius: 8,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                    <StatusBadge status={rep.severity} />
                    <StatusBadge status={rep.status} />
                  </div>
                  <p style={{ fontSize: '0.9rem' }}>{rep.description}</p>
                  {rep.resolutionNotes && (
                    <p style={{ fontSize: '0.84rem', color: 'var(--text-secondary)', marginTop: 6 }}>
                      Resolution: {rep.resolutionNotes}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      <ConfirmationModal
        open={Boolean(confirmAction)}
        title={confirmAction === 'reject' ? 'Reject Booking Request?' : 'Cancel Booking?'}
        message={
          confirmAction === 'reject'
            ? 'This will reject the booking request and release the reserved equipment dates.'
            : 'This will cancel your booking and release the reserved equipment.'
        }
        confirmLabel={confirmAction === 'reject' ? 'Reject' : 'Cancel Booking'}
        variant="danger"
        loading={busy}
        onCancel={() => setConfirmAction(null)}
        onConfirm={() => {
          if (confirmAction === 'reject') {
            runAction(
              () => api.patch(`/bookings/${booking._id}/reject`, { reason }),
              'Booking rejected.'
            );
          } else {
            runAction(
              () => api.patch(`/bookings/${booking._id}/cancel`, { reason }),
              'Booking cancelled.'
            );
          }
        }}
      />
    </div>
  );
}
