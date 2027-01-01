const { pool, exiger, texte, identifiant, date, route, transaction, appartient } = require('./outils');

const STATUTS = ['en_attente', 'justifiee', 'refusee'];
const TYPES = ['incident', 'sanction', 'recompense'];
const GRAVITES = ['faible', 'moyenne', 'grave'];

const listJustificatifs = route(async (req, res) => {
  const { statut } = req.query;
  exiger(!statut || STATUTS.includes(statut), 'Statut invalide.');
  const { rows } = await pool.query(
    `SELECT a.id, e.prenom || ' ' || e.nom AS eleve, COALESCE(c.nom, '') AS classe,
            COALESCE(p.prenom || ' ' || p.nom, '') AS parent, to_char(a.date_absence, 'YYYY-MM-DD') AS "dateAbsence",
            COALESCE(a.motif_justification, a.motif, '') AS motif, a.statut_justification AS statut
       FROM absence a
       JOIN eleve e ON e.id = a.eleve_id
       LEFT JOIN classe c ON c.id = e.classe_id
       LEFT JOIN parent p ON p.id = a.parent_justif_id
      WHERE e.etablissement_id = $1 AND a.supprime_le IS NULL AND a.statut_justification = ANY($2)
      ORDER BY a.date_absence DESC`,
    [req.user.etablissement_id, statut ? [statut] : STATUTS]
  );
  res.json({ items: rows });
});

const decideJustificatif = route(async (req, res) => {
  const id = identifiant(req.params.id);
  const decision = req.body?.statut_justification;
  exiger(['justifiee', 'refusee'].includes(decision), 'Décision invalide.');
  const { rows } = await pool.query(
    `UPDATE absence a SET statut_justification = $1 FROM eleve e
      WHERE a.eleve_id = e.id AND a.id = $2 AND e.etablissement_id = $3
        AND a.statut_justification = 'en_attente' AND a.supprime_le IS NULL
      RETURNING a.id, a.statut_justification AS statut`,
    [decision, id, req.user.etablissement_id]
  );
  exiger(rows.length, 'Justificatif introuvable ou déjà traité.', 409);
  res.json(rows[0]);
});

const listSanctions = route(async (req, res) => {
  const { type } = req.query;
  exiger(!type || TYPES.includes(type), 'Type invalide.');
  const { rows } = await pool.query(
    `SELECT i.id, i.type, i.gravite, i.description, to_char(i.date_incident, 'YYYY-MM-DD') AS date,
            string_agg(e.prenom || ' ' || e.nom, ', ' ORDER BY e.nom) AS eleve,
            string_agg(DISTINCT COALESCE(c.nom, ''), ', ') AS classe,
            COALESCE(max(t.prenom || ' ' || t.nom), 'Administration') AS par
       FROM incident i
       JOIN incident_eleve ie ON ie.incident_id = i.id
       JOIN eleve e ON e.id = ie.eleve_id
       LEFT JOIN classe c ON c.id = e.classe_id
       LEFT JOIN enseignant t ON t.utilisateur_id = i.declarant_id
      WHERE e.etablissement_id = $1 AND i.supprime_le IS NULL AND ($3::text IS NULL OR i.type = $3)
      GROUP BY i.id
     HAVING strpos(lower(string_agg(e.prenom || ' ' || e.nom, ', ')), lower($2)) > 0 OR $2 = ''
      ORDER BY i.date_incident DESC, i.id DESC`,
    [req.user.etablissement_id, texte(req.query.q), type || null]
  );
  res.json({ items: rows });
});

const createSanction = route(async (req, res) => {
  const etab = req.user.etablissement_id;
  const b = req.body || {};
  const description = texte(b.description, 2000);
  const gravite = b.gravite || null;
  exiger(Array.isArray(b.eleveIds) && b.eleveIds.length > 0 && b.eleveIds.length <= 100, 'Choisissez l’élève concerné.');
  exiger(TYPES.includes(b.type), 'Choisissez le type.');
  exiger(description.length >= 5, 'Décrivez les faits (5 caractères minimum).');
  exiger(gravite === null || GRAVITES.includes(gravite), 'Gravité invalide.');
  const jour = date(b.date_incident);
  const ids = [...new Set(b.eleveIds.map(identifiant))];

  const id = await transaction(async (db) => {
    for (const eleveId of ids) await appartient('eleve', eleveId, etab, 'Élève introuvable.', db);
    const { rows } = await db.query(
      `INSERT INTO incident (declarant_id, type, date_incident, description, gravite, visible_familles)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
      [req.user.id, b.type, jour, description, gravite, b.visible_familles === true]
    );
    for (const eleveId of ids) {
      await db.query('INSERT INTO incident_eleve (incident_id, eleve_id) VALUES ($1, $2)', [rows[0].id, eleveId]);
    }
    return rows[0].id;
  });
  res.status(201).json({ id });
});

module.exports = { listJustificatifs, decideJustificatif, listSanctions, createSanction };
