const fs = require('fs');
const path = require('path');
const pool = require('../config/db');
const { persistAudit } = require('../middleware/audit');
const { parsePositiveInt, handleDbError } = require('./parentAccess');
const {
  getJustificatifsDir,
  MIME_BY_EXT,
  cleanupUploadedFile,
  cleanupStoredJustificatif,
} = require('./justificatifUpload');

const MAX_MOTIF_LENGTH = 1000;
const REPONSES_AUTORISATION_VALIDES = ['accord', 'refus'];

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
    await cleanupUploadedFile(req.file);
    return res.status(403).json({
      error: "Vous n'avez pas le droit de justifier pour cet élève",
    });
  }

  const absenceId = parsePositiveInt(req.params.absenceId);
  if (absenceId === null) {
    await cleanupUploadedFile(req.file);
    return res.status(400).json({
      error: "Identifiant d'absence invalide",
    });
  }

  const motifRaw = req.body && req.body.motif_justification;
  if (typeof motifRaw !== 'string' || !motifRaw.trim()) {
    await cleanupUploadedFile(req.file);
    return res.status(400).json({
      error: 'Le motif de justification est requis',
    });
  }

  const motif = motifRaw.trim();
  if (motif.length > MAX_MOTIF_LENGTH) {
    await cleanupUploadedFile(req.file);
    return res.status(400).json({
      error: `Le motif ne doit pas dépasser ${MAX_MOTIF_LENGTH} caractères`,
    });
  }

  const pieceJointe = req.file
    ? path.posix.join('justificatifs', req.file.filename)
    : null;

  try {
    const result = pieceJointe
      ? await pool.query(
          `UPDATE absence a
           SET statut_justification = 'en_attente',
               parent_justif_id = $1,
               date_justification = now(),
               motif_justification = $2,
               piece_jointe = $3
           FROM absence ancien
           WHERE a.id = ancien.id
             AND a.id = $4
             AND a.eleve_id = $5
             AND a.supprime_le IS NULL
             AND a.statut_justification IN ('non_justifiee', 'refusee')
           RETURNING a.id, a.date_absence, a.creneau, a.type, a.duree_minutes,
                     a.statut_justification, a.motif, a.piece_jointe,
                     a.parent_justif_id, a.date_justification, a.motif_justification,
                     ancien.piece_jointe AS old_piece_jointe`,
          [req.parent.id, motif, pieceJointe, absenceId, req.eleveAccess.eleve_id]
        )
      : await pool.query(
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
      await cleanupUploadedFile(req.file);
      return res.status(404).json({
        error: 'Absence introuvable ou déjà justifiée / en attente',
      });
    }

    const { old_piece_jointe: oldPieceJointe, ...absence } = result.rows[0];
    if (pieceJointe && oldPieceJointe && oldPieceJointe !== pieceJointe) {
      await cleanupStoredJustificatif(oldPieceJointe);
    }

    return res.json(absence);
  } catch (err) {
    await cleanupUploadedFile(req.file);
    return handleDbError(err, res, req, 'parent_justifier_absence_error', 'Erreur serveur');
  }
}

