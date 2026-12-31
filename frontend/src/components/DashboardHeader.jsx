export default function DashboardHeader({ title, subtitle, action = null }) {
  return (
    <div className="dashboard-header">
      <div>
        <h1 className="page-title">{title}</h1>
        {subtitle && <p className="page-subtitle">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}
