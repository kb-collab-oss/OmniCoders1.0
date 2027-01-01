const express = require('express');
const { login } = require('../controllers/authController');
const { auditAccess } = require('../middleware/audit');
const router = express.Router();

router.post(
  '/login',
  auditAccess({
    action: 'LOGIN',
    ressource: 'auth',
    getResourceId: (req) => req.body?.email,
  }),
  login
);

module.exports = router;
