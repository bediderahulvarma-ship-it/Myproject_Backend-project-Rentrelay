import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  CalendarCheck,
  History,
  User,
  Package,
  PlusCircle,
  ClipboardList,
  ArrowLeftRight,
  AlertTriangle,
  Users,
  UserCheck,
  FileText,
} from 'lucide-react';
import useAuth from '../hooks/useAuth';

const NAV_BY_ROLE = {
  customer: [
    { to: '/customer/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/customer/bookings', label: 'My Bookings', icon: CalendarCheck },
    { to: '/customer/history', label: 'Booking History', icon: History },
    { to: '/equipment', label: 'Browse Equipment', icon: Package },
    { to: '/profile', label: 'Profile & Security', icon: User },
  ],
  operator: [
    { to: '/operator/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/operator/inventory', label: 'My Inventory', icon: Package },
    { to: '/operator/inventory/new', label: 'Add Equipment', icon: PlusCircle },
    { to: '/operator/bookings', label: 'Booking Requests', icon: ClipboardList },
    { to: '/operator/handovers', label: 'Pickup & Return', icon: ArrowLeftRight },
    { to: '/operator/damage-reports', label: 'Damage Reports', icon: AlertTriangle },
    { to: '/profile', label: 'Profile & Security', icon: User },
  ],
  admin: [
    { to: '/admin/dashboard', label: 'Admin Overview', icon: LayoutDashboard },
    { to: '/admin/users', label: 'User Management', icon: Users },
    { to: '/admin/operators', label: 'Operator Approvals', icon: UserCheck },
    { to: '/admin/equipment', label: 'Equipment Overview', icon: Package },
    { to: '/admin/bookings', label: 'Booking Overview', icon: ClipboardList },
    { to: '/admin/damage-reports', label: 'Damage Reports', icon: AlertTriangle },
    { to: '/admin/audit-logs', label: 'Audit Logs', icon: FileText },
    { to: '/profile', label: 'Profile & Security', icon: User },
  ],
};

export default function Sidebar() {
  const { user } = useAuth();
  const items = NAV_BY_ROLE[user?.role] || [];

  return (
    <aside className="sidebar" aria-label="Role navigation">
      <div className="sidebar-heading">{user?.role} workspace</div>
      {items.map((item) => {
        const Icon = item.icon;
        return (
          <NavLink key={item.to} to={item.to} className="sidebar-link">
            <Icon size={17} />
            <span>{item.label}</span>
          </NavLink>
        );
      })}
    </aside>
  );
}
