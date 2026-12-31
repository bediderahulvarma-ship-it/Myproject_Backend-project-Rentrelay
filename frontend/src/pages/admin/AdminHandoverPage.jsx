import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  Lock,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { bookingApi, handoverApi } from '../../services/api';
import DashboardHeader from '../../components/DashboardHeader';
import StatusBadge from '../../components/StatusBadge';
import Button from '../../components/Button';
import LoadingState from '../../components/LoadingState';
import ErrorState from '../../components/ErrorState';
import QrScannerPanel from '../../components/QrScannerPanel';
import { CustomSelect, FormInput, FormSelect, FormTextarea } from '../../components/FormFields';
import { formatCurrency, formatDate, formatDateTime } from '../../utils/formatters';

const PICKUP_CHECKLIST = [
  'Customer identity verified at pickup desk',
  'Physical body & exterior inspection passed',
  'Power, battery, or fuel level checked',
  'Safety accessories & documents handed over',
];

const RETURN_CHECKLIST = [
  'Equipment body & lens/parts inspected on return',
  'All included accessories & cables returned',
  'Battery / fuel / storage check completed',
  'Final charges & late fee reviewed with customer',
];

export default function AdminHandoverPage() {
  const { bookingId: routeBookingId } = useParams();
  const navigate = useNavigate();

  const [bookings, setBookings] = useState([]);
  const [selectedId, setSelectedId] = useState(routeBookingId || '');
  const [booking, setBooking] = useState(null);
  const [handover, setHandover] = useState(null);
  const [qrStatusInfo, setQrStatusInfo] = useState(null);

  const [scannedPayload, setScannedPayload] = useState('');
  const [verifiedPurpose, setVerifiedPurpose] = useState('');
  const [estimatedSettlement, setEstimatedSettlement] = useState(null);
  const [duplicateWarning, setDuplicateWarning] = useState('');
  const [verifyNotice, setVerifyNotice] = useState('');
  const [actionError, setActionError] = useState('');
  const [actionSuccess, setActionSuccess] = useState('');

  // Pickup inspection state
  const [pickupChecklist, setPickupChecklist] = useState(PICKUP_CHECKLIST);
  const [accessoriesState, setAccessoriesState] = useState([]);
  const [pickupCondition, setPickupCondition] = useState(
    'Verified in good working order during pickup QR inspection.'
  );
  const [pickupNotes, setPickupNotes] = useState('');
  const [pickupFiles, setPickupFiles] = useState([]);

  // Return inspection state
  const [returnChecklist, setReturnChecklist] = useState(RETURN_CHECKLIST);
  const [returnCondition, setReturnCondition] = useState(
    'Returned and inspected in good working condition.'
  );
  const [returnNotes, setReturnNotes] = useState('');
  const [returnFiles, setReturnFiles] = useState([]);
  const [damageReported, setDamageReported] = useState(false);
  const [damageSeverity, setDamageSeverity] = useState('minor');
  const [damageSummary, setDamageSummary] = useState('');
  const [damageFeeAmount, setDamageFeeAmount] = useState('0');
  const [markCompleted, setMarkCompleted] = useState(true);

  const [loadingList, setLoadingList] = useState(true);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [busy, setBusy] = useState(false);

  const loadBookingsList = useCallback(async () => {
    setLoadingList(true);
    try {
      const res = await bookingApi.list({ limit: 100 });
      const all = res.data?.bookings || [];
      const handoverRelevant = all.filter((b) =>
        ['approved', 'rented', 'active', 'returned', 'inspected', 'completed'].includes(b.status)
      );
      setBookings(handoverRelevant);
      if (!selectedId && handoverRelevant.length > 0) {
        const preferred =
          handoverRelevant.find((b) => b.status === 'approved') ||
          handoverRelevant.find((b) => b.status === 'rented' || b.status === 'active') ||
          handoverRelevant[0];
        setSelectedId(preferred._id);
      }
    } catch (err) {
      setActionError(err.message);
    } finally {
      setLoadingList(false);
    }
  }, [selectedId]);

  const loadBookingDetail = useCallback(async (id) => {
    if (!id) return;
    setLoadingDetail(true);
    setActionError('');
    try {
      const [detailRes, qrRes] = await Promise.all([
        bookingApi.getById(id),
        handoverApi.getQr(id).catch(() => ({ data: null })),
      ]);
      const loaded = detailRes.data?.booking || null;
      const loadedHandover = detailRes.data?.handoverRecord || null;
      setBooking(loaded);
      setHandover(loadedHandover);
      setQrStatusInfo(qrRes?.data || null);
      setAccessoriesState(
        (loaded?.accessories || []).map((acc) => ({
          accessoryId: acc.accessoryId,
          name: acc.name,
          verified: true,
        }))
      );
      if (['returned', 'inspected', 'completed'].includes(loaded?.status)) {
        setDuplicateWarning(
          `Return handover was already completed on ${formatDateTime(loadedHandover?.returnDate || loaded?.returnedAt)}.`
        );
      } else {
        setDuplicateWarning('');
      }
    } catch (err) {
      setActionError(err.message);
    } finally {
      setLoadingDetail(false);
    }
  }, []);

  useEffect(() => {
    loadBookingsList();
  }, [loadBookingsList]);

  useEffect(() => {
    if (routeBookingId) {
      setSelectedId(routeBookingId);
    }
  }, [routeBookingId]);

  useEffect(() => {
    if (selectedId) {
      loadBookingDetail(selectedId);
    }
  }, [selectedId, loadBookingDetail]);

  const handleToggleChecklistItem = (listSetter, label) => {
    listSetter((prev) =>
      prev.includes(label) ? prev.filter((item) => item !== label) : [...prev, label]
    );
  };

  const handleToggleAccessoryCheck = (idx) => {
    setAccessoriesState((prev) =>
      prev.map((item, index) => (index === idx ? { ...item, verified: !item.verified } : item))
    );
  };

  const handleQrDetected = async (rawPayload) => {
    setScannedPayload(rawPayload);
    setActionError('');
    setActionSuccess('');
    setVerifyNotice('');
    setDuplicateWarning('');
    setEstimatedSettlement(null);
    setBusy(true);

    try {
      const res = await handoverApi.verifyQr({ qrPayload: rawPayload });
      const verifiedBooking = res.data?.booking;
      const purpose = res.data?.purpose || 'pickup';
      setVerifiedPurpose(purpose);
      setEstimatedSettlement(res.data?.estimatedSettlement || null);

      if (verifiedBooking?._id) {
        setSelectedId(verifiedBooking._id);
        navigate(`/admin/handovers/${verifiedBooking._id}`, { replace: true });
      }
      if (res.data?.alreadyCompleted) {
        setDuplicateWarning(
          res.data?.warning || 'Handover has already been completed. Duplicate scan blocked.'
        );
      } else if (purpose === 'return') {
        setVerifyNotice(
          'Customer Return QR verified. Inspect equipment condition, review any late fees or damage, and confirm return.'
        );
      } else {
        setVerifyNotice(
          'Customer Pickup QR verified. Review checklist below and confirm equipment pickup.'
        );
      }
      if (verifiedBooking) setBooking(verifiedBooking);
      if (res.data?.handover) setHandover(res.data.handover);
    } catch (err) {
      if (err.status === 409) {
        setDuplicateWarning(err.message);
      } else {
        setActionError(err.message);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmPickupScan = async (e) => {
    e.preventDefault();
    if (!scannedPayload) {
      setActionError('Scan the customer Pickup QR from their dashboard first.');
      return;
    }

    setBusy(true);
    setActionError('');
    setActionSuccess('');
    setDuplicateWarning('');

    try {
      const formData = new FormData();
      formData.append('qrPayload', scannedPayload);
      formData.append('pickupCondition', pickupCondition);
      formData.append('pickupNotes', pickupNotes);
      formData.append('checklist', JSON.stringify(pickupChecklist));
      formData.append('accessoriesChecklist', JSON.stringify(accessoriesState));
      for (const file of pickupFiles) {
        formData.append('pickupImages', file);
      }

      const res = await handoverApi.scanQr(formData, true);
      setActionSuccess(
        `Pickup QR confirmed by ${res.data?.recordedBy?.name || 'Admin'} at ${formatDateTime(res.data?.handoverDate)}. Status is now Rented and a separate Return QR has been issued to the customer.`
      );
      setVerifyNotice('');
      setPickupFiles([]);
      await Promise.all([loadBookingsList(), loadBookingDetail(res.data?.booking?._id || selectedId)]);
    } catch (err) {
      if (err.status === 409) {
        setDuplicateWarning(err.message);
      } else {
        setActionError(err.message);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmReturnScan = async (e) => {
    e.preventDefault();
    if (!scannedPayload) {
      setActionError('Scan the customer Return QR from their dashboard first.');
      return;
    }

    setBusy(true);
    setActionError('');
    setActionSuccess('');
    setDuplicateWarning('');

    try {
      const formData = new FormData();
      formData.append('qrPayload', scannedPayload);
      formData.append('returnCondition', returnCondition);
      formData.append('returnNotes', returnNotes);
      formData.append('checklist', JSON.stringify(returnChecklist));
      formData.append('accessoriesChecklist', JSON.stringify(accessoriesState));
      formData.append('damageReported', String(damageReported));
      formData.append('damageSeverity', damageSeverity);
      formData.append('damageSummary', damageSummary);
      formData.append('damageFeeAmount', String(Number(damageFeeAmount) || 0));
      formData.append('markCompleted', String(markCompleted && !damageReported));
      for (const file of returnFiles) {
        formData.append('returnImages', file);
      }

      const res = await handoverApi.scanReturnQr(formData, true);
      const receiptNum = res.data?.booking?.receipt?.receiptNumber || '';
      setActionSuccess(
        damageReported
          ? `Return QR scanned. Damage report created and equipment locked in maintenance until cleared by Admin. Receipt #${receiptNum}.`
          : `Return QR confirmed at ${formatDateTime(res.data?.returnDate)}. Final total: ${formatCurrency(res.data?.booking?.totalAmount)} (Receipt #${receiptNum}).`
      );
      setVerifyNotice('');
      setReturnFiles([]);
      await Promise.all([loadBookingsList(), loadBookingDetail(res.data?.booking?._id || selectedId)]);
    } catch (err) {
      if (err.status === 409) {
        setDuplicateWarning(err.message);
      } else {
        setActionError(err.message);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleRegenerateQr = async () => {
    if (!booking?._id) return;
    setBusy(true);
    setActionError('');
    setActionSuccess('');
    try {
      const res = await handoverApi.regenerateQr(booking._id);
      setScannedPayload('');
      setActionSuccess(res.message || 'Generated fresh single-use QR in the customer dashboard.');
      await loadBookingDetail(booking._id);
    } catch (err) {
      setActionError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const isPickupStage =
    verifiedPurpose === 'pickup' || (!verifiedPurpose && booking?.status === 'approved');
  const isReturnStage =
    verifiedPurpose === 'return' ||
    (!verifiedPurpose && (booking?.status === 'rented' || booking?.status === 'active'));

  return (
    <div style={{ display: 'grid', gap: 24 }}>
      <DashboardHeader
        title="Admin QR Scanner & Handover Console"
        subtitle="Scan customer Pickup QR and Return QR passes with duplicate-scan protection and inspection tracking."
        action={
          bookings.length > 0 ? (
            <div style={{ width: 310 }}>
              <CustomSelect
                id="handover-booking-select"
                ariaLabel="Select booking for handover"
                value={selectedId}
                onChange={(e) => {
                  setSelectedId(e.target.value);
                  setScannedPayload('');
                  setVerifiedPurpose('');
                  setEstimatedSettlement(null);
                  setVerifyNotice('');
                  navigate(`/admin/handovers/${e.target.value}`);
                }}
                options={bookings.map((b) => ({
                  value: b._id,
                  label: `${b.equipmentId?.name || 'Item'} — ${b.customerId?.name || 'Customer'} (${b.status})`,
                }))}
              />
            </div>
          ) : null
        }
      />

      {duplicateWarning && (
        <div
          className="alert alert-error"
          style={{ display: 'flex', alignItems: 'center', gap: 10 }}
        >
          <AlertTriangle size={18} style={{ flexShrink: 0 }} />
          <div>
            <strong>Duplicate Handover Blocked:</strong> {duplicateWarning}
          </div>
        </div>
      )}

      {verifyNotice && (
        <div
          className="alert alert-info"
          style={{ display: 'flex', alignItems: 'center', gap: 10 }}
        >
          <ShieldCheck size={18} style={{ flexShrink: 0 }} />
          <span>{verifyNotice}</span>
        </div>
      )}

      {actionError && <div className="alert alert-error">{actionError}</div>}
      {actionSuccess && (
        <div
          className="alert alert-success"
          style={{ display: 'flex', alignItems: 'center', gap: 10 }}
        >
          <CheckCircle2 size={18} style={{ flexShrink: 0 }} />
          <span>{actionSuccess}</span>
        </div>
      )}

      <div className="grid-2">
        <QrScannerPanel onDetected={handleQrDetected} busy={busy} />

        {/* Privacy Notice Card (NO Customer QR secret shown on Admin screen!) */}
        <div className="card card-body" style={{ display: 'grid', gap: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Lock size={18} color="var(--accent)" />
            <h2 className="equipment-title">Customer-Only QR Security Policy</h2>
          </div>
          <p style={{ fontSize: '0.88rem', color: 'var(--text-secondary)', lineHeight: 1.6 }}>
            Pickup and Return QR passes are displayed <strong>only inside the Customer&apos;s dashboard</strong> to prevent unauthorized self-scanning. Ask the customer to show their QR pass in front of the scanner.
          </p>

          {loadingList || loadingDetail ? (
            <LoadingState message="Loading booking QR status..." count={1} />
          ) : !booking ? (
            <ErrorState message="No approved or rented bookings available yet." />
          ) : (
            <div style={{ display: 'grid', gap: 10 }}>
              <div className="hero-slot-row">
                <span>Pickup QR Status</span>
                <StatusBadge status={qrStatusInfo?.pickupQr?.status || 'none'} />
              </div>
              <div className="hero-slot-row">
                <span>Return QR Status</span>
                <StatusBadge status={qrStatusInfo?.returnQr?.status || 'none'} />
              </div>

              {(booking.status === 'approved' || booking.status === 'rented' || booking.status === 'active') && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleRegenerateQr}
                  loading={busy}
                >
                  <RefreshCw size={14} />
                  <span>
                    {booking.status === 'approved'
                      ? 'Regenerate Customer Pickup QR'
                      : 'Regenerate Customer Return QR'}
                  </span>
                </Button>
              )}
            </div>
          )}
        </div>
      </div>

      {booking && (
        <div className="grid-2">
          <div className="card card-body" style={{ display: 'grid', gap: 12 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h2 className="equipment-title">Booking, Customer &amp; Equipment</h2>
              <StatusBadge status={booking.status} />
            </div>

            <div style={{ fontSize: '0.88rem', display: 'grid', gap: 8 }}>
              <div>
                <span style={{ color: 'var(--text-muted)' }}>Booking ID: </span>
                <span className="font-mono">{booking._id}</span>
              </div>
              <div>
                <span style={{ color: 'var(--text-muted)' }}>Equipment: </span>
                <strong>{booking.equipmentId?.name}</strong> ({booking.equipmentId?.category}) • Qty{' '}
                <strong className="font-mono">{booking.quantity}</strong>
              </div>
              <div>
                <span style={{ color: 'var(--text-muted)' }}>Rental Window: </span>
                <span className="font-mono">
                  {formatDate(booking.startDate)} → {formatDate(booking.endDate)}
                </span>
              </div>
              <div>
                <span style={{ color: 'var(--text-muted)' }}>Total Rental: </span>
                <strong className="price-mono" style={{ color: 'var(--accent)' }}>
                  {formatCurrency(booking.totalAmount)}
                </strong>
              </div>
              <hr style={{ borderColor: 'var(--border-subtle)', margin: '4px 0' }} />
              <div>
                <span style={{ color: 'var(--text-muted)' }}>Customer: </span>
                <strong>{booking.customerId?.name}</strong> ({booking.customerId?.email})
              </div>
              <div>
                <span style={{ color: 'var(--text-muted)' }}>Customer Phone: </span>
                <span className="font-mono">{booking.customerId?.phone || 'Not provided'}</span>
              </div>
            </div>

            {estimatedSettlement && isReturnStage && (
              <div className="alert alert-info" style={{ marginBottom: 0 }}>
                Estimated Return Settlement:{' '}
                <strong className="font-mono">
                  {formatCurrency(estimatedSettlement.finalTotalAmount)}
                </strong>{' '}
                (Late Days: <strong className="font-mono">{estimatedSettlement.pricingBreakdown.lateDays}</strong>,
                Late Fee:{' '}
                <strong className="font-mono">
                  {formatCurrency(estimatedSettlement.pricingBreakdown.lateFeeAmount)}
                </strong>)
              </div>
            )}

            {handover && (
              <div
                style={{
                  marginTop: 6,
                  padding: 14,
                  borderRadius: 10,
                  background: 'var(--surface-2)',
                  border: '1px solid var(--border-default)',
                  display: 'grid',
                  gap: 6,
                  fontSize: '0.86rem',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <strong>Recorded Handover Details</strong>
                  <StatusBadge status={handover.handoverMethod === 'qr' ? 'completed' : 'active'} />
                </div>
                <div>
                  Pickup Date: <strong className="font-mono">{formatDateTime(handover.pickupDate)}</strong>
                </div>
                <div>
                  Pickup Verified By:{' '}
                  <strong>
                    {handover.verifiedByAdminId?.name || handover.operatorId?.name || 'Admin'}
                  </strong>
                </div>
                <div>Pickup Condition: {handover.pickupCondition}</div>
                {handover.returnDate && (
                  <>
                    <hr style={{ borderColor: 'var(--border-subtle)', margin: '4px 0' }} />
                    <div>
                      Return Date: <strong className="font-mono">{formatDateTime(handover.returnDate)}</strong>
                    </div>
                    <div>
                      Return Verified By:{' '}
                      <strong>{handover.returnVerifiedByAdminId?.name || 'Admin'}</strong>
                    </div>
                    <div>Return Condition: {handover.returnCondition}</div>
                  </>
                )}
              </div>
            )}

            <div>
              <Link to={`/bookings/${booking._id}`} className="btn btn-outline btn-sm">
                View Full Booking &amp; Digital Receipt
              </Link>
            </div>
          </div>

          <div className="card card-body">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14 }}>
              <ClipboardCheck size={18} color="var(--accent)" />
              <h2 className="equipment-title">
                {isReturnStage
                  ? 'Return QR Inspection & Settlement'
                  : 'Pickup QR Inspection & Release'}
              </h2>
            </div>

            {isReturnStage ? (
              <form onSubmit={handleConfirmReturnScan} style={{ display: 'grid', gap: 14 }}>
                <div style={{ display: 'grid', gap: 8 }}>
                  <div className="form-label" style={{ marginBottom: 0 }}>
                    Return Inspection Checklist
                  </div>
                  {RETURN_CHECKLIST.map((item) => (
                    <label key={item} className="accessory-option" style={{ padding: '10px 12px' }}>
                      <span style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                        <input
                          type="checkbox"
                          checked={returnChecklist.includes(item)}
                          onChange={() => handleToggleChecklistItem(setReturnChecklist, item)}
                        />
                        <span style={{ fontSize: '0.86rem' }}>{item}</span>
                      </span>
                    </label>
                  ))}
                </div>

                {accessoriesState.length > 0 && (
                  <div style={{ display: 'grid', gap: 8 }}>
                    <div className="form-label" style={{ marginBottom: 0 }}>
                      Returned Accessories Verification
                    </div>
                    {accessoriesState.map((acc, idx) => (
                      <label
                        key={acc.accessoryId || acc.name}
                        className={`accessory-option ${acc.verified ? 'is-selected' : ''}`}
                        style={{ padding: '10px 12px' }}
                      >
                        <span style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                          <input
                            type="checkbox"
                            checked={acc.verified}
                            onChange={() => handleToggleAccessoryCheck(idx)}
                          />
                          <span style={{ fontSize: '0.86rem' }}>{acc.name}</span>
                        </span>
                        <span className="badge badge-green">Returned</span>
                      </label>
                    ))}
                  </div>
                )}

                <FormInput
                  id="qr-return-condition"
                  label="Return Condition Summary"
                  value={returnCondition}
                  onChange={(e) => setReturnCondition(e.target.value)}
                  required
                />

                <FormTextarea
                  id="qr-return-notes"
                  label="Return Inspection Remarks (Optional)"
                  placeholder="Odometer reading, battery health, lens glass notes..."
                  value={returnNotes}
                  onChange={(e) => setReturnNotes(e.target.value)}
                />

                <div className="form-group">
                  <label htmlFor="qr-return-photos" className="form-label">
                    Return Inspection Photos (Optional)
                  </label>
                  <input
                    id="qr-return-photos"
                    type="file"
                    className="form-control"
                    multiple
                    accept="image/png,image/jpeg,image/webp"
                    onChange={(e) => setReturnFiles(Array.from(e.target.files || []))}
                  />
                </div>

                <label className="accessory-option">
                  <span style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                    <input
                      type="checkbox"
                      checked={damageReported}
                      onChange={(e) => setDamageReported(e.target.checked)}
                    />
                    <span style={{ fontSize: '0.86rem' }}>
                      Report Equipment Damage (locks equipment to maintenance until admin clears)
                    </span>
                  </span>
                </label>

                {damageReported && (
                  <div style={{ display: 'grid', gap: 10 }}>
                    <FormSelect
                      id="qr-damage-severity"
                      label="Damage Severity"
                      value={damageSeverity}
                      onChange={(e) => setDamageSeverity(e.target.value)}
                      options={[
                        { value: 'minor', label: 'Minor' },
                        { value: 'moderate', label: 'Moderate' },
                        { value: 'severe', label: 'Severe' },
                      ]}
                    />
                    <FormInput
                      id="qr-damage-summary"
                      label="Damage Description"
                      placeholder="Describe observed damage..."
                      value={damageSummary}
                      onChange={(e) => setDamageSummary(e.target.value)}
                    />
                    <FormInput
                      id="qr-damage-fee"
                      label="Damage Assessment Fee (INR)"
                      type="number"
                      min={0}
                      value={damageFeeAmount}
                      onChange={(e) => setDamageFeeAmount(e.target.value)}
                    />
                  </div>
                )}

                {!damageReported && (
                  <label className="accessory-option">
                    <span style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                      <input
                        type="checkbox"
                        checked={markCompleted}
                        onChange={(e) => setMarkCompleted(e.target.checked)}
                      />
                      <span style={{ fontSize: '0.86rem' }}>
                        Finalize &amp; mark booking Completed immediately
                      </span>
                    </span>
                  </label>
                )}

                <Button
                  type="submit"
                  variant="primary"
                  size="lg"
                  fullWidth
                  loading={busy}
                  disabled={!scannedPayload}
                >
                  Confirm Return QR Scan &amp; Issue Digital Receipt
                </Button>
              </form>
            ) : (
              <form onSubmit={handleConfirmPickupScan} style={{ display: 'grid', gap: 14 }}>
                <div style={{ display: 'grid', gap: 8 }}>
                  <div className="form-label" style={{ marginBottom: 0 }}>
                    Pre-Release Pickup Checklist
                  </div>
                  {PICKUP_CHECKLIST.map((item) => (
                    <label key={item} className="accessory-option" style={{ padding: '10px 12px' }}>
                      <span style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                        <input
                          type="checkbox"
                          checked={pickupChecklist.includes(item)}
                          onChange={() => handleToggleChecklistItem(setPickupChecklist, item)}
                        />
                        <span style={{ fontSize: '0.86rem' }}>{item}</span>
                      </span>
                    </label>
                  ))}
                </div>

                {accessoriesState.length > 0 && (
                  <div style={{ display: 'grid', gap: 8 }}>
                    <div className="form-label" style={{ marginBottom: 0 }}>
                      Booked Camera Lenses &amp; Accessories Checklist
                    </div>
                    {accessoriesState.map((acc, idx) => (
                      <label
                        key={acc.accessoryId || acc.name}
                        className={`accessory-option ${acc.verified ? 'is-selected' : ''}`}
                        style={{ padding: '10px 12px' }}
                      >
                        <span style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                          <input
                            type="checkbox"
                            checked={acc.verified}
                            onChange={() => handleToggleAccessoryCheck(idx)}
                          />
                          <span style={{ fontSize: '0.86rem' }}>{acc.name}</span>
                        </span>
                        <span className="badge badge-green">Included</span>
                      </label>
                    ))}
                  </div>
                )}

                <FormInput
                  id="qr-pickup-condition"
                  label="Pickup Condition Summary"
                  value={pickupCondition}
                  onChange={(e) => setPickupCondition(e.target.value)}
                  required
                />

                <FormTextarea
                  id="qr-pickup-notes"
                  label="Admin Pickup Remarks (Optional)"
                  placeholder="Serial numbers, battery count, or helmet remarks..."
                  value={pickupNotes}
                  onChange={(e) => setPickupNotes(e.target.value)}
                />

                <div className="form-group">
                  <label htmlFor="qr-pickup-photos" className="form-label">
                    Pickup Inspection Photos (Optional)
                  </label>
                  <input
                    id="qr-pickup-photos"
                    type="file"
                    className="form-control"
                    multiple
                    accept="image/png,image/jpeg,image/webp"
                    onChange={(e) => setPickupFiles(Array.from(e.target.files || []))}
                  />
                </div>

                <Button
                  type="submit"
                  variant="primary"
                  size="lg"
                  fullWidth
                  loading={busy}
                  disabled={!scannedPayload && isPickupStage}
                >
                  {booking.status === 'approved'
                    ? 'Confirm Pickup QR & Issue Return QR'
                    : `Handover Already ${booking.status} (Test Duplicate Scan Guard)`}
                </Button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
