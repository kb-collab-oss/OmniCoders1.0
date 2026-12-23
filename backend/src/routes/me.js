const express = require('express');
const router = express.Router();
const { authenticate } = require('../middleware/auth');
const { auditAccess } = require('../middleware/audit');
const { getMesNotes } = require('../controllers/notesController');

router.get(
  '/notes',
  auditAccess({
    action: 'LECTURE_NOTES',
    ressource: 'note',
    getResourceId: (req) => req.user?.id,
  }),
  authenticate,
  getMesNotes
);

module.exports = router;