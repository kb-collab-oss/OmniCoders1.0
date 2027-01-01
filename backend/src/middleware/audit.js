// Middleware d'audit : journalise chaque accès à une ressource protégée.
// L'insertion en base se fait AVANT l'envoi de la réponse HTTP, pour que le
// journal soit cohérent avec la réponse (important pour les tests en CI).

const db = require('../config/db');
const logger = require('../config/logger');

function decisionFromStatus(code) {
  if (code >= 200 && code < 400) return 'autorise';
  if (code >= 400 && code < 500) return 'refuse';
  return 'erreur';
}

async function persistAudit(req, statusCode, action, ressource, resourceId, details) {
  const entry = {
    utilisateur_id: req.user?.id ?? null,
    etablissement_id: req.user?.etablissement_id ?? null,   // ← NOUVEAU
    role: req.user?.role ?? 'anonyme',
    action, ressource,
    ressource_id: resourceId != null ? String(resourceId) : null,
    methode: req.method,
    chemin: req.originalUrl,
    code_statut: statusCode,
    decision: decisionFromStatus(statusCode),
    ip: req.ip || null,
    user_agent: req.headers['user-agent'] || null,
    details: details || {},
  };

  try {
    await db.query(
      `INSERT INTO journal_audit
         (utilisateur_id, etablissement_id, role, action, ressource, ressource_id,
          methode, chemin, code_statut, decision, ip, user_agent, details)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)`,
      [
        entry.utilisateur_id, entry.etablissement_id, entry.role, entry.action,
        entry.ressource, entry.ressource_id, entry.methode, entry.chemin,
        entry.code_statut, entry.decision, entry.ip, entry.user_agent,
        JSON.stringify(entry.details),
      ]
    );
  } catch (err) {
    logger.error('audit_write_failed', { error: err.message });
  }
  logger.info('AUDIT', entry);
}

function auditAccess({ action, ressource, getResourceId, details } = {}) {
  return (req, res, next) => {
    const originalJson = res.json.bind(res);
    res.json = (body) => {
      const resourceId = typeof getResourceId === 'function' ? getResourceId(req) : req.params?.eleveId;
      const detailsObj = typeof details === 'function' ? details(req) : details;
      persistAudit(req, res.statusCode, action, ressource, resourceId, detailsObj)
        .finally(() => originalJson(body));
      return res;
    };
    next();
  };
}

module.exports = { auditAccess, persistAudit };

