function validateUserStatusUpdate(body) {
  const errors = [];
  const { accountStatus } = body;

  if (!accountStatus || !['pending', 'active', 'suspended'].includes(accountStatus)) {
    errors.push({
      field: 'accountStatus',
      message: 'accountStatus must be pending, active, or suspended.',
    });
  }

  return errors;
}

module.exports = {
  validateUserStatusUpdate,
};
