const db = require('../config/db');
const logger = require('../config/logger');

// GET /api/me/notes — l'élève lit ses propres notes
async function getMesNotes(req, res, next) {
  try {
    const { rows: eleveRows } = await db.query(
      'SELECT id FROM eleve WHERE utilisateur_id = $1',
      [req.user.id]
    );
    if (eleveRows.length === 0) {
      return res.status(403).json({ error: 'Cette route est réservée aux élèves.' });
    }
    const eleveId = eleveRows[0].id;

    const { rows } = await db.query(
      `SELECT n.id,
              m.libelle      AS matiere,
              p.nom          AS periode,
              n.intitule,
              n.valeur,
              n.bareme,
              n.coefficient,
              n.date_evaluation,
              n.appreciation
       FROM note n
       JOIN matiere m ON m.id = n.matiere_id
       JOIN periode p ON p.id = n.periode_id
       WHERE n.eleve_id = $1
         AND n.publiee = TRUE
         AND n.supprime_le IS NULL
       ORDER BY n.date_evaluation DESC, n.id DESC`,
      [eleveId]
    );

    const notes = rows.map((r) => {
      const valeur = r.valeur === null ? null : Number(r.valeur);
      const bareme = Number(r.bareme);
      return {
        ...r,
        valeur,
        bareme,
        coefficient: Number(r.coefficient),
        note_sur_20: valeur === null ? null : Number(((valeur / bareme) * 20).toFixed(2)),
      };
    });

    const valides = notes.filter((n) => n.note_sur_20 !== null);
    let moyenne = null;
    if (valides.length > 0) {
      const totalCoef = valides.reduce((s, n) => s + (n.coefficient || 1), 0);
      const total = valides.reduce((s, n) => s + n.note_sur_20 * (n.coefficient || 1), 0);
      moyenne = Number((total / totalCoef).toFixed(2));
    }

    return res.status(200).json({ eleveId, moyenne, notes });
  } catch (err) {
    logger.error('Erreur lecture notes (me)', { error: err.message });
    return next(err);
  }
}

module.exports = { getMesNotes };