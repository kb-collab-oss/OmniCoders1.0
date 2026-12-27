const express = require('express');
const { getSettings, updateSettings } = require('../controllers/settingsController');
const { authenticate, requireSuperAdmin } = require('../middleware/auth');
const { auditAccess } = require('../middleware/audit');

const router = express.Router();

router.get(
  '/',
  auditAccess({ action: 'READ_SETTINGS', ressource: 'parametre_etablissement' }),
  authenticate,
  requireSuperAdmin,
  getSettings
);

router.put(
  '/',
  auditAccess({ action: 'UPDATE_SETTINGS', ressource: 'parametre_etablissement' }),
  authenticate,
  requireSuperAdmin,
  updateSettings
);

module.exports = router;