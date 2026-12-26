const db = require('../config/db');
const logger = require('../config/logger');

async function chargerNotesEleve(eleveId) {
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

  return { eleveId, moyenne, notes };
}

// GET /api/parent/eleves/:eleveId/notes
async function getNotesEleve(req, res, next) {
  try {
    const eleveId = Number(req.params.eleveId);
    const resultat = await chargerNotesEleve(eleveId);
    return res.status(200).json(resultat);
  } catch (err) {
    logger.error('Erreur lecture notes (parent)', { error: err.message });
    return next(err);
  }
}

// GET /api/me/notes  (élève connecté)
async function getMesNotes(req, res, next) {
  try {
    const { rows } = await db.query(
      'SELECT id FROM eleve WHERE utilisateur_id = $1',
      [req.user.id]
    );
    if (rows.length === 0) {
      // Un parent, enseignant ou admin qui appelle /me/notes n'est pas un élève.
      return res.status(403).json({
        error: 'Cette route est réservée aux élèves.',
      });
    }
    const resultat = await chargerNotesEleve(rows[0].id);
    return res.status(200).json(resultat);
  } catch (err) {
    logger.error('Erreur lecture notes (me)', { error: err.message });
    return next(err);
  }
}

module.exports = { getNotesEleve, getMesNotes };