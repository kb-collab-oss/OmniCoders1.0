const jwt = require('jsonwebtoken');
const pool = require('../config/db');
const logger = require('../config/logger');

async function authenticate(req, res, next) {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');

  if (scheme !== 'Bearer' || !token) {
    return res.status(401).json({ error: 'Token manquant' });
  }

  if (!process.env.JWT_SECRET) {
    logger.error('JWT_SECRET manquant');
    return res.status(500).json({ error: 'Configuration serveur invalide' });
  }

  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] });
  } catch {
    return res.status(401).json({ error: 'Token invalide ou expiré' });
  }

  try {
    const { rows } = await pool.query(
      'SELECT actif FROM utilisateur WHERE id = $1',
      [payload.id]
    );
    if (rows.length === 0 || rows[0].actif === false) {
      req.user = payload;
      return res.status(401).json({
        error: 'Compte désactivé ou introuvable',
        code: 'ACCOUNT_DISABLED',
      });
    }
  } catch (err) {
    logger.error('auth_db_check_failed', { error: err.message });
    return res.status(503).json({ error: 'Service temporairement indisponible' });
  }

  req.user = payload;
  return next();
}

// 🔒 Réservé au super-administrateur (paramétrage établissement)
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

// 🔒 Administrateurs : super_admin OU administration (scope = son établissement)
// Utilisé pour la gestion des demandes de comptes : chaque admin traite
// les demandes de SON établissement (isolation via etablissement_id du JWT).
function requireAdmin(req, res, next) {
  if (!req.user || !['super_admin', 'administration'].includes(req.user.role)) {
    return res.status(403).json({ error: 'Accès réservé aux administrateurs' });
  }
  if (req.user.twoFactorVerified !== true) {
    return res.status(403).json({
      error: "2FA obligatoire pour les actions d'administration",
      code: '2FA_REQUIRED',
    });
  }
  return next();
}

// 🔒 Réservé aux élèves (espace élève : /api/me/*, /api/eleves/*).
// Pas de 2FA exigée pour l'élève (EF-04 : obligatoire pour enseignants, administration, super-admin).
function requireEleve(req, res, next) {
  if (!req.user || req.user.role !== 'eleve') {
    return res.status(403).json({ error: 'Accès réservé aux élèves' });
  }
  return next();
}

module.exports = { authenticate, requireSuperAdmin, requireAdmin, requireEleve };
