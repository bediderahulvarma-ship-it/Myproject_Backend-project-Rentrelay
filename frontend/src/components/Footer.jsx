import { Link } from 'react-router-dom';
import { Instagram } from 'lucide-react';
import BrandLogo from './BrandLogo';

const TEAM_INSTAGRAM = [
  { name: 'Rahul', handle: '_rahul_varma18x' },
  { name: 'Sri Charan', handle: 'sri_charan_chin_2' },
  { name: 'Anvesh', handle: 'mr_anwesh_goud' },
  { name: 'Sathya', handle: 'sathya_goud_01' },
  { name: 'Sanketh', handle: 'sanketh_akhare' },
];

export default function Footer() {
  return (
    <footer className="footer">
      <div className="container footer-grid">
        <div>
          <div style={{ marginBottom: 12 }}>
            <BrandLogo size={28} />
          </div>
          <p style={{ maxWidth: 340, lineHeight: 1.65 }}>
            Local equipment rental marketplace for studio cameras, self-drive cars, and touring
            motorcycles across neighborhood hubs.
          </p>
        </div>

        <div>
          <div className="footer-heading">Explore</div>
          <ul className="footer-links">
            <li>
              <Link to="/">Home</Link>
            </li>
            <li>
              <Link to="/equipment">Explore Equipment</Link>
            </li>
            <li>
              <Link to="/equipment?category=Cameras">Cameras</Link>
            </li>
            <li>
              <Link to="/equipment?category=Cars">Cars</Link>
            </li>
            <li>
              <Link to="/equipment?category=Bikes">Bikes</Link>
            </li>
          </ul>
        </div>

        <div>
          <div className="footer-heading">Account</div>
          <ul className="footer-links">
            <li>
              <Link to="/login">Sign In</Link>
            </li>
            <li>
              <Link to="/register">Create Account</Link>
            </li>
            <li>
              <Link to="/customer/dashboard">Customer Dashboard</Link>
            </li>
            <li>
              <Link to="/admin/dashboard">Admin Console</Link>
            </li>
          </ul>
        </div>

        <div>
          <div className="footer-heading">Contact Team</div>
          <ul className="footer-links">
            {TEAM_INSTAGRAM.map((member) => (
              <li key={member.handle}>
                <a
                  href={`https://www.instagram.com/${member.handle}/`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="footer-insta-link"
                >
                  <Instagram size={14} strokeWidth={1.5} aria-hidden="true" />
                  <span>{member.name}:</span>
                  <span className="footer-insta-handle">@{member.handle}</span>
                </a>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </footer>
  );
}
