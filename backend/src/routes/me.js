const express = require('express');
const router = express.Router();
const { authenticate, requireEleve } = require('../middleware/auth');
const { auditAccess } = require('../middleware/audit');
const { chargerEleve } = require('../middleware/eleve');
const eleve = require('../controllers/eleveController');

// Espace élève : l'élève est TOUJOURS celui du JWT, jamais celui de l'URL.
// Chaîne (même modèle que les routes admin) : journal d'audit → JWT valide → rôle « eleve » → fiche élève.
// Le journal est placé en premier : il enregistre aussi les refus (401 anonyme, 403 mauvais rôle).
const garde = (action, ressource) => [
  auditAccess({ action, ressource, getResourceId: (req) => req.user?.id }),
  authenticate,
  requireEleve,
  chargerEleve,
];

router.get('/profil', ...garde('LECTURE_PROFIL', 'eleve'), eleve.profil);
router.get('/notes', ...garde('LECTURE_NOTES', 'note'), eleve.notes);
router.get('/bulletin', ...garde('LECTURE_BULLETIN', 'bulletin'), eleve.bulletinEcran);
router.get('/bulletin.pdf', ...garde('TELECHARGEMENT_BULLETIN', 'bulletin'), eleve.bulletin);
router.get('/emploi-du-temps', ...garde('LECTURE_EMPLOI_DU_TEMPS', 'emploi_du_temps'), eleve.emploiDuTemps);
router.get('/devoirs', ...garde('LECTURE_DEVOIRS', 'devoir'), eleve.devoirs);
router.get('/absences', ...garde('LECTURE_ABSENCES', 'absence'), eleve.absences);
router.get('/vie-scolaire', ...garde('LECTURE_VIE_SCOLAIRE', 'incident'), eleve.vieScolaire);
router.get('/autorisations', ...garde('LECTURE_AUTORISATIONS', 'autorisation'), eleve.autorisations);

module.exports = router;
