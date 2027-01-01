const express = require('express');
const router = express.Router();

const {
  getMesEnfants,
  getNotesEnfant,
  getAbsencesEnfant,
  justifierAbsence,
  getDevoirsEnfant,
  getEmploiDuTempsEnfant,
  getAutorisationsEnfant,
  repondreAutorisation,
  getIncidentsEnfant,
} = require('./parentController');
const {
  getMessagesRecus,
  getMessagesEnvoyes,
  getCirculaires,
  marquerMessageLu,
  envoyerMessage,
} = require('./parentMessagesController');
const { requireParent, verifierAccesEleve } = require('./parentAccess');
const { authenticate } = require('../middleware/auth');

router.use(authenticate, requireParent);

// Enfants & suivi scolaire
router.get('/eleves', getMesEnfants);
router.get('/eleves/:eleveId/notes', verifierAccesEleve, getNotesEnfant);
router.get('/eleves/:eleveId/absences', verifierAccesEleve, getAbsencesEnfant);
router.post(
  '/eleves/:eleveId/absences/:absenceId/justifier',
  verifierAccesEleve,
  justifierAbsence
);
router.get('/eleves/:eleveId/devoirs', verifierAccesEleve, getDevoirsEnfant);
router.get('/eleves/:eleveId/emploi-du-temps', verifierAccesEleve, getEmploiDuTempsEnfant);
router.get('/eleves/:eleveId/autorisations', verifierAccesEleve, getAutorisationsEnfant);
router.post(
  '/eleves/:eleveId/autorisations/:autorisationId/repondre',
  verifierAccesEleve,
  repondreAutorisation
);
router.get('/eleves/:eleveId/incidents', verifierAccesEleve, getIncidentsEnfant);

// Communication & circulaires
router.get('/messages/recus', getMessagesRecus);
router.get('/messages/envoyes', getMessagesEnvoyes);
router.get('/circulaires', getCirculaires);
router.patch('/messages/:messageId/lu', marquerMessageLu);
router.post('/messages', envoyerMessage);

module.exports = router;