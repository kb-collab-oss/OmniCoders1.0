const express = require('express');
const { authenticate, requireSuperAdmin } = require('../middleware/auth');
const { auditAccess } = require('../middleware/audit');
const { getAuditLogs } = require('../controllers/auditController');

const router = express.Router();

router.get(
  '/',
  auditAccess({ action: 'READ_AUDIT_LOGS', ressource: 'journal_audit' }),
  authenticate,
  requireSuperAdmin,
  getAuditLogs
);

module.exports = router;