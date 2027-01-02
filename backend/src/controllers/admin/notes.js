const { pool, identifiant, route, appartient } = require('./outils');

// Notes publiées par les enseignants, pour une classe de l'établissement.
const listNotes = route(async (req, res) => {
  const etab = req.user.etablissement_id;
  const classeId = identifiant(req.query.classeId);
  await appartient('classe', classeId, etab, 'Classe introuvable.');
  const { rows } = await pool.query(
    `SELECT n.id, e.prenom || ' ' || e.nom AS eleve, m.libelle AS matiere, p.nom AS periode,
            n.intitule, n.valeur, n.bareme, n.date_evaluation::text AS date,
            t.prenom || ' ' || t.nom AS enseignant
       FROM note n
       JOIN eleve e ON e.id = n.eleve_id
       JOIN matiere m ON m.id = n.matiere_id
       JOIN periode p ON p.id = n.periode_id
       JOIN enseignant t ON t.id = n.enseignant_id
      WHERE e.classe_id = $1 AND e.etablissement_id = $2
        AND n.publiee = TRUE AND n.supprime_le IS NULL
      ORDER BY n.date_evaluation DESC, m.libelle, e.nom, e.prenom`,
    [classeId, etab]
  );
  res.json({ items: rows });
});

module.exports = { listNotes };
