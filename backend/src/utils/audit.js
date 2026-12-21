const AuditLog = require('../models/AuditLog');

/** Fire-and-forget audit trail (never blocks the request). */
function logAudit(req, action, entity = '', entityId = '', meta = {}) {
  try {
    AuditLog.create({
      user: req.user?._id || req.user?.id || null,
      userName: req.user?.name || 'guest',
      role: req.user?.role || 'guest',
      action, entity, entityId: String(entityId || ''), meta,
    }).catch(() => {});
  } catch { /* ignore */ }
}

module.exports = { logAudit };
