const express = require('express');
const { authenticate, requireSuperAdmin } = require('../middleware/auth');
const { auditAccess } = require('../middleware/audit');
const {
  createEtablissement,
  getEtablissementByCode,
  listEtablissements,
  listEtablissementsPublic,
} = require('../controllers/etablissementController');

const router = express.Router();

// Public : vérifier qu'un code établissement existe (utilisé par RequestAccount.jsx)
router.get('/verify/:code', getEtablissementByCode);
router.get('/public/list', listEtablissementsPublic);

// Super admin : créer / lister
router.post(
  '/',
  auditAccess({ action: 'CREATE_ETABLISSEMENT', ressource: 'etablissement' }),
  authenticate,
  requireSuperAdmin,
  createEtablissement
);

router.post(
  '/',
  auditAccess({ action: 'CREATE_ETABLISSEMENT', ressource: 'etablissement' }),
  authenticate,
  requireSuperAdmin,
  listEtablissements
);

router.get(
  '/',
  auditAccess({ action: 'READ_ETABLISSEMENTS', ressource: 'etablissement' }),
  authenticate,
  requireSuperAdmin,
  listEtablissements
);

module.exports = router;