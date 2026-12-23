const express = require('express');
const router = express.Router();
const { authenticate } = require('../middleware/auth');
const { getMesNotes } = require('../controllers/notesController');

router.get('/notes', authenticate, getMesNotes);

module.exports = router;