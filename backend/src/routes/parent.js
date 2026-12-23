const express = require('express');
const router = express.Router();
const { authenticate } = require('../middlewares/auth');
const { requireParentEleveAccess } = require('../middlewares/rbac');
const { auditAccess } = require('../middleware/audit');
const { getNotesEleve } = require('../controllers/notesController');

router.get(
  '/eleves/:eleveId/notes',
  authenticate,
  auditAccess({
    action: 'LECTURE_NOTES',
    ressource: 'note',
    getResourceId: (req) => req.params.eleveId,
    details: (req) => ({ eleveId: req.params.eleveId }),
  }),
  requireParentEleveAccess,
  getNotesEleve
);

module.exports = router;