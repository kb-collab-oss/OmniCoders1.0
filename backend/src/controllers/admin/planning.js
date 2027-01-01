const { pool, exiger, texte, identifiant, route, transaction, appartient } = require('./outils');

const JOURS = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];
const HEURE = /^([01]\d|2[0-3]):[0-5]\d$/;

const listAffectations = route(async (req, res) => {
  const { rows } = await pool.query(
    `SELECT a.id, a.enseignant_id AS "enseignantId", t.prenom || ' ' || t.nom AS enseignant,
            a.classe_id AS "classeId", c.nom AS classe, a.matiere_id AS "matiereId", m.libelle AS matiere, a.annee_scolaire
       FROM affectation a
       JOIN enseignant t ON t.id = a.enseignant_id
       JOIN classe c ON c.id = a.classe_id
       JOIN matiere m ON m.id = a.matiere_id
      WHERE c.etablissement_id = $1 ORDER BY c.nom, m.libelle`,
    [req.user.etablissement_id]
  );
  res.json({ items: rows });
});

async function references(etab, body, db) {
  const ids = [identifiant(body.enseignantId), identifiant(body.classeId), identifiant(body.matiereId)];
  await appartient('enseignant', ids[0], etab, 'Enseignant introuvable.', db);
  const classe = await appartient('classe', ids[1], etab, 'Classe introuvable.', db);
  await appartient('matiere', ids[2], etab, 'Matière introuvable.', db);
  return { ids, classe };
}

const createAffectation = route(async (req, res) => {
  const b = req.body || {};
  const { ids, classe } = await references(req.user.etablissement_id, b);
  exiger(b.annee_scolaire === undefined || b.annee_scolaire === classe.annee_scolaire,
    `L’année scolaire de cette classe est ${classe.annee_scolaire}.`);
  const { rows } = await pool.query(
    `INSERT INTO affectation (enseignant_id, classe_id, matiere_id, annee_scolaire)
     VALUES ($1, $2, $3, $4) RETURNING id`,
    [...ids, classe.annee_scolaire]
  );
  res.status(201).json(rows[0]);
});

const deleteAffectation = route(async (req, res) => {
  const { rowCount } = await pool.query(
    `DELETE FROM affectation a USING classe c
      WHERE a.classe_id = c.id AND a.id = $1 AND c.etablissement_id = $2`,
    [identifiant(req.params.id), req.user.etablissement_id]
  );
  exiger(rowCount, 'Affectation introuvable.', 404);
  res.status(204).end();
});

const getEmploiDuTemps = route(async (req, res) => {
  const etab = req.user.etablissement_id;
  const classeId = identifiant(req.query.classeId);
  await appartient('classe', classeId, etab, 'Classe introuvable.');
  const { rows } = await pool.query(
    `SELECT s.id, s.jour, to_char(s.heure_debut, 'HH24:MI') AS debut, to_char(s.heure_fin, 'HH24:MI') AS fin,
            m.libelle AS matiere, s.enseignant_id AS "enseignantId", t.prenom || ' ' || t.nom AS enseignant, s.salle
       FROM emploi_du_temps s
       JOIN matiere m ON m.id = s.matiere_id
       JOIN enseignant t ON t.id = s.enseignant_id
      WHERE s.classe_id = $1 ORDER BY s.jour, s.heure_debut`,
    [classeId]
  );
  res.json({ creneaux: rows });
});

const addCreneau = route(async (req, res) => {
  const etab = req.user.etablissement_id;
  const b = req.body || {};
  const salle = texte(b.salle, 50);
  exiger(JOURS.includes(b.jour), 'Jour invalide.');
  exiger(HEURE.test(b.debut) && HEURE.test(b.fin) && b.debut < b.fin, 'L’heure de fin doit être après l’heure de début.');
  exiger(salle, 'La salle est obligatoire.');

  const created = await transaction(async (db) => {
    // Un seul ajout à la fois par établissement, pour que deux ajouts simultanés ne créent pas de conflit.
    await db.query('SELECT pg_advisory_xact_lock($1)', [etab]);
    const { ids: [enseignantId, classeId, matiereId] } = await references(etab, b, db);
    const { rows } = await db.query(
      `SELECT s.enseignant_id, s.classe_id, lower(s.salle) = lower($7) AS salle_occupee
         FROM emploi_du_temps s JOIN classe c ON c.id = s.classe_id
        WHERE c.etablissement_id = $1 AND s.jour = $2 AND s.heure_debut < $4 AND s.heure_fin > $3
          AND (s.enseignant_id = $5 OR s.classe_id = $6 OR lower(s.salle) = lower($7))`,
      [etab, b.jour, b.debut, b.fin, enseignantId, classeId, salle]
    );
    if (rows.length) {
      const causes = [];
      if (rows.some((c) => c.enseignant_id === enseignantId)) causes.push('cet enseignant a déjà un cours');
      if (rows.some((c) => c.classe_id === classeId)) causes.push('cette classe a déjà un cours');
      if (rows.some((c) => c.salle_occupee)) causes.push('la salle est déjà occupée');
      exiger(false, `Conflit à cette heure : ${causes.join(', ')}.`, 409);
    }
    return (await db.query(
      `INSERT INTO emploi_du_temps (classe_id, matiere_id, enseignant_id, jour, heure_debut, heure_fin, salle)
       VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
      [classeId, matiereId, enseignantId, b.jour, b.debut, b.fin, salle]
    )).rows[0];
  });
  res.status(201).json(created);
});

const deleteCreneau = route(async (req, res) => {
  const { rowCount } = await pool.query(
    `DELETE FROM emploi_du_temps s USING classe c
      WHERE s.classe_id = c.id AND s.id = $1 AND c.etablissement_id = $2`,
    [identifiant(req.params.id), req.user.etablissement_id]
  );
  exiger(rowCount, 'Cours introuvable.', 404);
  res.status(204).end();
});

module.exports = { listAffectations, createAffectation, deleteAffectation, getEmploiDuTemps, addCreneau, deleteCreneau };
