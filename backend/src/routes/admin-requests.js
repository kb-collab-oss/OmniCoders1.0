const express = require('express');
const { getRequests, approveRequest, rejectRequest } = require('../controllers/requestController');
const { authenticate, requireSuperAdmin } = require('../middleware/auth');
const { auditAccess } = require('../middleware/audit');

const router = express.Router();

router.get(
  '/',
  auditAccess({ action: 'READ_REQUESTS', ressource: 'demande_compte' }),
  authenticate,
  requireSuperAdmin,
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
  requireSuperAdmin,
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
  requireSuperAdmin,
  rejectRequest
);

module.exports = router;