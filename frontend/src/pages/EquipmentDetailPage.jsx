import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, CalendarCheck, CheckCircle2, MapPin, Package, Shield } from 'lucide-react';
import { FALLBACK_IMAGES, OFFLINE_FALLBACK_IMAGE } from '../data/sampleData';
import { bookingApi, equipmentApi, resolveImageUrl } from '../services/api';
import useAuth from '../hooks/useAuth';
import StatusBadge from '../components/StatusBadge';
import FormInput from '../components/FormInput';
import { FormTextarea } from '../components/FormFields';
import Button from '../components/Button';
import LoadingState from '../components/LoadingState';
import ErrorState from '../components/ErrorState';
import EmptyState from '../components/EmptyState';
import AvailabilityCalendar from '../components/AvailabilityCalendar';
import { formatCurrency } from '../utils/formatters';

function getTodayDateString() {
  return new Date().toISOString().slice(0, 10);
}

export default function EquipmentDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, isAuthenticated } = useAuth();

  const [equipment, setEquipment] = useState(null);
  const [compatibleAccessories, setCompatibleAccessories] = useState([]);
  const [selectedAccessoryIds, setSelectedAccessoryIds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [notes, setNotes] = useState('');

  const [availability, setAvailability] = useState(null);
  const [checkingAvail, setCheckingAvail] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [bookingError, setBookingError] = useState('');
  const [bookingSuccess, setBookingSuccess] = useState(null);

  const loadDetails = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await equipmentApi.getById(id);
      setEquipment(res.data?.equipment || null);
      setCompatibleAccessories(res.data?.compatibleAccessories || []);
      setSelectedAccessoryIds([]);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadDetails();
  }, [loadDetails]);

  const handleCheckAvailability = useCallback(
    async (sDate = startDate, eDate = endDate, qty = quantity) => {
      setBookingError('');
      if (!sDate || !eDate) {
        setBookingError('Please select both start date and end date.');
        return;
      }
      if (new Date(eDate) <= new Date(sDate)) {
        setAvailability(null);
        setBookingError('End date must be after start date.');
        return;
      }
      setCheckingAvail(true);
      try {
        const res = await equipmentApi.checkAvailability(id, sDate, eDate, Number(qty || 1));
        setAvailability(res.data);
      } catch (err) {
        setAvailability(null);
        setBookingError(err.message);
      } finally {
        setCheckingAvail(false);
      }
    },
    [id, startDate, endDate, quantity]
  );

  useEffect(() => {
    if (startDate && endDate && new Date(endDate) > new Date(startDate)) {
      handleCheckAvailability(startDate, endDate, quantity);
    }
  }, [startDate, endDate, quantity, handleCheckAvailability]);

  const handleToggleAccessory = (accessoryId) => {
    setSelectedAccessoryIds((prev) =>
      prev.includes(accessoryId)
        ? prev.filter((item) => item !== accessoryId)
        : [...prev, accessoryId]
    );
  };

  const days =
    startDate && endDate && new Date(endDate) > new Date(startDate)
      ? Math.max(1, Math.ceil((new Date(endDate) - new Date(startDate)) / (24 * 60 * 60 * 1000)))
      : 0;
  const selectedAccessories = compatibleAccessories.filter((acc) =>
    selectedAccessoryIds.includes(acc._id)
  );
  const accessoriesDailyTotal = selectedAccessories.reduce(
    (sum, acc) => sum + Number(acc.pricePerDay || 0),
    0
  );
  const estimatedTotal = equipment
    ? days * (Number(quantity || 1) * equipment.pricePerDay + accessoriesDailyTotal)
    : 0;

  const handleCreateBooking = async (e) => {
    e.preventDefault();
    setBookingError('');
    setBookingSuccess(null);

    if (!startDate || !endDate) {
      setBookingError('Please select both start date and end date.');
      return;
    }
    if (new Date(endDate) <= new Date(startDate)) {
      setBookingError('End date must be after start date.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        equipmentId: id,
        startDate,
        endDate,
        quantity: Number(quantity),
        notes,
      };
      if (equipment?.category === 'Cameras' && selectedAccessoryIds.length > 0) {
        payload.accessoryIds = selectedAccessoryIds;
      }
      const res = await bookingApi.create(payload);
      setBookingSuccess(res.data?.booking);
      setTimeout(() => {
        navigate(`/bookings/${res.data.booking._id}`);
      }, 1000);
    } catch (err) {
      if (err.errors?.length) {
        setBookingError(err.errors.map((item) => item.message).join(' '));
      } else {
        setBookingError(err.message);
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <section className="section">
        <div className="container">
          <LoadingState message="Loading equipment details..." count={2} />
        </div>
      </section>
    );
  }

  if (error) {
    return (
      <section className="section">
        <div className="container">
          <ErrorState message={error} onRetry={loadDetails} />
        </div>
      </section>
    );
  }

  if (!equipment) {
    return (
      <section className="section">
        <div className="container">
          <EmptyState
            title="Equipment not found"
            message="The requested item could not be found."
            action={
              <Link to="/equipment" className="btn btn-primary btn-sm">
                Back to Catalog
              </Link>
            }
          />
        </div>
      </section>
    );
  }

  const categoryFallback = FALLBACK_IMAGES[equipment.category] || FALLBACK_IMAGES.Cameras;
  const primaryImg = equipment.images?.[0] ? resolveImageUrl(equipment.images[0]) : categoryFallback;

  return (
    <section className="section">
      <div className="container">
        <Link to="/equipment" className="btn btn-outline btn-sm" style={{ marginBottom: 20 }}>
          <ArrowLeft size={15} />
          <span>Back to Catalog</span>
        </Link>

        <div className="grid-2">
          <div className="card card-body">
            <div className="detail-hero-img-wrap">
              <img
                src={primaryImg}
                alt={equipment.name}
                className="detail-hero-img"
                onError={(e) => {
                  const img = e.currentTarget;
                  if (img.dataset.fallbackStep === '1') {
                    img.onerror = null;
                    img.src = OFFLINE_FALLBACK_IMAGE;
                    return;
                  }
                  img.dataset.fallbackStep = '1';
                  img.src = img.src === categoryFallback ? OFFLINE_FALLBACK_IMAGE : categoryFallback;
                }}
              />
            </div>

            <div className="equipment-meta-row" style={{ marginBottom: 10 }}>
              <span className="equipment-category-tag">{equipment.category}</span>
              <StatusBadge status={equipment.status} />
            </div>

            <h1 className="page-title">{equipment.name}</h1>
            {(equipment.brand || equipment.model) && (
              <p className="equipment-brand-line" style={{ marginTop: 4 }}>
                Brand: <strong style={{ color: 'var(--text-primary)' }}>{equipment.brand || '—'}</strong> • Model:{' '}
                <strong style={{ color: 'var(--text-primary)' }}>{equipment.model || '—'}</strong>
              </p>
            )}
            <p style={{ color: 'var(--text-secondary)', margin: '14px 0 18px', lineHeight: 1.65 }}>
              {equipment.description}
            </p>

            <ul className="spec-list">
              <li className="spec-item">
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: 'var(--text-muted)', fontSize: '0.76rem', marginBottom: 4 }}>
                  <Package size={14} />
                  <span>CONDITION</span>
                </div>
                <strong style={{ textTransform: 'capitalize', color: 'var(--text-primary)' }}>
                  {equipment.condition}
                </strong>
              </li>
              <li className="spec-item">
                <div style={{ color: 'var(--text-muted)', fontSize: '0.76rem', marginBottom: 4 }}>
                  INVENTORY
                </div>
                <strong className="font-mono" style={{ color: 'var(--text-primary)' }}>
                  {equipment.quantity} unit(s)
                </strong>
              </li>
              <li className="spec-item">
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: 'var(--text-muted)', fontSize: '0.76rem', marginBottom: 4 }}>
                  <MapPin size={14} />
                  <span>PICKUP HUB</span>
                </div>
                <strong style={{ color: 'var(--text-primary)' }}>
                  {equipment.location || 'Local Rental Hub'}
                </strong>
              </li>
              <li className="spec-item">
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: 'var(--text-muted)', fontSize: '0.76rem', marginBottom: 4 }}>
                  <Shield size={14} />
                  <span>HOST</span>
                </div>
                <strong style={{ color: 'var(--text-primary)' }}>
                  {equipment.operatorId?.name || 'RentRelay Verified Hub'}
                </strong>
              </li>
            </ul>
          </div>

          <div className="card card-body">
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'baseline',
                paddingBottom: 16,
                borderBottom: '1px solid var(--border-subtle)',
                marginBottom: 20,
              }}
            >
              <span style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>Daily Rental Rate</span>
              <div>
                <strong className="price-mono" style={{ fontSize: '1.65rem', color: 'var(--accent)' }}>
                  {formatCurrency(equipment.pricePerDay)}
                </strong>
                <span className="price-unit"> / day</span>
              </div>
            </div>

            {bookingError && <div className="alert alert-error">{bookingError}</div>}
            {bookingSuccess && (
              <div
                className="alert alert-success"
                style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}
              >
                <CheckCircle2 size={18} style={{ flexShrink: 0, marginTop: 2 }} />
                <span>
                  Booking confirmed! Total:{' '}
                  <strong className="font-mono">{formatCurrency(bookingSuccess.totalAmount)}</strong>.
                  Redirecting to booking details...
                </span>
              </div>
            )}

            <form onSubmit={handleCreateBooking}>
              <div style={{ marginBottom: 18 }}>
                <AvailabilityCalendar
                  equipmentId={id}
                  startDate={startDate}
                  endDate={endDate}
                  requestedQuantity={quantity}
                  onSelectRange={(nextStart, nextEnd) => {
                    setBookingError('');
                    setStartDate(nextStart);
                    setEndDate(nextEnd);
                    if (!nextEnd) setAvailability(null);
                  }}
                />
              </div>

              <div className="form-row">
                <FormInput
                  id="startDate"
                  label="Start Date"
                  type="date"
                  min={getTodayDateString()}
                  value={startDate}
                  onChange={(e) => {
                    setStartDate(e.target.value);
                    setAvailability(null);
                  }}
                  required
                />
                <FormInput
                  id="endDate"
                  label="End Date"
                  type="date"
                  min={startDate || getTodayDateString()}
                  value={endDate}
                  onChange={(e) => {
                    setEndDate(e.target.value);
                    setAvailability(null);
                  }}
                  required
                />
              </div>

              <FormInput
                id="quantity"
                label="Quantity"
                type="number"
                min={1}
                max={Math.max(1, equipment.quantity)}
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                required
              />

              <div style={{ marginBottom: 18 }}>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => handleCheckAvailability()}
                  loading={checkingAvail}
                >
                  <CalendarCheck size={15} />
                  <span>Check Availability</span>
                </Button>
              </div>

              {availability && (
                <div
                  className={`alert ${availability.canBook ? 'alert-success' : 'alert-warning'}`}
                >
                  {availability.canBook ? (
                    <span>
                      <strong className="font-mono">{availability.availableQuantity}</strong> of{' '}
                      <strong className="font-mono">{availability.totalQuantity}</strong> unit(s)
                      available (<strong className="font-mono">{availability.reservedQuantity}</strong>{' '}
                      reserved for selected dates).
                    </span>
                  ) : (
                    <span>
                      {availability.reason || 'No units available for these dates.'} (Total:{' '}
                      <strong className="font-mono">{availability.totalQuantity}</strong>, Reserved:{' '}
                      <strong className="font-mono">{availability.reservedQuantity}</strong>, Available:{' '}
                      <strong className="font-mono">{availability.availableQuantity}</strong>)
                    </span>
                  )}
                </div>
              )}

              {equipment.category === 'Cameras' && compatibleAccessories.length > 0 && (
                <div className="form-group">
                  <div className="form-label">Optional Lenses &amp; Camera Accessories</div>
                  <div style={{ display: 'grid', gap: 8 }}>
                    {compatibleAccessories.map((acc) => {
                      const checked = selectedAccessoryIds.includes(acc._id);
                      return (
                        <label
                          key={acc._id}
                          className={`accessory-option ${checked ? 'is-selected' : ''}`}
                        >
                          <span style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => handleToggleAccessory(acc._id)}
                            />
                            <span>
                              <strong style={{ color: 'var(--text-primary)' }}>{acc.name}</strong>
                              <span
                                style={{
                                  display: 'block',
                                  color: 'var(--text-secondary)',
                                  fontSize: '0.79rem',
                                  marginTop: 2,
                                }}
                              >
                                {acc.type} •{' '}
                                {acc.compatibilityLabel ||
                                  (acc.compatibleModels?.length
                                    ? `Fits ${acc.compatibleModels.join(', ')}`
                                    : acc.compatibleBrands?.length
                                      ? `Compatible with ${acc.compatibleBrands.join(', ')}`
                                      : 'Camera add-on')}
                              </span>
                            </span>
                          </span>
                          <strong
                            className="font-mono"
                            style={{ color: 'var(--accent)', whiteSpace: 'nowrap', fontSize: '0.84rem' }}
                          >
                            +{formatCurrency(acc.pricePerDay)}/day
                          </strong>
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}

              {days > 0 && (
                <div className="alert alert-info">
                  Estimated Total:{' '}
                  <strong className="price-mono" style={{ color: 'var(--text-primary)' }}>
                    {formatCurrency(estimatedTotal)}
                  </strong>{' '}
                  (<span className="font-mono">{days}</span> day(s) ×{' '}
                  <span className="font-mono">{quantity}</span> unit(s)
                  {selectedAccessories.length > 0 ? (
                    <>
                      {' '}
                      + {selectedAccessories.length} add-on(s) at{' '}
                      <span className="font-mono">{formatCurrency(accessoriesDailyTotal)}/day</span>
                    </>
                  ) : (
                    ''
                  )}
                  ) — final total is calculated on confirmation.
                </div>
              )}

              <FormTextarea
                id="notes"
                label="Rental Notes (Optional)"
                placeholder="Preferred pickup window or notes..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />

              {!isAuthenticated ? (
                <Link to="/login" className="btn btn-primary btn-full btn-lg">
                  Sign In as Customer to Book
                </Link>
              ) : user?.role !== 'customer' ? (
                <div className="alert alert-info" style={{ marginBottom: 0 }}>
                  Signed in as <strong>{user?.role}</strong>. Use a Customer account to create
                  bookings.
                </div>
              ) : (
                <Button
                  type="submit"
                  variant="primary"
                  size="lg"
                  fullWidth
                  loading={submitting}
                  disabled={equipment.status !== 'available'}
                >
                  {equipment.status === 'available'
                    ? 'Submit Booking Request'
                    : `Currently ${equipment.status}`}
                </Button>
              )}
            </form>
          </div>
        </div>
      </div>
    </section>
  );
}
