import { useCallback, useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { adminApi } from '../../services/api';
import DashboardHeader from '../../components/DashboardHeader';
import StatCard from '../../components/StatCard';
import Button from '../../components/Button';
import LoadingState from '../../components/LoadingState';
import ErrorState from '../../components/ErrorState';

export default function AdminReportsPage() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [exporting, setExporting] = useState(false);

  const loadStats = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await adminApi.getDashboard();
      setStats(res.data?.stats || {});
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStats();
  }, [loadStats]);

  const handleExportCsv = async () => {
    setExporting(true);
    setError('');
    try {
      await adminApi.exportBookingsCsv();
    } catch (err) {
      setError(err.message);
    } finally {
      setExporting(false);
    }
  };

  if (loading) return <LoadingState message="Loading report metrics..." variant="table" />;
  if (error) return <ErrorState message={error} onRetry={loadStats} />;

  return (
    <div>
      <DashboardHeader
        title="Reports & CSV Export"
        subtitle="Download full booking history reports in CSV format."
        action={
          <Button variant="primary" size="sm" onClick={handleExportCsv} loading={exporting}>
            <Download size={15} />
            <span>Export Bookings CSV</span>
          </Button>
        }
      />

      <div className="grid-stats">
        <StatCard label="Total Equipment" value={stats.totalEquipment ?? 0} />
        <StatCard label="Total Bookings" value={stats.totalBookings ?? 0} />
        <StatCard label="Completed Bookings" value={stats.completedBookings ?? 0} />
        <StatCard label="Open Damage Reports" value={stats.openDamageReports ?? 0} />
      </div>

      <div className="card card-body">
        <p style={{ color: 'var(--text-secondary)' }}>
          Click <strong style={{ color: 'var(--text-primary)' }}>Export Bookings CSV</strong> to
          download a complete spreadsheet of rental bookings, customer details, dates, and totals.
        </p>
      </div>
    </div>
  );
}
