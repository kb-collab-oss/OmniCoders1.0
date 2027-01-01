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

const PG_INT_MAX = 2147483647;

function parsePositiveInt(raw) {
  if (typeof raw !== 'string' || !/^[1-9]\d*$/.test(raw)) {
    return null;
  }
  const value = Number(raw);
  if (!Number.isSafeInteger(value) || value > PG_INT_MAX) {
    return null;
  }
  return value;
}

function handleDbError(err, res, req, eventName, fallbackMessage) {
  if (CODES_DB_INDISPO.includes(err.code)) {
    logger.error(`${eventName}_db_unavailable`, {
      code: err.code,
      error: err.message,
      path: req.originalUrl,
      method: req.method,
    });
    return res.status(503).json({
      error: 'Service temporairement indisponible',
    });
  }

  logger.error(eventName, {
    code: err.code,
    error: err.message,
    path: req.originalUrl,
    method: req.method,
  });
  return res.status(500).json({ error: fallbackMessage });
}

async function requireParent(req, res, next) {
  if (!req.user || req.user.role !== 'parent') {
    return res.status(403).json({
      error: 'Accès réservé aux parents',
    });
  }

  if (req.user.actif === false) {
    return res.status(403).json({
      error: 'Compte désactivé',
    });
  }

  if (!req.user.id || !req.user.etablissement_id) {
    return res.status(403).json({
      error: 'Informations utilisateur ou établissement manquantes',
    });
  }

  try {
    const result = await pool.query(
      `SELECT p.id, p.utilisateur_id, p.etablissement_id,
              p.nom, p.prenom, p.telephone
       FROM parent p
       JOIN utilisateur u ON u.id = p.utilisateur_id
       WHERE u.id = $1
         AND u.etablissement_id = $2
         AND p.etablissement_id = $2
         AND u.role = 'parent'
         AND u.actif = TRUE`,
      [req.user.id, req.user.etablissement_id]
    );

    if (result.rows.length === 0) {
      return res.status(403).json({
        error: 'Profil parent introuvable ou compte désactivé',
      });
    }

    req.parent = result.rows[0];
    return next();
  } catch (err) {
    return handleDbError(
      err,
      res,
      req,
      'middleware_parent_error',
      'Erreur lors de la vérification du profil parent'
    );
  }
}

async function verifierAccesEleve(req, res, next) {
  if (!req.parent || !req.parent.id || !req.parent.etablissement_id) {
    return res.status(403).json({
      error: 'Profil parent requis',
    });
  }

  const eleveId = parsePositiveInt(req.params.eleveId);
  if (eleveId === null) {
    return res.status(400).json({
      error: 'Identifiant élève invalide',
    });
  }

  try {
    const result = await pool.query(
      `SELECT pe.parent_id, pe.eleve_id, pe.lien_parente,
              pe.droit_acces, pe.droit_justification,
              pe.droit_signature, pe.droit_messages
       FROM parent_eleve pe
       JOIN parent p ON p.id = pe.parent_id
       JOIN eleve e ON e.id = pe.eleve_id
       WHERE pe.parent_id = $1
         AND pe.eleve_id = $2
         AND p.etablissement_id = $3
         AND e.etablissement_id = $3
         AND pe.droit_acces = TRUE`,
      [req.parent.id, eleveId, req.parent.etablissement_id]
    );

    if (result.rows.length === 0) {
      return res.status(403).json({
        error: 'Accès interdit. Cet élève ne fait pas partie de vos enfants.',
      });
    }

    req.eleveAccess = result.rows[0];
    return next();
  } catch (err) {
    return handleDbError(
      err,
      res,
      req,
      'middleware_parent_access_error',
      'Erreur serveur lors de la vérification des droits'
    );
  }
}

module.exports = {
  requireParent,
  verifierAccesEleve,
  parsePositiveInt,
  handleDbError,
};