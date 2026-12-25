 
const jwt = require('jsonwebtoken');

function authenticate(req, res, next) {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');

  if (scheme !== 'Bearer' || !token) {
    return res.status(401).json({ error: 'Token manquant' });
  }

   
   
  if (!process.env.JWT_SECRET) {
    console.error("ERREUR : JWT_SECRET n'est pas défini.");
    return res.status(500).json({ error: 'Configuration serveur invalide' });
  }

  try {
     
    req.user = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] });
    next();
  } catch {
     
    return res.status(401).json({ error: 'Token invalide ou expiré' });
  }
}

function requireSuperAdmin(req, res, next) {
  if (!req.user || req.user.role !== 'super_admin') {
    return res.status(403).json({ error: 'Accès réservé au super-administrateur' });
  }
  next();
}

module.exports = { authenticate, requireSuperAdmin };