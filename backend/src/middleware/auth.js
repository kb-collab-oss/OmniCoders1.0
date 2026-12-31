const jwt = require('jsonwebtoken');
const logger = require('../config/logger');
const pool = require('../config/db');

async function authenticate(req, res, next) {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');

  if (scheme !== 'Bearer' || !token) {
    return res.status(401).json({
      error: 'Token manquant'
    });
  }

  if (!process.env.JWT_SECRET) {
    logger.error('jwt_secret_missing', {
      path: req.originalUrl,
      method: req.method
    });

    return res.status(500).json({
      error: 'Configuration serveur invalide'
    });
  }

  let payload;

  try {
    payload = jwt.verify(
      token,
      process.env.JWT_SECRET,
      { algorithms: ['HS256'] }
    );
  } catch {
    return res.status(401).json({
      error: 'Token invalide ou expiré'
    });
  }

  let rows;

  try {
    const result = await pool.query(
      'SELECT actif, double_auth FROM utilisateur WHERE id = $1',
      [payload.id]
    );

    rows = result.rows;

    if (rows.length === 0 || rows[0].actif === false) {
      return res.status(401).json({
        error: 'Compte désactivé ou introuvable',
        code: 'ACCOUNT_DISABLED'
      });
    }
  } catch (err) {
    logger.error('auth_db_check_failed', {
      error: err.message,
      code: err.code
    });

    return res.status(503).json({
      error: 'Service temporairement indisponible'
    });
  }

  req.user = {
    ...payload,
    double_auth: rows[0].double_auth
  };

  return next();
}

// Réservé aux administrateurs et super-administrateurs.
function requireAdmin(req, res, next) {
  if (
    !req.user ||
    !['admin', 'administration', 'super_admin'].includes(req.user.role)
  ) {
    return res.status(403).json({
      error: 'Accès réservé à l’administrateur'
    });
  }

  return next();
}

// Réservé au super-administrateur.
function requireSuperAdmin(req, res, next) {
  if (!req.user || req.user.role !== 'super_admin') {
    return res.status(403).json({
      error: 'Accès réservé au super-administrateur'
    });
  }

  if (req.user.double_auth === false) {
    return res.status(403).json({
      error: 'La double authentification est obligatoire',
      code: '2FA_REQUIRED'
    });
  }

  return next();
}

module.exports = {
  authenticate,
  requireAdmin,
  requireSuperAdmin
};
