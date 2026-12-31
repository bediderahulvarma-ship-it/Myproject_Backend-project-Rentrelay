import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import PublicLayout from './layouts/PublicLayout';
import DashboardLayout from './layouts/DashboardLayout';
import ProtectedRoute from './components/ProtectedRoute';

import HomePage from './pages/HomePage';
import EquipmentListPage from './pages/EquipmentListPage';
import EquipmentDetailPage from './pages/EquipmentDetailPage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import ProfilePage from './pages/ProfilePage';
import BookingDetailPage from './pages/BookingDetailPage';

import CustomerDashboardPage from './pages/customer/CustomerDashboardPage';
import CustomerBookingsPage from './pages/customer/CustomerBookingsPage';

import OperatorDashboardPage from './pages/operator/OperatorDashboardPage';
import OperatorInventoryPage from './pages/operator/OperatorInventoryPage';
import EquipmentFormPage from './pages/operator/EquipmentFormPage';
import OperatorBookingsPage from './pages/operator/OperatorBookingsPage';
import OperatorHandoversPage from './pages/operator/OperatorHandoversPage';
import DamageReportsPage from './pages/operator/OperatorDamageReportsPage';

import AdminDashboardPage from './pages/admin/AdminDashboardPage';
import AdminUsersPage from './pages/admin/AdminUsersPage';
import AdminOperatorsPage from './pages/admin/AdminOperatorsPage';
import AdminEquipmentPage from './pages/admin/AdminEquipmentPage';
import AdminBookingsPage from './pages/admin/AdminBookingsPage';
import AdminHandoverPage from './pages/admin/AdminHandoverPage';
import AdminReportsPage from './pages/admin/AdminReportsPage';
import AdminAuditLogsPage from './pages/admin/AdminAuditLogsPage';

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          {/* Public Pages */}
          <Route element={<PublicLayout />}>
            <Route path="/" element={<HomePage />} />
            <Route path="/equipment" element={<EquipmentListPage />} />
            <Route path="/equipment/:id" element={<EquipmentDetailPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
          </Route>

          {/* Authenticated Shared Routes */}
          <Route element={<ProtectedRoute allowedRoles={['customer', 'operator', 'admin']} />}>
            <Route element={<DashboardLayout />}>
              <Route path="/profile" element={<ProfilePage />} />
              <Route path="/bookings/:id" element={<BookingDetailPage />} />
            </Route>
          </Route>

          {/* Customer Protected Routes */}
          <Route element={<ProtectedRoute allowedRoles={['customer']} />}>
            <Route element={<DashboardLayout role="customer" />}>
              <Route path="/customer/dashboard" element={<CustomerDashboardPage />} />
              <Route path="/customer/bookings" element={<CustomerBookingsPage />} />
              <Route path="/customer/profile" element={<ProfilePage />} />
              <Route path="/customer/settings" element={<ProfilePage />} />
            </Route>
          </Route>

          {/* Operator Protected Routes */}
          <Route element={<ProtectedRoute allowedRoles={['operator']} />}>
            <Route element={<DashboardLayout role="operator" />}>
              <Route path="/operator/dashboard" element={<OperatorDashboardPage />} />
              <Route path="/operator/equipment" element={<OperatorInventoryPage />} />
              <Route path="/operator/equipment/add" element={<EquipmentFormPage />} />
              <Route path="/operator/equipment/:id/edit" element={<EquipmentFormPage />} />
              <Route path="/operator/bookings" element={<OperatorBookingsPage />} />
              <Route path="/operator/handovers" element={<OperatorHandoversPage />} />
              <Route path="/operator/damage-reports" element={<DamageReportsPage />} />
              <Route path="/operator/history" element={<OperatorBookingsPage historyOnly />} />
              <Route path="/operator/profile" element={<ProfilePage />} />
            </Route>
          </Route>

          {/* Admin Protected Routes */}
          <Route element={<ProtectedRoute allowedRoles={['admin']} />}>
            <Route element={<DashboardLayout role="admin" />}>
              <Route path="/admin/dashboard" element={<AdminDashboardPage />} />
              <Route path="/admin/users" element={<AdminUsersPage />} />
              <Route path="/admin/operators" element={<AdminOperatorsPage />} />
              <Route path="/admin/equipment" element={<AdminEquipmentPage />} />
              <Route path="/admin/equipment/add" element={<EquipmentFormPage />} />
              <Route path="/admin/equipment/:id/edit" element={<EquipmentFormPage />} />
              <Route path="/admin/bookings" element={<AdminBookingsPage />} />
              <Route path="/admin/handovers" element={<AdminHandoverPage />} />
              <Route path="/admin/handovers/:bookingId" element={<AdminHandoverPage />} />
              <Route path="/admin/damage-reports" element={<DamageReportsPage />} />
              <Route path="/admin/audit-logs" element={<AdminAuditLogsPage />} />
              <Route path="/admin/reports" element={<AdminReportsPage />} />
            </Route>
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
