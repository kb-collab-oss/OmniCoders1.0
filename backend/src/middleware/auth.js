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

  // Vérifier la configuration JWT.
  if (!process.env.JWT_SECRET) {
    logger.error('jwt_secret_missing', {
      path: req.originalUrl,
      method: req.method
    });

    return res.status(500).json({
      error: 'Configuration serveur invalide'
    });
  }

  // Vérifier la validité du token.
  let payload;

  try {
    payload = jwt.verify(
      token,
      process.env.JWT_SECRET,
      { algorithms: ['HS256'] }
    );
  } catch (err) {
    return res.status(401).json({
      error: 'Token invalide ou expiré'
    });
  }

  // Vérifier que le compte existe et est actif.
  try {
    const { rows } = await pool.query(
      'SELECT actif FROM utilisateur WHERE id = $1',
      [payload.id]
    );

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

  // L'utilisateur est authentifié.
  req.user = payload;

  return next();
}

// Réservé au super-administrateur.
function requireSuperAdmin(req, res, next) {
  if (!req.user || req.user.role !== 'super_admin') {
    return res.status(403).json({
      error: 'Accès réservé au super-administrateur'
    });
  }

  return next();
}

module.exports = {
  authenticate,
  requireSuperAdmin
};