async function getJustificatifAbsence(req, res) {
  const absenceId = parsePositiveInt(req.params.absenceId);
  if (absenceId === null) {
    return res.status(400).json({
      error: "Identifiant d'absence invalide",
    });
  }

  try {
    const result = await pool.query(
      `SELECT piece_jointe
       FROM absence
       WHERE id = $1
         AND eleve_id = $2
         AND supprime_le IS NULL`,
      [absenceId, req.eleveAccess.eleve_id]
    );

    if (result.rows.length === 0 || !result.rows[0].piece_jointe) {
      return res.status(404).json({
        error: 'Pièce justificative introuvable',
      });
    }

    const justificatifsDir = getJustificatifsDir();
    const safeName = path.basename(result.rows[0].piece_jointe);
    const fullPath = path.resolve(justificatifsDir, safeName);
    if (
      !safeName ||
      safeName === '.' ||
      safeName === '..' ||
      !fullPath.startsWith(justificatifsDir + path.sep)
    ) {
      return res.status(404).json({
        error: 'Fichier justificatif introuvable sur le serveur',
      });
    }

    try {
      await fs.promises.access(fullPath, fs.constants.R_OK);
    } catch {
      return res.status(404).json({
        error: 'Fichier justificatif introuvable sur le serveur',
      });
    }

    const ext = path.extname(safeName).toLowerCase();
    const contentType = MIME_BY_EXT[ext] || 'application/octet-stream';
    const asciiSafeName = safeName.replace(/[^a-zA-Z0-9._-]/g, '_') || 'justificatif';

    // Pas de res.json en cas de succès (envoi de fichier) : l'audit est écrit explicitement.
    await persistAudit(req, 200, 'READ_JUSTIFICATIF_ABSENCE', 'absence', absenceId, {
      piece_jointe: safeName,
    });

    res.setHeader('Cache-Control', 'private, no-store, no-cache, must-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Disposition', `attachment; filename="${asciiSafeName}"`);
    res.setHeader('Content-Type', contentType);

    return res.sendFile(
      fullPath,
      { dotfiles: 'deny', cacheControl: false, etag: false, lastModified: false },
      (err) => {
        if (!err || res.headersSent) return;
        res.removeHeader('Content-Disposition');
        res.removeHeader('Content-Type');
        if (err.code === 'ENOENT' || err.status === 404) {
          res.status(404).json({
            error: 'Fichier justificatif introuvable sur le serveur',
          });
          return;
        }
        handleDbError(err, res, req, 'parent_get_justificatif_send_error', 'Erreur serveur');
      }
    );
  } catch (err) {
    return handleDbError(err, res, req, 'parent_get_justificatif_error', 'Erreur serveur');
  }
}

async function getDevoirsEnfant(req, res) {
  try {
    const eleveId = req.eleveAccess.eleve_id;
    const result = await pool.query(
      `SELECT d.id, d.intitule, d.contenu, d.echeance, d.cree_le,
              m.libelle AS matiere,
              ens.nom AS enseignant_nom, ens.prenom AS enseignant_prenom
       FROM devoir d
       JOIN eleve e ON e.classe_id = d.classe_id
       JOIN classe c ON c.id = d.classe_id
       JOIN matiere m ON m.id = d.matiere_id
       JOIN enseignant ens ON ens.id = d.enseignant_id
       WHERE e.id = $1
         AND e.etablissement_id = $2
         AND c.etablissement_id = $2
         AND d.supprime_le IS NULL
       ORDER BY d.echeance ASC NULLS LAST, d.cree_le DESC, d.id DESC`,
      [eleveId, req.parent.etablissement_id]
    );
    return res.json(result.rows);
  } catch (err) {
    return handleDbError(err, res, req, 'parent_get_devoirs_error', 'Erreur serveur');
  }
}

async function getEmploiDuTempsEnfant(req, res) {
  try {
    const eleveId = req.eleveAccess.eleve_id;
    const result = await pool.query(
      `SELECT edt.id, edt.jour, edt.heure_debut, edt.heure_fin,
              edt.salle, edt.recurrence,
              m.libelle AS matiere,
              ens.nom AS enseignant_nom, ens.prenom AS enseignant_prenom
       FROM emploi_du_temps edt
       JOIN eleve e ON e.classe_id = edt.classe_id
       JOIN classe c ON c.id = edt.classe_id
       JOIN matiere m ON m.id = edt.matiere_id
       JOIN enseignant ens ON ens.id = edt.enseignant_id
       WHERE e.id = $1
         AND e.etablissement_id = $2
         AND c.etablissement_id = $2
       ORDER BY CASE edt.jour
                  WHEN 'dimanche' THEN 1
                  WHEN 'lundi' THEN 2
                  WHEN 'mardi' THEN 3
                  WHEN 'mercredi' THEN 4
                  WHEN 'jeudi' THEN 5
                  WHEN 'vendredi' THEN 6
                  WHEN 'samedi' THEN 7
                  ELSE 8
                END,
                edt.heure_debut ASC,
                edt.id ASC`,
      [eleveId, req.parent.etablissement_id]
    );
    return res.json(result.rows);
  } catch (err) {
    return handleDbError(err, res, req, 'parent_get_edt_error', 'Erreur serveur');
  }
}

