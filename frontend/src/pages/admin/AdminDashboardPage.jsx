import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  CalendarCheck,
  Clock,
  Download,
  Package,
  QrCode,
  Users,
} from 'lucide-react';
import { adminApi } from '../../services/api';
import DashboardHeader from '../../components/DashboardHeader';
import StatCard from '../../components/StatCard';
import DataTable from '../../components/DataTable';
import StatusBadge from '../../components/StatusBadge';
import Button from '../../components/Button';
import LoadingState from '../../components/LoadingState';
import ErrorState from '../../components/ErrorState';
import { formatCurrency, formatDate, formatDateTime } from '../../utils/formatters';

export default function AdminDashboardPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [exporting, setExporting] = useState(false);

  const fetchDashboard = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await adminApi.getDashboard();
      setData(res.data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDashboard();
  }, [fetchDashboard]);

  const handleExportCsv = async () => {
    setExporting(true);
    try {
      await adminApi.exportBookingsCsv();
    } catch (err) {
      setError(err.message);
    } finally {
      setExporting(false);
    }
  };

  if (loading) return <LoadingState message="Loading admin dashboard..." variant="table" />;
  if (error) return <ErrorState message={error} onRetry={fetchDashboard} />;

  const stats = data?.stats || {};
  const equipmentByCategory = data?.equipmentByCategory || { Cameras: 0, Cars: 0, Bikes: 0 };
  const bookingStatusCounts = data?.bookingStatusCounts || {};

  const bookingColumns = [
    {
      key: 'equipment',
      label: 'Equipment',
      render: (row) => (
        <div>
          <strong>{row.equipmentId?.name || 'Equipment'}</strong>
          <div className="equipment-brand-line">{row.equipmentId?.category || 'Rental'}</div>
        </div>
      ),
    },
    {
      key: 'customer',
      label: 'Customer',
      render: (row) => row.customerId?.name || '—',
    },
    {
      key: 'dates',
      label: 'Dates',
      render: (row) => (
        <span className="font-mono" style={{ fontSize: '0.8rem', whiteSpace: 'nowrap' }}>
          {formatDate(row.startDate)} → {formatDate(row.endDate)}
        </span>
      ),
    },
    {
      key: 'totalAmount',
      label: 'Total',
      render: (row) => <span className="price-mono">{formatCurrency(row.totalAmount)}</span>,
    },
    {
      key: 'status',
      label: 'Status',
      render: (row) => <StatusBadge status={row.status} />,
    },
    {
      key: 'open',
      label: 'Details',
      render: (row) => (
        <Link to={`/bookings/${row._id}`} className="btn btn-outline btn-sm">
          Open
        </Link>
      ),
    },
  ];

  const activityColumns = [
    {
      key: 'createdAt',
      label: 'Time',
      render: (row) => (
        <span className="font-mono" style={{ fontSize: '0.8rem', whiteSpace: 'nowrap' }}>
          {formatDateTime(row.createdAt)}
        </span>
      ),
    },
    {
      key: 'action',
      label: 'Action',
      render: (row) => (
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <StatusBadge status={row.entityType} />
          <strong>{row.action}</strong>
        </div>
      ),
    },
    {
      key: 'actor',
      label: 'Actor',
      render: (row) => row.userId?.email || 'System',
    },
    { key: 'description', label: 'Description' },
  ];

  return (
    <div style={{ display: 'grid', gap: 28 }}>
      <DashboardHeader
        title="Admin Control Center"
        subtitle="Live marketplace metrics, color-coded category distribution, and recent activity."
        action={
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <Link to="/admin/handovers" className="btn btn-outline btn-sm">
              <QrCode size={15} />
              <span>QR Handovers</span>
            </Link>
            <Button variant="primary" size="sm" onClick={handleExportCsv} loading={exporting}>
              <Download size={15} />
              <span>Export Bookings CSV</span>
            </Button>
          </div>
        }
      />

      <div className="grid-stats" style={{ marginBottom: 0 }}>
        <StatCard
          label="Total Equipment"
          value={stats.totalEquipment ?? 0}
          tone="cyan"
          icon={Package}
          hint={`${stats.availableEquipment ?? 0} ready to book`}
        />
        <StatCard
          label="Total Customers"
          value={stats.totalCustomers ?? 0}
          tone="indigo"
          icon={Users}
          hint="Registered accounts"
        />
        <StatCard
          label="Total Bookings"
          value={stats.totalBookings ?? 0}
          tone="violet"
          icon={CalendarCheck}
          hint="All-time reservations"
        />
        <StatCard
          label="Pending Bookings"
          value={stats.pendingBookings ?? 0}
          tone="amber"
          icon={Clock}
          hint="Awaiting approval"
        />
        <StatCard
          label="Active Rentals"
          value={stats.activeBookings ?? 0}
          tone="emerald"
          icon={Activity}
          hint="Currently picked up"
        />
        <StatCard
          label="Open Damage Reports"
          value={stats.openDamageReports ?? 0}
          tone="rose"
          icon={AlertTriangle}
          hint="Requires review"
        />
      </div>

      <div className="grid-2">
        <div className="card card-body dashboard-panel-accent--cyan">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
            <h2 className="equipment-title">Equipment by Category</h2>
            <span className="font-mono" style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
              Total: {stats.totalEquipment ?? 0}
            </span>
          </div>
          <div style={{ display: 'grid', gap: 12 }}>
            {Object.entries(equipmentByCategory).map(([category, count]) => {
              const total = Math.max(1, Number(stats.totalEquipment || 0));
              const pct = Math.round((Number(count || 0) / total) * 100);
              return (
                <div key={category} className="category-bar-row">
                  <div className="category-bar-top">
                    <span className={`equipment-category-tag equipment-category-tag--${category}`}>
                      {category}
                    </span>
                    <span className="font-mono" style={{ fontSize: '0.84rem', color: 'var(--text-primary)' }}>
                      {count} <span style={{ color: 'var(--text-muted)' }}>({pct}%)</span>
                    </span>
                  </div>
                  <div className="category-bar-track">
                    <div
                      className={`category-bar-fill category-bar-fill--${category}`}
                      style={{ width: `${Math.min(100, pct)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="card card-body dashboard-panel-accent--indigo">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
            <h2 className="equipment-title">Booking Status Counts</h2>
            <span className="font-mono" style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
              Total: {stats.totalBookings ?? 0}
            </span>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(145px, 1fr))', gap: 10 }}>
            {Object.entries(bookingStatusCounts).map(([statusKey, count]) => (
              <div key={statusKey} className="hero-slot-row">
                <StatusBadge status={statusKey} />
                <strong className="font-mono" style={{ color: 'var(--text-primary)' }}>
                  {count}
                </strong>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div>
        <div className="section-header" style={{ marginBottom: 14 }}>
          <h2 className="section-title" style={{ fontSize: '1.15rem' }}>
            Recent Bookings
          </h2>
          <Link to="/admin/bookings" className="btn btn-outline btn-sm">
            Manage All Bookings
          </Link>
        </div>
        <DataTable
          columns={bookingColumns}
          rows={data?.recentBookings || []}
          emptyText="No rental bookings submitted yet."
        />
      </div>

      <div>
        <h2 className="section-title" style={{ fontSize: '1.15rem', marginBottom: 12 }}>
          Recent Audit Activity
        </h2>
        <DataTable
          columns={activityColumns}
          rows={data?.recentAuditLogs || []}
          emptyText="No audit logs recorded yet."
        />
      </div>
    </div>
  );
}
