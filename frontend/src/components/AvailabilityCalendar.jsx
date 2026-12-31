import { useCallback, useEffect, useMemo, useState } from 'react';
import { Calendar, ChevronLeft, ChevronRight } from 'lucide-react';
import { equipmentApi } from '../services/api';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function formatMonthTitle(year, monthIndex) {
  return new Date(Date.UTC(year, monthIndex, 1)).toLocaleDateString('en-IN', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

function toIsoDate(year, monthIndex, day) {
  const m = String(monthIndex + 1).padStart(2, '0');
  const d = String(day).padStart(2, '0');
  return `${year}-${m}-${d}`;
}

export default function AvailabilityCalendar({
  equipmentId,
  startDate,
  endDate,
  requestedQuantity = 1,
  onSelectRange,
}) {
  const todayIso = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const initialDate = useMemo(() => {
    const now = new Date();
    return { year: now.getUTCFullYear(), month: now.getUTCMonth() };
  }, []);

  const [view, setView] = useState(initialDate);
  const [calendarData, setCalendarData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const { monthStartIso, monthEndIso, leadingBlanks, daysInMonth } = useMemo(() => {
    const totalDays = new Date(Date.UTC(view.year, view.month + 1, 0)).getUTCDate();
    const firstWeekday = new Date(Date.UTC(view.year, view.month, 1)).getUTCDay();
    const nextMonthYear = view.month === 11 ? view.year + 1 : view.year;
    const nextMonthIdx = (view.month + 1) % 12;
    return {
      monthStartIso: toIsoDate(view.year, view.month, 1),
      monthEndIso: toIsoDate(nextMonthYear, nextMonthIdx, 1),
      leadingBlanks: firstWeekday,
      daysInMonth: totalDays,
    };
  }, [view]);

  const loadCalendar = useCallback(async () => {
    if (!equipmentId) return;
    setLoading(true);
    setError('');
    try {
      const res = await equipmentApi.getCalendar(equipmentId, monthStartIso, monthEndIso);
      setCalendarData(res.data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [equipmentId, monthStartIso, monthEndIso]);

  useEffect(() => {
    loadCalendar();
  }, [loadCalendar]);

  const dayMap = useMemo(() => {
    const map = new Map();
    for (const item of calendarData?.days || []) {
      map.set(item.date, item);
    }
    return map;
  }, [calendarData]);

  const goPrevMonth = () => {
    setView((prev) =>
      prev.month === 0 ? { year: prev.year - 1, month: 11 } : { year: prev.year, month: prev.month - 1 }
    );
  };

  const goNextMonth = () => {
    setView((prev) =>
      prev.month === 11 ? { year: prev.year + 1, month: 0 } : { year: prev.year, month: prev.month + 1 }
    );
  };

  const handleDayClick = (iso, isDisabled) => {
    if (isDisabled || !onSelectRange) return;
    if (!startDate || (startDate && endDate)) {
      onSelectRange(iso, '');
      return;
    }
    if (iso <= startDate) {
      onSelectRange(iso, '');
      return;
    }
    onSelectRange(startDate, iso);
  };

  const reqQty = Math.max(1, Number(requestedQuantity) || 1);

  return (
    <div className="availability-calendar">
      <div className="availability-cal-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Calendar size={16} color="var(--accent)" />
          <strong style={{ fontSize: '0.92rem' }}>Live Availability Calendar</strong>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            aria-label="Previous month"
            onClick={goPrevMonth}
          >
            <ChevronLeft size={14} />
          </button>
          <span
            className="font-mono"
            style={{ fontSize: '0.82rem', minWidth: 120, textAlign: 'center' }}
          >
            {formatMonthTitle(view.year, view.month)}
          </span>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            aria-label="Next month"
            onClick={goNextMonth}
          >
            <ChevronRight size={14} />
          </button>
        </div>
      </div>

      {error && (
        <div className="alert alert-error" style={{ marginBottom: 10 }}>
          {error}
        </div>
      )}

      <div className="availability-cal-weekdays">
        {WEEKDAYS.map((wd) => (
          <div key={wd} className="availability-cal-weekday">
            {wd}
          </div>
        ))}
      </div>

      <div className="availability-cal-grid" style={{ opacity: loading ? 0.65 : 1 }}>
        {Array.from({ length: leadingBlanks }).map((_, idx) => (
          <div key={`blank-${idx}`} className="availability-cal-cell is-blank" />
        ))}

        {Array.from({ length: daysInMonth }).map((_, idx) => {
          const dayNum = idx + 1;
          const iso = toIsoDate(view.year, view.month, dayNum);
          const info = dayMap.get(iso);
          const isPast = iso < todayIso;
          const avail = info ? info.availableQuantity : (calendarData?.totalQuantity ?? 1);
          const isFullyBooked = !isPast && info && info.availableQuantity === 0;
          const isInsufficient = !isPast && info && info.availableQuantity < reqQty;
          const isPartial = !isPast && info && info.status === 'partial';
          const isSelectedStart = startDate === iso;
          const isSelectedEnd = endDate === iso;
          const isInRange = Boolean(startDate && endDate && iso > startDate && iso < endDate);

          // Note: endDate is exclusive in backend overlap logic, so customer can select an unavailable day ONLY as endDate?
          // Keep unavailable days clearly marked and allow selecting available start days; allow picking endDate > startDate when range has units.
          const isDisabled = isPast || (isFullyBooked && (!startDate || Boolean(endDate) || iso <= startDate));

          const cellClasses = [
            'availability-cal-cell',
            isPast ? 'is-past' : '',
            isFullyBooked ? 'is-unavailable' : isInsufficient ? 'is-insufficient' : isPartial ? 'is-partial' : 'is-available',
            isSelectedStart || isSelectedEnd ? 'is-selected' : '',
            isInRange ? 'is-in-range' : '',
          ]
            .filter(Boolean)
            .join(' ');

          return (
            <button
              key={iso}
              type="button"
              disabled={isDisabled}
              onClick={() => handleDayClick(iso, isDisabled)}
              className={cellClasses}
              title={
                isPast
                  ? `${iso}: Past date`
                  : `${iso}: ${avail} of ${calendarData?.totalQuantity ?? 1} unit(s) available`
              }
            >
              <span className="availability-cal-daynum">{dayNum}</span>
              {!isPast && info && (
                <span className="availability-cal-qty font-mono">
                  {info.availableQuantity === 0 ? 'Full' : `${info.availableQuantity} left`}
                </span>
              )}
            </button>
          );
        })}
      </div>

      <div className="availability-cal-legend">
        <span className="legend-item">
          <span className="legend-dot is-available" />
          Available
        </span>
        <span className="legend-item">
          <span className="legend-dot is-partial" />
          Partial
        </span>
        <span className="legend-item">
          <span className="legend-dot is-unavailable" />
          Unavailable
        </span>
        <span className="legend-item">
          <span className="legend-dot is-selected" />
          Selected
        </span>
      </div>
    </div>
  );
}
