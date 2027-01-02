const express = require('express');
const router = express.Router();
const { authenticate, requireEleve } = require('../middleware/auth');
const { auditAccess } = require('../middleware/audit');
const { chargerEleve } = require('../middleware/eleve');
const eleve = require('../controllers/eleveController');

// Accès « par identifiant » : un élève ne peut lire que sa propre fiche .
// Si :id ≠ son id, le contrôleur répond 403 et le journal enregistre le refus (ressource_id = id demandé).
// Les accès parent / enseignant à cette ressource auront leurs propres routes (/api/parent/...).
router.get(
  '/:id/notes',
  auditAccess({ action: 'LECTURE_NOTES', ressource: 'note', getResourceId: (req) => req.params.id }),
  authenticate,
  requireEleve,
  chargerEleve,
  eleve.notesParId
);

module.exports = router;
