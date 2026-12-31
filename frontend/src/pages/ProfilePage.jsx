import { useState } from 'react';
import useAuth from '../hooks/useAuth';
import { authApi } from '../services/api';
import DashboardHeader from '../components/DashboardHeader';
import StatusBadge from '../components/StatusBadge';
import FormInput from '../components/FormInput';
import Button from '../components/Button';
import { formatDateTime } from '../utils/formatters';

export default function ProfilePage() {
  const { user } = useAuth();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    setMessage('');
    setError('');
    setSaving(true);
    try {
      await authApi.changePassword({ currentPassword, newPassword });
      setMessage('Password updated successfully. Your session has been refreshed.');
      setCurrentPassword('');
      setNewPassword('');
    } catch (err) {
      if (err.errors?.length) {
        setError(err.errors.map((item) => item.message).join(' '));
      } else {
        setError(err.message);
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <DashboardHeader
        title="Profile & Security"
        subtitle="Manage your personal account details and password security."
      />

      <div className="grid-2">
        <div className="card card-body">
          <h2 className="equipment-title" style={{ marginBottom: 14 }}>
            Account Overview
          </h2>
          <div style={{ display: 'grid', gap: 10, fontSize: '0.92rem' }}>
            <div>
              <strong>Name:</strong> {user?.name}
            </div>
            <div>
              <strong>Email:</strong> {user?.email}
            </div>
            <div>
              <strong>Phone:</strong> {user?.phone || 'Not provided'}
            </div>
            <div>
              <strong>Role:</strong> <StatusBadge status={user?.role} />
            </div>
            <div>
              <strong>Status:</strong> <StatusBadge status={user?.accountStatus} />
            </div>
            <div>
              <strong>Member Since:</strong>{' '}
              <span className="font-mono">{formatDateTime(user?.createdAt)}</span>
            </div>
          </div>
        </div>

        <div className="card card-body">
          <h2 className="equipment-title" style={{ marginBottom: 14 }}>
            Change Password
          </h2>
          {message && <div className="alert alert-success">{message}</div>}
          {error && <div className="alert alert-error">{error}</div>}
          <form onSubmit={handlePasswordChange}>
            <FormInput
              id="currentPassword"
              label="Current Password"
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              required
            />
            <FormInput
              id="newPassword"
              label="New Password (8+ chars, letters + numbers)"
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              required
            />
            <Button type="submit" variant="primary" loading={saving}>
              Update Password
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
}
