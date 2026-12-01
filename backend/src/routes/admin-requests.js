const express = require('express');
const { getRequests, approveRequest, rejectRequest } = require('../controllers/requestController');
const { authenticate, requireSuperAdmin } = require('../middleware/auth');
const router = express.Router();

router.use(authenticate, requireSuperAdmin);
router.get('/', getRequests);
router.put('/:id/approve', approveRequest);
router.put('/:id/reject', rejectRequest);

module.exports = router;