async function getAutorisationsEnfant(req, res) {
  try {
    const eleveId = req.eleveAccess.eleve_id;
    const result = await pool.query(
      `SELECT a.id, a.titre, a.description, a.date_limite,
              ar.eleve_id, ar.parent_id, ar.reponse, ar.date_signature,
              COALESCE(ens.prenom || ' ' || ens.nom, u.email) AS createur
       FROM autorisation_reponse ar
       JOIN autorisation a ON a.id = ar.autorisation_id
       JOIN utilisateur u ON u.id = a.createur_id
       LEFT JOIN enseignant ens ON ens.utilisateur_id = u.id
       WHERE ar.eleve_id = $1
         AND u.etablissement_id = $2
       ORDER BY a.date_limite ASC NULLS LAST, a.id DESC`,
      [eleveId, req.parent.etablissement_id]
    );
    return res.json(result.rows);
  } catch (err) {
    return handleDbError(err, res, req, 'parent_get_autorisations_error', 'Erreur serveur');
  }
}

async function repondreAutorisation(req, res) {
  if (!req.eleveAccess.droit_signature) {
    return res.status(403).json({
      error: "Vous n'avez pas le droit de signer les autorisations pour cet élève",
    });
  }

  const autorisationId = parsePositiveInt(req.params.autorisationId);
  if (autorisationId === null) {
    return res.status(400).json({
      error: "Identifiant d'autorisation invalide",
    });
  }

  const reponse = req.body && req.body.reponse;
  if (typeof reponse !== 'string' || !REPONSES_AUTORISATION_VALIDES.includes(reponse)) {
    return res.status(400).json({
      error: "Réponse invalide ('accord' ou 'refus' attendu)",
    });
  }

  try {
    const result = await pool.query(
      `UPDATE autorisation_reponse ar
       SET reponse = $1,
           parent_id = $2,
           date_signature = now()
       FROM autorisation a
       JOIN utilisateur u ON u.id = a.createur_id
       WHERE ar.autorisation_id = a.id
         AND ar.autorisation_id = $3
         AND ar.eleve_id = $4
         AND u.etablissement_id = $5
         AND ar.reponse = 'en_attente'
         AND (a.date_limite IS NULL OR a.date_limite >= CURRENT_DATE)
       RETURNING ar.autorisation_id, ar.eleve_id, ar.parent_id,
                 ar.reponse, ar.date_signature`,
      [
        reponse,
        req.parent.id,
        autorisationId,
        req.eleveAccess.eleve_id,
        req.parent.etablissement_id,
      ]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        error: 'Autorisation introuvable, expirée ou déjà signée',
      });
    }

    return res.json(result.rows[0]);
  } catch (err) {
    return handleDbError(err, res, req, 'parent_repondre_autorisation_error', 'Erreur serveur');
  }
}

async function getIncidentsEnfant(req, res) {
  try {
    const eleveId = req.eleveAccess.eleve_id;
    const result = await pool.query(
      `SELECT i.id, i.type, i.date_incident, i.description, i.gravite,
              COALESCE(ens.prenom || ' ' || ens.nom, u.email) AS declarant
       FROM incident i
       JOIN incident_eleve ie ON ie.incident_id = i.id
       JOIN utilisateur u ON u.id = i.declarant_id
       LEFT JOIN enseignant ens ON ens.utilisateur_id = u.id
       WHERE ie.eleve_id = $1
         AND u.etablissement_id = $2
         AND i.visible_familles = TRUE
         AND i.supprime_le IS NULL
       ORDER BY i.date_incident DESC, i.id DESC`,
      [eleveId, req.parent.etablissement_id]
    );
    return res.json(result.rows);
  } catch (err) {
    return handleDbError(err, res, req, 'parent_get_incidents_error', 'Erreur serveur');
  }
}

module.exports = {
  getMesEnfants,
  getNotesEnfant,
  getAbsencesEnfant,
  justifierAbsence,
  getJustificatifAbsence,
  getDevoirsEnfant,
  getEmploiDuTempsEnfant,
  getAutorisationsEnfant,
  repondreAutorisation,
  getIncidentsEnfant,
};
