import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { LogOut, Menu, User, X } from 'lucide-react';
import useAuth from '../hooks/useAuth';
import BrandLogo from './BrandLogo';

export default function Navbar() {
  const { user, isAuthenticated, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [indicator, setIndicator] = useState({ left: 0, width: 0, visible: false });
  const navRef = useRef(null);
  const navigate = useNavigate();
  const location = useLocation();

  const closeMobile = () => setMobileOpen(false);

  const dashboardPath =
    user?.role === 'admin'
      ? '/admin/dashboard'
      : user?.role === 'operator'
        ? '/operator/dashboard'
        : '/customer/dashboard';

  const profilePath =
    user?.role === 'customer'
      ? '/customer/profile'
      : user?.role === 'operator'
        ? '/operator/profile'
        : '/profile';

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useLayoutEffect(() => {
    const updateIndicator = () => {
      if (!navRef.current) return;
      const activeEl = navRef.current.querySelector('.nav-link.active');
      if (activeEl) {
        setIndicator({
          left: activeEl.offsetLeft + 14,
          width: Math.max(0, activeEl.offsetWidth - 28),
          visible: true,
        });
      } else {
        setIndicator((prev) => ({ ...prev, visible: false }));
      }
    };
    updateIndicator();
    window.addEventListener('resize', updateIndicator);
    return () => window.removeEventListener('resize', updateIndicator);
  }, [location.pathname, isAuthenticated]);

  const handleLogout = async () => {
    closeMobile();
    await logout();
    navigate('/login');
  };

  return (
    <header className={`navbar ${scrolled ? 'navbar--scrolled' : ''}`}>
      <div className="container navbar-inner">
        <Link to="/" onClick={closeMobile} aria-label="RentRelay Home">
          <BrandLogo size={32} />
        </Link>

        <nav className="nav-links" ref={navRef} aria-label="Primary navigation">
          <NavLink to="/" end className="nav-link">
            Home
          </NavLink>
          <NavLink to="/equipment" className="nav-link">
            Explore Equipment
          </NavLink>
          <a href="/#categories" className="nav-link">
            Categories
          </a>
          {isAuthenticated && (
            <NavLink to={dashboardPath} className="nav-link">
              Dashboard
            </NavLink>
          )}
          <span
            className="nav-active-indicator"
            aria-hidden="true"
            style={{
              width: `${indicator.width}px`,
              transform: `translateX(${indicator.left}px)`,
              opacity: indicator.visible ? 1 : 0,
            }}
          />
        </nav>

        <div className="nav-actions">
          {isAuthenticated ? (
            <>
              <Link to={profilePath} className="nav-user-chip">
                <span className="nav-user-dot" aria-hidden="true" />
                <User size={14} />
                <span>{user.name}</span>
              </Link>
              <button type="button" onClick={handleLogout} className="btn btn-ghost btn-sm">
                <LogOut size={14} />
                <span>Logout</span>
              </button>
            </>
          ) : (
            <>
              <Link to="/login" className="btn btn-ghost btn-sm">
                Login
              </Link>
              <Link to="/register" className="btn btn-primary btn-sm">
                Register
              </Link>
            </>
          )}
        </div>

        <button
          type="button"
          className="mobile-menu-btn"
          aria-label="Toggle navigation menu"
          aria-expanded={mobileOpen}
          onClick={() => setMobileOpen((prev) => !prev)}
        >
          {mobileOpen ? <X size={19} /> : <Menu size={19} />}
        </button>
      </div>

      <div className={`mobile-nav-drawer ${mobileOpen ? 'open' : ''}`}>
        <NavLink to="/" end className="nav-link" onClick={closeMobile}>
          Home
        </NavLink>
        <NavLink to="/equipment" className="nav-link" onClick={closeMobile}>
          Explore Equipment
        </NavLink>
        <a href="/#categories" className="nav-link" onClick={closeMobile}>
          Categories
        </a>
        {isAuthenticated ? (
          <>
            <NavLink to={dashboardPath} className="nav-link" onClick={closeMobile}>
              Dashboard
            </NavLink>
            <NavLink to={profilePath} className="nav-link" onClick={closeMobile}>
              Profile ({user.name})
            </NavLink>
            <button type="button" onClick={handleLogout} className="btn btn-outline btn-sm" style={{ marginTop: 6 }}>
              <LogOut size={14} />
              <span>Logout</span>
            </button>
          </>
        ) : (
          <div style={{ display: 'flex', gap: 10, paddingTop: 8 }}>
            <Link to="/login" className="btn btn-outline btn-sm" onClick={closeMobile}>
              Login
            </Link>
            <Link to="/register" className="btn btn-primary btn-sm" onClick={closeMobile}>
              Register
            </Link>
          </div>
        )}
      </div>
    </header>
  );
}
