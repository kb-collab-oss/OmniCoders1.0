const express = require('express');
const { authenticate, requireAdmin } = require('../middleware/auth');
const { auditAccess } = require('../middleware/audit');
const { listMatieres, createMatiere, updateMatiere } = require('../controllers/matieresController');
const { listClasses, createClass, updateClass } = require('../controllers/classesController');
const eleves = require('../controllers/admin/eleves');
const planning = require('../controllers/admin/planning');
const { listNotes, bulletinEleve, publierBulletins } = require('../controllers/admin/notes');
const vie = require('../controllers/admin/vieScolaire');
const com = require('../controllers/admin/communication');
const { getStats } = require('../controllers/admin/stats');

const router = express.Router();

// Choix : rien n'est supprimé (notes et absences en dépendent). Un élève passe « sorti » ou « archivé ».
// Les comptes parents et enseignants sont gérés par le super-admin.

const proteger = (action, ressource) => [
  auditAccess({ action, ressource, getResourceId: (req) => req.params.id }),
  authenticate,
  requireAdmin,
];

router.get('/matieres', proteger('READ_MATIERES', 'matiere'), listMatieres);
router.post('/matieres', proteger('CREATE_MATIERE', 'matiere'), createMatiere);
router.patch('/matieres/:id', proteger('UPDATE_MATIERE', 'matiere'), updateMatiere);
router.get('/classes', proteger('READ_CLASSES', 'classe'), listClasses);
router.post('/classes', proteger('CREATE_CLASS', 'classe'), createClass);
router.patch('/classes/:id', proteger('UPDATE_CLASS', 'classe'), updateClass);
router.get('/vie-scolaire', proteger('LIST_VIE_SCOLAIRE', 'incident'), vie.listSanctions);
router.post('/vie-scolaire', proteger('CREATE_VIE_SCOLAIRE', 'incident'), vie.createSanction);
router.get('/notes', proteger('LIST_NOTES', 'note'), listNotes);
router.get('/eleves/:id/bulletin.pdf', proteger('TELECHARGEMENT_BULLETIN', 'bulletin'), bulletinEleve);
router.post('/bulletins/publier', proteger('PUBLIER_BULLETINS', 'bulletin'), publierBulletins);
router.get('/stats', proteger('GET_STATS', 'stats'), getStats);
router.get('/eleves', proteger('LIST_ELEVES', 'eleve'), eleves.listEleves);
router.post('/eleves', proteger('CREATE_ELEVE', 'eleve'), eleves.createEleve);
router.patch('/eleves/:id', proteger('AFFECT_ELEVE', 'eleve'), eleves.affectEleve);
router.post('/eleves/:id/parents', proteger('LINK_PARENT', 'parent_eleve'), eleves.linkParent);
router.patch('/eleves/:id/parents/:parentId', proteger('UPDATE_LINK', 'parent_eleve'), eleves.updateLink);
router.get('/parents', proteger('LIST_PARENTS', 'parent'), eleves.listParents);
router.get('/enseignants', proteger('LIST_ENSEIGNANTS', 'enseignant'), eleves.listEnseignants);
router.get('/affectations', proteger('LIST_AFFECTATIONS', 'affectation'), planning.listAffectations);
router.post('/affectations', proteger('CREATE_AFFECTATION', 'affectation'), planning.createAffectation);
router.delete('/affectations/:id', proteger('DELETE_AFFECTATION', 'affectation'), planning.deleteAffectation);
router.get('/emploi-du-temps', proteger('GET_EMPLOI_DU_TEMPS', 'emploi_du_temps'), planning.getEmploiDuTemps);
router.post('/emploi-du-temps/creneaux', proteger('ADD_CRENEAU', 'emploi_du_temps'), planning.addCreneau);
router.delete('/emploi-du-temps/creneaux/:id', proteger('DELETE_CRENEAU', 'emploi_du_temps'), planning.deleteCreneau);
router.get('/justificatifs', proteger('LIST_JUSTIFICATIFS', 'absence'), vie.listJustificatifs);
router.post('/justificatifs/:id/decision', proteger('DECIDE_JUSTIFICATIF', 'absence'), vie.decideJustificatif);
router.get('/sanctions', proteger('LIST_SANCTIONS', 'incident'), vie.listSanctions);
router.post('/sanctions', proteger('CREATE_SANCTION', 'incident'), vie.createSanction);
router.get('/circulaires', proteger('LIST_CIRCULAIRES', 'message'), com.listCirculaires);
router.get('/circulaires/:id', proteger('GET_CIRCULAIRE', 'message'), com.getCirculaire);
router.post('/circulaires', proteger('CREATE_CIRCULAIRE', 'message'), com.createCirculaire);
router.post('/circulaires/:id/relance', proteger('REMIND_CIRCULAIRE', 'message'), com.remindCirculaire);
router.get('/autorisations', proteger('LIST_AUTORISATIONS', 'autorisation'), com.listAutorisations);
router.get('/autorisations/:id', proteger('GET_AUTORISATION', 'autorisation'), com.getAutorisation);
router.post('/autorisations', proteger('CREATE_AUTORISATION', 'autorisation'), com.createAutorisation);

module.exports = router;
