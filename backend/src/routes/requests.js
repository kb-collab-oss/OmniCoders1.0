const express = require('express');
const { createRequest } = require('../controllers/requestController');
const { auditAccess } = require('../middleware/audit');

const router = express.Router();

router.post(
  '/',
  auditAccess({ action: 'CREATE_REQUEST', ressource: 'demande_compte' }),
  createRequest
);

module.exports = router;