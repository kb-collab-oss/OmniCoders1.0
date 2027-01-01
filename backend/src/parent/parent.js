const express = require('express');
const router = express.Router();

const {
  getMesEnfants,
  getNotesEnfant,
  getAbsencesEnfant,
  justifierAbsence,
} = require('./parentController');
const { requireParent, verifierAccesEleve } = require('./parentAccess');
const { authenticate } = require('../middleware/auth');

router.use(authenticate, requireParent);

router.get('/eleves', getMesEnfants);
router.get('/eleves/:eleveId/notes', verifierAccesEleve, getNotesEnfant);
router.get('/eleves/:eleveId/absences', verifierAccesEleve, getAbsencesEnfant);
router.post('/eleves/:eleveId/absences/:absenceId/justifier', verifierAccesEleve, justifierAbsence);

module.exports = router;