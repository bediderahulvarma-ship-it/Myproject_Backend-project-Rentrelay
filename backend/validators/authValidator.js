const EMAIL_REGEX = /^\S+@\S+\.\S+$/;

function isStrongPassword(password) {
  if (typeof password !== 'string' || password.length < 8 || password.length > 128) {
    return false;
  }
  const hasLetter = /[A-Za-z]/.test(password);
  const hasDigit = /\d/.test(password);
  return hasLetter && hasDigit;
}

function validateRegister(body) {
  const errors = [];
  const { name, email, password, phone, role } = body;

  if (!name || typeof name !== 'string' || name.trim().length < 2) {
    errors.push({ field: 'name', message: 'Name must be at least 2 characters.' });
  }
  if (!email || typeof email !== 'string' || !EMAIL_REGEX.test(email.trim())) {
    errors.push({ field: 'email', message: 'Please provide a valid email address.' });
  }
  if (!isStrongPassword(password)) {
    errors.push({
      field: 'password',
      message: 'Password must be 8-128 characters and include at least one letter and one number.',
    });
  }
  if (phone !== undefined && phone !== '' && (typeof phone !== 'string' || phone.trim().length < 7)) {
    errors.push({ field: 'phone', message: 'Phone number must be at least 7 characters.' });
  }
  if (role !== undefined && !['customer', 'operator'].includes(role)) {
    errors.push({
      field: 'role',
      message: 'Public registration only allows customer or operator roles.',
    });
  }

  return errors;
}

function validateLogin(body) {
  const errors = [];
  const { email, password } = body;

  if (!email || typeof email !== 'string' || !EMAIL_REGEX.test(email.trim())) {
    errors.push({ field: 'email', message: 'Valid email is required.' });
  }
  if (!password || typeof password !== 'string') {
    errors.push({ field: 'password', message: 'Password is required.' });
  }

  return errors;
}

function validateChangePassword(body) {
  const errors = [];
  const { currentPassword, newPassword } = body;

  if (!currentPassword || typeof currentPassword !== 'string') {
    errors.push({ field: 'currentPassword', message: 'Current password is required.' });
  }
  if (!isStrongPassword(newPassword)) {
    errors.push({
      field: 'newPassword',
      message: 'New password must be 8-128 characters and include at least one letter and one number.',
    });
  }
  if (currentPassword && newPassword && currentPassword === newPassword) {
    errors.push({
      field: 'newPassword',
      message: 'New password must be different from your current password.',
    });
  }

  return errors;
}

module.exports = {
  validateRegister,
  validateLogin,
  validateChangePassword,
};
