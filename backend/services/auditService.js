const AuditLog = require('../models/AuditLog');

/**
 * Record an important system or user action in the auditlogs collection.
 * Never store passwords, tokens, or secrets in audit descriptions.
 */
async function recordAudit({
  userId = null,
  action,
  entityType,
  entityId = null,
  description,
  session = null,
}) {
  try {
    const doc = {
      userId,
      action,
      entityType,
      entityId,
      description,
    };

    if (session) {
      await AuditLog.create([doc], { session });
    } else {
      await AuditLog.create(doc);
    }
  } catch (err) {
    console.error('[AuditLog] Failed to record audit entry:', err.message);
  }
}

module.exports = {
  recordAudit,
};
