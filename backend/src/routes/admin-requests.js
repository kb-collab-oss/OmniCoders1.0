const express = require('express');
const { getRequests, approveRequest, rejectRequest } = require('../controllers/requestController');
const { authenticate, requireAdmin } = require('../middleware/auth');
const { auditAccess } = require('../middleware/audit');

const router = express.Router();

router.get(
  '/',
  auditAccess({ action: 'READ_REQUESTS', ressource: 'demande_compte' }),
  authenticate,
  requireAdmin,
  getRequests
);

router.put(
  '/:id/approve',
  auditAccess({
    action: 'APPROVE_REQUEST',
    ressource: 'demande_compte',
    getResourceId: (req) => req.params.id,
  }),
  authenticate,
  requireAdmin,
  approveRequest
);

router.put(
  '/:id/reject',
  auditAccess({
    action: 'REJECT_REQUEST',
    ressource: 'demande_compte',
    getResourceId: (req) => req.params.id,
  }),
  authenticate,
  requireAdmin,
  rejectRequest
);

module.exports = router;
