//Ce message semble être en anglais
const jwt = require('jsonwebtoken');

function authenticate(req, res, next) {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');

  if (scheme !== 'Bearer' || !token) {
    return res.status(401).json({ error: 'Token manquant' });
  }

  // JWT_SECRET est déjà vérifié au démarrage dans server.js ;
  // on garde ce garde-fou au cas où le middleware serait utilisé seul (tests).
  if (!process.env.JWT_SECRET) {
    console.error("ERREUR : JWT_SECRET n'est pas défini.");
    return res.status(500).json({ error: 'Configuration serveur invalide' });
  }

  try {
    // req.user contient : id, etablissement_id, role, email, nom, prenom
    req.user = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] });
    next();
  } catch {
    // 401 (et non 403) : le client doit se reconnecter
    return res.status(401).json({ error: 'Token invalide ou expiré' });
  }
}

function requireSuperAdmin(req, res, next) {
  if (!req.user || req.user.role !== 'super_admin') {
    return res.status(403).json({ error: 'Accès réservé au super-administrateur' });
  }
  // TS-12 : 2FA obligatoire pour actions d'administration
  if (req.user.twoFactorVerified !== true) {
    return res.status(403).json({
      error: '2FA obligatoire pour les actions d\'administration',
      code: '2FA_REQUIRED',
    });
  }
  return next();
}

module.exports = { authenticate, requireSuperAdmin };