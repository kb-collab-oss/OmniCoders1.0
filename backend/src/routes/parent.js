const express = require('express');
const router = express.Router();
const { authenticate } = require('../middleware/auth');
const { requireParentEleveAccess } = require('../middleware/rbac');
const { getNotesEleve } = require('../controllers/notesController');

router.get(
  '/eleves/:eleveId/notes',
  authenticate,
  requireParentEleveAccess,
  getNotesEleve
);

module.exports = router;