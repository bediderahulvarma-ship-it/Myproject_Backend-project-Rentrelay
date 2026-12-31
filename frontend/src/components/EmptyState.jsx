import { Compass } from 'lucide-react';

export default function EmptyState({
  title = 'No items found',
  message,
  action = null,
  icon: Icon = Compass,
}) {
  return (
    <div className="empty-state">
      <div className="empty-state-icon" aria-hidden="true">
        <Icon size={24} />
      </div>
      <h3 style={{ fontSize: '1.08rem', fontWeight: 600, color: 'var(--text-primary)' }}>{title}</h3>
      {message && (
        <p style={{ maxWidth: 420, fontSize: '0.9rem', color: 'var(--text-secondary)' }}>{message}</p>
      )}
      {action && <div style={{ marginTop: 6 }}>{action}</div>}
    </div>
  );
}
