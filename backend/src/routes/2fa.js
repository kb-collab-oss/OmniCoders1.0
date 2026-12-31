const express = require('express');
const { verify2FA, setup2FA, enable2FA, devCode } = require('../controllers/2faController');
const { authenticate } = require('../middleware/auth');
const router = express.Router();

router.post('/verify', verify2FA);            // public — tempToken requis
router.post('/setup',  authenticate, setup2FA);
router.post('/enable', authenticate, enable2FA);
router.get('/dev-code', devCode);              // dev/test only

module.exports = router;