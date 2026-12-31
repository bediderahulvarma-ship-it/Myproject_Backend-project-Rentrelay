const STATUS_CLASS_MAP = {
  rented: 'badge-green',
  active: 'badge-green',
  available: 'badge-green',
  approved: 'badge-blue',
  completed: 'badge-green',
  resolved: 'badge-green',
  pending: 'badge-amber',
  returned: 'badge-indigo',
  inspected: 'badge-indigo',
  under_review: 'badge-amber',
  maintenance: 'badge-amber',
  open: 'badge-red',
  rejected: 'badge-red',
  cancelled: 'badge-slate',
  expired: 'badge-slate',
  suspended: 'badge-red',
  unavailable: 'badge-slate',
  minor: 'badge-amber',
  moderate: 'badge-red',
  severe: 'badge-red',
};

export default function StatusBadge({ status }) {
  const normalized = String(status || '').toLowerCase();
  const variant = STATUS_CLASS_MAP[normalized] || 'badge-slate';
  return (
    <span className={`badge ${variant}`}>
      <span className="badge-dot" aria-hidden="true" />
      <span>{normalized.replace('_', ' ')}</span>
    </span>
  );
}
