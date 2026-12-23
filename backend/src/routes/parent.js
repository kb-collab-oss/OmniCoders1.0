const express = require('express');
const router = express.Router();
const { authenticate } = require('../middleware/auth');
const { requireParentEleveAccess } = require('../middleware/rbac');
const { auditAccess } = require('../middleware/audit');
const { getNotesEleve } = require('../controllers/notesController');

router.get(
  '/eleves/:eleveId/notes',
  auditAccess({
    action: 'LECTURE_NOTES',
    ressource: 'note',
    getResourceId: (req) => req.params.eleveId,
  }),
  authenticate,
  requireParentEleveAccess,
  getNotesEleve
);

module.exports = router;