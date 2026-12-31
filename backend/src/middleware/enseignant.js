const pool = require('../config/db');
const logger = require('../config/logger');

const CODES_DB_INDISPO = [
  'ECONNREFUSED',
  'ETIMEDOUT',
  '57P01',
  '57P02',
  '57P03',
  '08000',
  '08003',
  '08006',
  '08001',
];

async function requireEnseignant(req, res, next) {
  // 1. Vérifier le rôle
if (!req.user || req.user.role !== 'enseignant') {
  return res.status(403).json({
    error: 'Accès réservé aux enseignants',
  });
}

// 2. Vérifier si le compte est désactivé
if (req.user.actif === false) {
  return res.status(403).json({
    error: 'Compte désactivé',
  });
}

  // 2. Vérifier les informations du JWT
  if (!req.user.id || !req.user.etablissement_id) {
    return res.status(403).json({
      error: 'Informations utilisateur ou établissement manquantes',
    });
  }

  try {
    // 3. Retrouver le profil enseignant et vérifier le compte
    const result = await pool.query(
      `SELECT e.id, e.utilisateur_id, e.etablissement_id,
              e.nom, e.prenom, e.specialites
       FROM enseignant e
       JOIN utilisateur u ON u.id = e.utilisateur_id
       WHERE u.id = $1
         AND u.etablissement_id = $2
         AND e.etablissement_id = $2
         AND u.role = 'enseignant'
         AND u.actif = TRUE`,
      [req.user.id, req.user.etablissement_id]
    );

    // 4. Refuser si le profil est absent ou le compte désactivé
    if (result.rows.length === 0) {
      return res.status(403).json({
        error: 'Profil enseignant introuvable ou compte désactivé',
      });
    }

    // 5. Mettre le profil à disposition des routes
    req.enseignant = result.rows[0];

    return next();
  } catch (err) {
    // 6. Détecter une indisponibilité de la base de données
    if (CODES_DB_INDISPO.includes(err.code)) {
      logger.error('middleware_enseignant_db_unavailable', {
        code: err.code,
        error: err.message,
        path: req.originalUrl,
        method: req.method,
      });

      return res.status(503).json({
        error: 'Service temporairement indisponible',
      });
    }

    // 7. Journaliser les autres erreurs inattendues
    logger.error('middleware_enseignant_error', {
      error: err.message,
      code: err.code,
      path: req.originalUrl,
      method: req.method,
    });

    return res.status(500).json({
      error: 'Erreur lors de la vérification du profil enseignant',
    });
  }
}

module.exports = { requireEnseignant };
