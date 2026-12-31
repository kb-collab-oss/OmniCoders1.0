
const jwt = require('jsonwebtoken');
const logger = require('../config/logger');

async function authenticate(req, res, next) {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');

  if (scheme !== 'Bearer' || !token) {
    return res.status(401).json({
      error: 'Token manquant'
    });
  }

  // JWT_SECRET est vérifié au démarrage dans server.js.
  // Ce garde-fou protège également les utilisations isolées du middleware.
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
    // req.user contient : id, etablissement_id, role, email, nom, prenom
    req.user = jwt.verify(
      token,
      process.env.JWT_SECRET,
      { algorithms: ['HS256'] }
    );

    return next();
  } catch (err) {
    // Le client doit se reconnecter.
    // Ne jamais journaliser le token.
    return res.status(401).json({
      error: 'Token invalide ou expiré'
    });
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
