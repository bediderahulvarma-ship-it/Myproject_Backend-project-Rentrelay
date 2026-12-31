import { Outlet } from 'react-router-dom';
import Navbar from '../components/Navbar';
import DashboardSidebar from '../components/DashboardSidebar';
import Footer from '../components/Footer';

export default function DashboardLayout({ role = 'customer' }) {
  return (
    <div className="app-shell">
      <Navbar />
      <div className="dashboard-shell">
        <DashboardSidebar role={role} />
        <main className="dashboard-main">
          <Outlet />
        </main>
      </div>
      <Footer />
    </div>
  );
}
