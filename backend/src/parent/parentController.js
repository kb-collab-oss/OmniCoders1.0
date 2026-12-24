const pool = require('../config/db');

async function getMesEnfants(req, res) {
  try {
    const utilisateurId = req.user.id;
    const query = `
      SELECT e.id, e.nom, e.prenom, e.matricule, c.nom AS classe
      FROM eleve e
      JOIN parent_eleve pe ON e.id = pe.eleve_id
      JOIN parent p ON pe.parent_id = p.id
      LEFT JOIN classe c ON e.classe_id = c.id
      WHERE p.utilisateur_id = $1
    `;
    const result = await pool.query(query, [utilisateurId]);
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
}

async function getNotesEnfant(req, res) {
  try {
    const eleveId = req.params.eleveId;
    const query = `
      SELECT n.valeur, n.bareme, n.date_evaluation, m.libelle AS matiere, n.appreciation
      FROM note n
      JOIN matiere m ON n.matiere_id = m.id
      WHERE n.eleve_id = $1 AND n.publiee = TRUE
      ORDER BY n.date_evaluation DESC
    `;
    const result = await pool.query(query, [eleveId]);
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
}

module.exports = { getMesEnfants, getNotesEnfant };