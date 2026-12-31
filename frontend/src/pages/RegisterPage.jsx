import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CheckCircle2 } from 'lucide-react';
import useAuth from '../hooks/useAuth';
import BrandLogo from '../components/BrandLogo';
import FormInput from '../components/FormInput';
import Button from '../components/Button';
import { FALLBACK_IMAGES } from '../data/sampleData';

export default function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: '',
  });
  const [errors, setErrors] = useState({});
  const [apiError, setApiError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleChange = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const validate = () => {
    const nextErrors = {};
    if (!form.name.trim() || form.name.trim().length < 2) {
      nextErrors.name = 'Full name must be at least 2 characters.';
    }
    if (!form.email.trim() || !/^\S+@\S+\.\S+$/.test(form.email.trim())) {
      nextErrors.email = 'Please enter a valid email address.';
    }
    if (form.phone.trim() && form.phone.trim().length < 7) {
      nextErrors.phone = 'Phone number must be at least 7 characters if provided.';
    }
    if (form.password.length < 8 || !/[A-Za-z]/.test(form.password) || !/\d/.test(form.password)) {
      nextErrors.password = 'Password must be 8+ chars with at least one letter and one number.';
    }
    if (form.confirmPassword !== form.password) {
      nextErrors.confirmPassword = 'Passwords do not match.';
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
      await register({
        name: form.name.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        role: 'customer',
        password: form.password,
      });
      navigate('/customer/dashboard', { replace: true });
    } catch (err) {
      if (err.errors?.length) {
        setApiError(err.errors.map((item) => item.message).join(' '));
      } else {
        setApiError(err.message);
      }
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
                Your local rental pass for Cameras, Cars &amp; Bikes.
              </h2>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.94rem' }}>
                Create a customer account to reserve equipment dates, customize camera lens kits,
                and track pickup condition records.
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
                src={FALLBACK_IMAGES.Cars}
                alt="RentRelay vehicle showcase"
                style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
              />
            </div>

            <div style={{ display: 'grid', gap: 10, fontSize: '0.86rem', color: 'var(--text-secondary)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <CheckCircle2 size={15} color="var(--accent)" />
                <span>Instant availability checks before booking</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <CheckCircle2 size={15} color="var(--accent)" />
                <span>Cancel eligible pending or approved bookings anytime</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <CheckCircle2 size={15} color="var(--accent)" />
                <span>Clear daily rates with zero online payment friction</span>
              </div>
            </div>
          </aside>

          <div className="card card-body">
            <h1 className="page-title" style={{ marginBottom: 6 }}>
              Create Customer Account
            </h1>
            <p className="page-subtitle" style={{ marginBottom: 22 }}>
              Register to browse and book Cameras, Cars, and Bikes.
            </p>

            {apiError && <div className="alert alert-error">{apiError}</div>}

            <form onSubmit={handleSubmit} noValidate>
              <FormInput
                id="reg-name"
                label="Full Name"
                placeholder="Aarav Sharma"
                value={form.name}
                onChange={(e) => handleChange('name', e.target.value)}
                error={errors.name}
              />

              <FormInput
                id="reg-email"
                label="Email Address"
                type="email"
                autoComplete="email"
                placeholder="aarav@example.com"
                value={form.email}
                onChange={(e) => handleChange('email', e.target.value)}
                error={errors.email}
              />

              <FormInput
                id="reg-phone"
                label="Phone Number (Optional)"
                type="tel"
                autoComplete="tel"
                placeholder="9876543210"
                value={form.phone}
                onChange={(e) => handleChange('phone', e.target.value)}
                error={errors.phone}
              />

              <FormInput
                id="reg-password"
                label="Password"
                type="password"
                autoComplete="new-password"
                placeholder="Min 8 chars (letters + numbers)"
                value={form.password}
                onChange={(e) => handleChange('password', e.target.value)}
                error={errors.password}
              />

              <FormInput
                id="reg-confirm-password"
                label="Confirm Password"
                type="password"
                autoComplete="new-password"
                placeholder="Re-enter your password"
                value={form.confirmPassword}
                onChange={(e) => handleChange('confirmPassword', e.target.value)}
                error={errors.confirmPassword}
              />

              <Button type="submit" variant="primary" size="lg" fullWidth loading={loading}>
                Create Account
              </Button>
            </form>

            <p style={{ marginTop: 20, fontSize: '0.88rem', color: 'var(--text-secondary)', textAlign: 'center' }}>
              Already have an account?{' '}
              <Link to="/login" className="link-animated">
                Sign in here
              </Link>
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
