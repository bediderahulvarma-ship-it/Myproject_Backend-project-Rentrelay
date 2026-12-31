import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { CheckCircle2 } from 'lucide-react';
import useAuth from '../hooks/useAuth';
import BrandLogo from '../components/BrandLogo';
import FormInput from '../components/FormInput';
import Button from '../components/Button';
import { FALLBACK_IMAGES } from '../data/sampleData';

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState({});
  const [apiError, setApiError] = useState('');
  const [loading, setLoading] = useState(false);

  const validate = () => {
    const nextErrors = {};
    if (!email.trim() || !/^\S+@\S+\.\S+$/.test(email.trim())) {
      nextErrors.email = 'Please enter a valid email address.';
    }
    if (!password) {
      nextErrors.password = 'Password is required.';
    }
    return nextErrors;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setApiError('');
    const nextErrors = validate();
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setLoading(true);
    try {
      const res = await login({ email: email.trim(), password });
      const role = res.data?.user?.role;
      const fromPath = location.state?.from?.pathname;
      if (fromPath) {
        navigate(fromPath, { replace: true });
      } else if (role === 'admin') {
        navigate('/admin/dashboard', { replace: true });
      } else if (role === 'operator') {
        navigate('/operator/dashboard', { replace: true });
      } else {
        navigate('/customer/dashboard', { replace: true });
      }
    } catch (err) {
      setApiError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="section">
      <div className="container">
        <div className="auth-split">
          <aside className="auth-brand-panel">
            <div>
              <BrandLogo size={34} />
              <h2 style={{ fontSize: '1.65rem', marginTop: 22, marginBottom: 10 }}>
                Studio gear &amp; local rides, ready on schedule.
              </h2>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.94rem' }}>
                Sign in to manage active rentals, check reservation dates, or administer hub
                inventory.
              </p>
            </div>

            <div
              style={{
                borderRadius: 12,
                overflow: 'hidden',
                border: '1px solid var(--border-default)',
                height: 170,
              }}
            >
              <img
                src={FALLBACK_IMAGES.Cameras}
                alt="RentRelay studio camera showroom"
                style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
              />
            </div>

            <div style={{ display: 'grid', gap: 10, fontSize: '0.86rem', color: 'var(--text-secondary)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <CheckCircle2 size={15} color="var(--accent)" />
                <span>Date-locked reservations with transparent ₹ pricing</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <CheckCircle2 size={15} color="var(--accent)" />
                <span>Optional compatible lenses &amp; camera accessories</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <CheckCircle2 size={15} color="var(--accent)" />
                <span>Documented pickup and return inspections</span>
              </div>
            </div>
          </aside>

          <div className="card card-body" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
            <h1 className="page-title" style={{ marginBottom: 6 }}>
              Sign In to RentRelay
            </h1>
            <p className="page-subtitle" style={{ marginBottom: 22 }}>
              Enter your account credentials to continue.
            </p>

            {apiError && <div className="alert alert-error">{apiError}</div>}

            <form onSubmit={handleSubmit} noValidate>
              <FormInput
                id="login-email"
                label="Email Address"
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (apiError) setApiError('');
                  if (errors.email) setErrors((prev) => ({ ...prev, email: '' }));
                }}
                error={errors.email}
              />

              <FormInput
                id="login-password"
                label="Password"
                type="password"
                autoComplete="current-password"
                placeholder="Enter your password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (apiError) setApiError('');
                  if (errors.password) setErrors((prev) => ({ ...prev, password: '' }));
                }}
                error={errors.password}
              />

              <Button type="submit" variant="primary" size="lg" fullWidth loading={loading}>
                Sign In
              </Button>
            </form>

            <p style={{ marginTop: 20, fontSize: '0.88rem', color: 'var(--text-secondary)', textAlign: 'center' }}>
              New to RentRelay?{' '}
              <Link to="/register" className="link-animated">
                Create a customer account
              </Link>
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
