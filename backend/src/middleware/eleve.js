const pool = require('../config/db');
const logger = require('../config/logger');

async function chargerEleve(req, res, next) {
  try {
    const result = await pool.query(
      `SELECT e.id, e.nom, e.prenom, e.matricule, e.statut, e.classe_id, e.etablissement_id,
              e.date_naissance::text AS date_naissance,
              c.nom AS classe_nom, c.niveau AS classe_niveau, c.annee_scolaire,
              u.email
       FROM eleve e
       JOIN utilisateur u ON u.id = e.utilisateur_id
       LEFT JOIN classe c ON c.id = e.classe_id
       WHERE e.utilisateur_id = $1 AND e.etablissement_id = $2`,
      [req.user.id, req.user.etablissement_id]
    );

    const eleve = result.rows[0];
    if (!eleve) {
      return res.status(403).json({ error: 'Aucune fiche élève associée à ce compte' });
    }
    if (eleve.statut !== 'actif') {
      return res.status(403).json({ error: "Cet élève n'est plus actif dans l'établissement" });
    }

    req.eleve = eleve;
    return next();
  } catch (err) {
    logger.error('charger_eleve_failed', { error: err.message });
    return next(err);
  }
}

module.exports = { chargerEleve };
