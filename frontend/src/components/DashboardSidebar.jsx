import { NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  CalendarCheck,
  User,
  Settings,
  LogOut,
  Package,
  PlusCircle,
  ClipboardList,
  History,
  Users,
  UserCheck,
  FileBarChart,
  FileText,
  ArrowLeftRight,
  AlertTriangle,
  QrCode,
} from 'lucide-react';
import useAuth from '../hooks/useAuth';

const SIDEBAR_MENUS = {
  customer: [
    { to: '/customer/dashboard', label: 'Overview', icon: LayoutDashboard },
    { to: '/customer/bookings', label: 'My Bookings', icon: CalendarCheck },
    { to: '/equipment', label: 'Browse Equipment', icon: Package },
    { to: '/customer/profile', label: 'Profile', icon: User },
    { to: '/customer/settings', label: 'Account Settings', icon: Settings },
  ],
  operator: [
    { to: '/operator/dashboard', label: 'Overview', icon: LayoutDashboard },
    { to: '/operator/equipment', label: 'My Equipment', icon: Package },
    { to: '/operator/equipment/add', label: 'Add Equipment', icon: PlusCircle },
    { to: '/operator/bookings', label: 'Rental Requests', icon: ClipboardList },
    { to: '/operator/handovers', label: 'Pickup & Return', icon: ArrowLeftRight },
    { to: '/operator/damage-reports', label: 'Damage Reports', icon: AlertTriangle },
    { to: '/operator/history', label: 'Booking History', icon: History },
    { to: '/operator/profile', label: 'Profile', icon: User },
  ],
  admin: [
    { to: '/admin/dashboard', label: 'Overview', icon: LayoutDashboard },
    { to: '/admin/equipment', label: 'Equipment', icon: Package },
    { to: '/admin/equipment/add', label: 'Add Equipment', icon: PlusCircle },
    { to: '/admin/bookings', label: 'Bookings', icon: ClipboardList },
    { to: '/admin/handovers', label: 'QR Handovers', icon: QrCode },
    { to: '/admin/users', label: 'Customers & Users', icon: Users },
    { to: '/admin/damage-reports', label: 'Damage Reports', icon: AlertTriangle },
    { to: '/admin/audit-logs', label: 'Audit Logs', icon: FileText },
    { to: '/admin/reports', label: 'Reports & CSV', icon: FileBarChart },
    { to: '/profile', label: 'Security', icon: Settings },
  ],
};

export default function DashboardSidebar({ role = 'customer' }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const activeRole = user?.role || role;
  const items = SIDEBAR_MENUS[activeRole] || SIDEBAR_MENUS.customer;

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <aside className="sidebar" aria-label={`${activeRole} dashboard navigation`}>
      <div className="sidebar-heading">{activeRole} workspace</div>
      {items.map((item) => {
        const Icon = item.icon;
        return (
          <NavLink key={item.to} to={item.to} className="sidebar-link">
            <Icon size={17} />
            <span>{item.label}</span>
          </NavLink>
        );
      })}
      <button
        type="button"
        className="sidebar-link"
        style={{
          background: 'transparent',
          border: 'none',
          cursor: 'pointer',
          marginTop: 8,
          color: 'var(--status-red)',
          textAlign: 'left',
          width: '100%',
        }}
        onClick={handleLogout}
      >
        <LogOut size={17} />
        <span>Logout</span>
      </button>
    </aside>
  );
}
