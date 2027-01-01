const pool = require('../config/db');
const { parsePositiveInt, handleDbError } = require('./parentAccess');

const MAX_MOTIF_LENGTH = 1000;

async function getMesEnfants(req, res) {
  try {
    const result = await pool.query(
      `SELECT e.id, e.nom, e.prenom, e.matricule, c.nom AS classe,
              pe.lien_parente, pe.droit_justification,
              pe.droit_signature, pe.droit_messages
       FROM eleve e
       JOIN parent_eleve pe ON e.id = pe.eleve_id
       JOIN parent p ON pe.parent_id = p.id
       LEFT JOIN classe c ON e.classe_id = c.id
       WHERE p.id = $1
         AND p.etablissement_id = $2
         AND e.etablissement_id = $2
         AND pe.droit_acces = TRUE
       ORDER BY e.id ASC`,
      [req.parent.id, req.parent.etablissement_id]
    );
    return res.json(result.rows);
  } catch (err) {
    return handleDbError(err, res, req, 'parent_get_enfants_error', 'Erreur serveur');
  }
}

async function getNotesEnfant(req, res) {
  try {
    const eleveId = req.eleveAccess.eleve_id;
    const result = await pool.query(
      `SELECT n.id, n.intitule, n.valeur, n.bareme, n.coefficient,
              n.date_evaluation, n.type, n.statut,
              m.libelle AS matiere, n.appreciation, n.date_publication
       FROM note n
       JOIN matiere m ON n.matiere_id = m.id
       WHERE n.eleve_id = $1
         AND n.publiee = TRUE
         AND n.supprime_le IS NULL
       ORDER BY n.date_evaluation DESC, n.id DESC`,
      [eleveId]
    );
    return res.json(result.rows);
  } catch (err) {
    return handleDbError(err, res, req, 'parent_get_notes_error', 'Erreur serveur');
  }
}

async function getAbsencesEnfant(req, res) {
  try {
    const eleveId = req.eleveAccess.eleve_id;
    const result = await pool.query(
      `SELECT id, date_absence, creneau, type, duree_minutes,
              statut_justification, motif, piece_jointe,
              parent_justif_id, date_justification, motif_justification
       FROM absence
       WHERE eleve_id = $1
         AND supprime_le IS NULL
       ORDER BY date_absence DESC, id DESC`,
      [eleveId]
    );
    return res.json(result.rows);
  } catch (err) {
    return handleDbError(err, res, req, 'parent_get_absences_error', 'Erreur serveur');
  }
}

async function justifierAbsence(req, res) {
  if (!req.eleveAccess.droit_justification) {
    return res.status(403).json({
      error: "Vous n'avez pas le droit de justifier pour cet élève",
    });
  }

  const absenceId = parsePositiveInt(req.params.absenceId);
  if (absenceId === null) {
    return res.status(400).json({
      error: "Identifiant d'absence invalide",
    });
  }

  const motifRaw = req.body && req.body.motif_justification;
  if (typeof motifRaw !== 'string' || !motifRaw.trim()) {
    return res.status(400).json({
      error: 'Le motif de justification est requis',
    });
  }

  const motif = motifRaw.trim();
  if (motif.length > MAX_MOTIF_LENGTH) {
    return res.status(400).json({
      error: `Le motif ne doit pas dépasser ${MAX_MOTIF_LENGTH} caractères`,
    });
  }

  try {
    const result = await pool.query(
      `UPDATE absence
       SET statut_justification = 'en_attente',
           parent_justif_id = $1,
           date_justification = now(),
           motif_justification = $2
       WHERE id = $3
         AND eleve_id = $4
         AND supprime_le IS NULL
         AND statut_justification IN ('non_justifiee', 'refusee')
       RETURNING id, date_absence, creneau, type, duree_minutes,
                 statut_justification, motif, piece_jointe,
                 parent_justif_id, date_justification, motif_justification`,
      [req.parent.id, motif, absenceId, req.eleveAccess.eleve_id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        error: 'Absence introuvable ou déjà justifiée / en attente',
      });
    }

    return res.json(result.rows[0]);
  } catch (err) {
    return handleDbError(err, res, req, 'parent_justifier_absence_error', 'Erreur serveur');
  }
}

module.exports = {
  getMesEnfants,
  getNotesEnfant,
  getAbsencesEnfant,
  justifierAbsence,
};