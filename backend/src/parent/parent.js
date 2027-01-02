const express = require('express');
const router = express.Router();

const {
  getMesEnfants,
  getNotesEnfant,
  getAbsencesEnfant,
  justifierAbsence,
  getJustificatifAbsence,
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
  getDestinataires,
  marquerMessageLu,
  envoyerMessage,
} = require('./parentMessagesController');
const { requireParent, verifierAccesEleve } = require('./parentAccess');
const { uploadJustificatif } = require('./justificatifUpload');
const { authenticate } = require('../middleware/auth');
const { auditAccess } = require('../middleware/audit');

// auditAccess est placé AVANT authenticate sur chaque route afin de tracer
// aussi les refus 401/403 (CDC §7.4 / TS-15).

// Enfants & suivi scolaire
router.get(
  '/eleves',
  auditAccess({ action: 'READ_ENFANTS', ressource: 'eleve' }),
  authenticate,
  requireParent,
  getMesEnfants
);
router.get(
  '/eleves/:eleveId/notes',
  auditAccess({
    action: 'LECTURE_NOTES',
    ressource: 'note',
    getResourceId: (req) => req.params.eleveId,
  }),
  authenticate,
  requireParent,
  verifierAccesEleve,
  getNotesEnfant
);
router.get(
  '/eleves/:eleveId/absences',
  auditAccess({
    action: 'LECTURE_ABSENCES',
    ressource: 'absence',
    getResourceId: (req) => req.params.eleveId,
  }),
  authenticate,
  requireParent,
  verifierAccesEleve,
  getAbsencesEnfant
);
router.post(
  '/eleves/:eleveId/absences/:absenceId/justifier',
  auditAccess({
    action: 'JUSTIFIER_ABSENCE',
    ressource: 'absence',
    getResourceId: (req) => req.params.absenceId,
  }),
  authenticate,
  requireParent,
  verifierAccesEleve,
  uploadJustificatif,
  justifierAbsence
);
router.get(
  '/eleves/:eleveId/absences/:absenceId/justificatif',
  auditAccess({
    action: 'READ_JUSTIFICATIF_ABSENCE',
    ressource: 'absence',
    getResourceId: (req) => req.params.absenceId,
  }),
  authenticate,
  requireParent,
  verifierAccesEleve,
  getJustificatifAbsence
);
router.get(
  '/eleves/:eleveId/devoirs',
  auditAccess({
    action: 'LECTURE_DEVOIRS',
    ressource: 'devoir',
    getResourceId: (req) => req.params.eleveId,
  }),
  authenticate,
  requireParent,
  verifierAccesEleve,
  getDevoirsEnfant
);
router.get(
  '/eleves/:eleveId/emploi-du-temps',
  auditAccess({
    action: 'LECTURE_EMPLOI_DU_TEMPS',
    ressource: 'emploi_du_temps',
    getResourceId: (req) => req.params.eleveId,
  }),
  authenticate,
  requireParent,
  verifierAccesEleve,
  getEmploiDuTempsEnfant
);
router.get(
  '/eleves/:eleveId/autorisations',
  auditAccess({
    action: 'LECTURE_AUTORISATIONS',
    ressource: 'autorisation',
    getResourceId: (req) => req.params.eleveId,
  }),
  authenticate,
  requireParent,
  verifierAccesEleve,
  getAutorisationsEnfant
);
router.post(
  '/eleves/:eleveId/autorisations/:autorisationId/repondre',
  auditAccess({
    action: 'SIGNER_AUTORISATION',
    ressource: 'autorisation',
    getResourceId: (req) => req.params.autorisationId,
  }),
  authenticate,
  requireParent,
  verifierAccesEleve,
  repondreAutorisation
);
router.get(
  '/eleves/:eleveId/incidents',
  auditAccess({
    action: 'LECTURE_INCIDENTS',
    ressource: 'incident',
    getResourceId: (req) => req.params.eleveId,
  }),
  authenticate,
  requireParent,
  verifierAccesEleve,
  getIncidentsEnfant
);

// Communication & circulaires
router.get(
  '/destinataires',
  auditAccess({ action: 'READ_DESTINATAIRES', ressource: 'utilisateur' }),
  authenticate,
  requireParent,
  getDestinataires
);
router.get(
  '/messages/recus',
  auditAccess({ action: 'READ_MESSAGES_RECUS', ressource: 'message' }),
  authenticate,
  requireParent,
  getMessagesRecus
);
router.get(
  '/messages/envoyes',
  auditAccess({ action: 'READ_MESSAGES_ENVOYES', ressource: 'message' }),
  authenticate,
  requireParent,
  getMessagesEnvoyes
);
router.get(
  '/circulaires',
  auditAccess({ action: 'READ_CIRCULAIRES', ressource: 'message' }),
  authenticate,
  requireParent,
  getCirculaires
);
router.patch(
  '/messages/:messageId/lu',
  auditAccess({
    action: 'MARK_READ',
    ressource: 'message',
    getResourceId: (req) => req.params.messageId,
  }),
  authenticate,
  requireParent,
  marquerMessageLu
);
router.post(
  '/messages',
  auditAccess({ action: 'SEND_MESSAGE', ressource: 'message' }),
  authenticate,
  requireParent,
  envoyerMessage
);

module.exports = router;