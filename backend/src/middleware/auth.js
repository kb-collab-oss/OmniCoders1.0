const jwt = require('jsonwebtoken');
const pool = require('../config/db');

async function authenticate(req, res, next) {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');
  const logger = require('../config/logger');

  if (scheme !== 'Bearer' || !token) {
    return res.status(401).json({ error: 'Token manquant' });
  }

  if (!process.env.JWT_SECRET) {
    console.error("ERREUR : JWT_SECRET n'est pas défini.");
    return res.status(500).json({ error: 'Configuration serveur invalide' });
  }

  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] });
  } catch {
    return res.status(401).json({ error: 'Token invalide ou expiré' });
  }

  // 🔒 Vérifier que le compte est toujours actif en base.
  // Empêche un compte désactivé de continuer à utiliser un ancien token.
  try {
    const { rows } = await pool.query(
      'SELECT actif FROM utilisateur WHERE id = $1',
      [payload.id]
    );

    if (rows.length === 0 || rows[0].actif === false) {
      // On positionne req.user pour que auditAccess puisse logger qui a tenté
      req.user = payload;
      return res.status(401).json({
        error: 'Compte désactivé ou introuvable',
        code: 'ACCOUNT_DISABLED',
      });
    }
  } catch (err) {
    logger.error('auth_db_check_failed', { error: err.message });
    // Base indisponible → 503 (fail closed : on n'autorise pas l'accès)
    return res.status(503).json({ error: 'Service temporairement indisponible' });
  }

  req.user = payload;
  return next();
}

function requireSuperAdmin(req, res, next) {
  if (!req.user || req.user.role !== 'super_admin') {
    return res.status(403).json({ error: 'Accès réservé au super-administrateur' });
  }
  if (req.user.twoFactorVerified !== true) {
    return res.status(403).json({
      error: "2FA obligatoire pour les actions d'administration",
      code: '2FA_REQUIRED',
    });
  }
  return next();
}

module.exports = { authenticate, requireSuperAdmin };