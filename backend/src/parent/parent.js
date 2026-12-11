const express = require('express');
const router = express.Router();

// On importe depuis le même dossier
const { getMesEnfants, getNotesEnfant } = require('./parentController');
const { verifierAccesEleve } = require('./parentAccess');

// Le middleware auth est dans le dossier parent d'à côté
const { authenticate } = require('../middleware/auth'); 

router.use(authenticate);

router.get('/eleves', getMesEnfants);
router.get('/eleves/:eleveId/notes', verifierAccesEleve, getNotesEnfant);

module.exports = router;