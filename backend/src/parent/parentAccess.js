const pool = require('../config/db'); // ../ pour sortir du dossier parent

async function verifierAccesEleve(req, res, next) {
  const utilisateurId = req.user.id; 
  const eleveId = req.params.eleveId; 

  try {
    const query = `
      SELECT 1 
      FROM parent_eleve pe
      JOIN parent p ON p.id = pe.parent_id
      WHERE p.utilisateur_id = $1 AND pe.eleve_id = $2
    `;
    const result = await pool.query(query, [utilisateurId, eleveId]);

    if (result.rows.length === 0) {
      return res.status(403).json({ error: "Accès interdit. Cet élève ne fait pas partie de vos enfants." });
    }
    next();
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur lors de la vérification des droits' });
  }
}

module.exports = { verifierAccesEleve };