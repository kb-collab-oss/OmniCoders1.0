
const jwt = require('jsonwebtoken');
const logger = require('../config/logger');

function authenticate(req, res, next) {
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
}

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
