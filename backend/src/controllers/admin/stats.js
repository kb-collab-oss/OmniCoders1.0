const { pool, route } = require('./outils');

const getStats = route(async (req, res) => {
  const etab = [req.user.etablissement_id];
  const chiffres = await pool.query(
    `SELECT (SELECT count(*)::int FROM eleve WHERE etablissement_id = $1 AND statut = 'actif') AS eleves,
            (SELECT count(*)::int FROM enseignant WHERE etablissement_id = $1) AS enseignants,
            (SELECT count(*)::int FROM parent WHERE etablissement_id = $1) AS parents,
            (SELECT COALESCE(round(100.0 * count(*) FILTER (WHERE u.actif) / NULLIF(count(*), 0)), 0)::int
               FROM parent p JOIN utilisateur u ON u.id = p.utilisateur_id WHERE p.etablissement_id = $1) AS "tauxActivationParents",
            (SELECT count(*)::int FROM absence a JOIN eleve e ON e.id = a.eleve_id
              WHERE e.etablissement_id = $1 AND a.type = 'absence' AND a.supprime_le IS NULL
                AND a.date_absence >= date_trunc('week', CURRENT_DATE)) AS "absencesSemaine"`,
    etab
  );
  // Taux : part des élèves actifs de la classe absents au moins une fois sur les 30 derniers jours.
  const taux = await pool.query(
    `SELECT c.nom AS classe,
            COALESCE(round(100.0 * count(DISTINCT a.eleve_id) / NULLIF(count(DISTINCT e.id), 0), 1), 0)::float8 AS taux
       FROM classe c
       LEFT JOIN eleve e ON e.classe_id = c.id AND e.statut = 'actif'
       LEFT JOIN absence a ON a.eleve_id = e.id AND a.type = 'absence' AND a.supprime_le IS NULL
                          AND a.date_absence > CURRENT_DATE - 30
      WHERE c.etablissement_id = $1
      GROUP BY c.id ORDER BY c.nom`,
    etab
  );
  // Le journal d'audit est réservé au super-admin : aucune activité n'est renvoyée ici.
  res.json({ ...chiffres.rows[0], absenteisme: taux.rows, activite: [] });
});

module.exports = { getStats };
