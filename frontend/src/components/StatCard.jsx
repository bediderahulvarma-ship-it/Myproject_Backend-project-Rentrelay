export default function StatCard({ label, value, tone = 'cyan', icon: Icon = null, hint = '' }) {
  return (
    <div className={`stat-card stat-card--${tone}`}>
      <div className="stat-card-top">
        <div className="stat-label">{label}</div>
        {Icon && (
          <span className={`stat-icon stat-icon--${tone}`} aria-hidden="true">
            <Icon size={16} />
          </span>
        )}
      </div>
      <div className="stat-value">{value}</div>
      {hint && <div className="stat-hint">{hint}</div>}
    </div>
  );
}
