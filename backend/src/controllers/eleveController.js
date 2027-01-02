const pool = require('../config/db');
const { calculerMoyennes, moyenneAnnuelle } = require('../services/moyennes');
const logger = require('../config/logger');
const { persistAudit } = require('../middleware/audit');
const { ecrireBulletin, completerBulletin, lireMatieres } = require('../services/bulletin');

const JOURS = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];

async function profil(req, res, next) {
  try {
    const e = req.eleve;

    const etablissement = (
      await pool.query('SELECT nom, adresse FROM etablissement WHERE id = $1', [e.etablissement_id])
    ).rows[0];

    const responsables = (
      await pool.query(
        `SELECT p.nom, p.prenom, pe.lien_parente
         FROM parent_eleve pe
         JOIN parent p ON p.id = pe.parent_id
         WHERE pe.eleve_id = $1
         ORDER BY p.nom, p.prenom`,
        [e.id]
      )
    ).rows;

    let principal = null;
    if (e.classe_id) {
      principal =
        (
          await pool.query(
            `SELECT ens.nom, ens.prenom
             FROM classe c JOIN enseignant ens ON ens.id = c.enseignant_principal_id
             WHERE c.id = $1`,
            [e.classe_id]
          )
        ).rows[0] || null;
    }

    res.json({
      id: e.id,
      nom: e.nom,
      prenom: e.prenom,
      matricule: e.matricule,
      email: e.email,
      date_naissance: e.date_naissance,
      etablissement: etablissement || null,
      classe: e.classe_id
        ? {
            id: e.classe_id,
            nom: e.classe_nom,
            niveau: e.classe_niveau,
            annee_scolaire: e.annee_scolaire,
            professeur_principal: principal,
          }
        : null,
      responsables,
    });
  } catch (err) {
    logger.error('espace_eleve_failed', { path: req.originalUrl, error: err.message });
    return next(err);
  }
}

async function lirePeriodes(etablissementId) {
  const result = await pool.query(
    `SELECT id, nom, debut::text AS debut, fin::text AS fin,
            (CURRENT_DATE BETWEEN debut AND fin) AS en_cours,
            (debut <= CURRENT_DATE) AS commencee
     FROM periode WHERE etablissement_id = $1 ORDER BY debut`,
    [etablissementId]
  );
  return result.rows;
}

// Période demandée (?periode_id=) : doit appartenir à l'établissement, sinon `invalide`.
// Sans demande : période en cours, sinon la dernière commencée, sinon la première.
function choisirPeriode(periodes, demandee) {
  if (periodes.length === 0) return { periode: null };
  if (demandee !== undefined) {
    const id = Number(demandee);
    const periode = periodes.find((p) => p.id === id);
    return periode ? { periode } : { invalide: true };
  }
  const periode =
    periodes.find((p) => p.en_cours) || [...periodes].reverse().find((p) => p.commencee) || periodes[0];
  return { periode };
}

// Le bulletin n'est visible qu'après publication par l'administration (par classe et par période).
async function bulletinPublie(classeId, periodeId) {
  if (!classeId) return false;
  const result = await pool.query(
    'SELECT 1 FROM bulletin_publication WHERE classe_id = $1 AND periode_id = $2',
    [classeId, periodeId]
  );
  return result.rows.length > 0;
}

// Une note n'est visible que si elle est publiée et non supprimée.
async function lireNotesPubliees(eleveId, periodeId) {
  const result = await pool.query(
    `SELECT n.id, n.intitule, n.valeur, n.bareme, n.coefficient, n.type, n.statut, n.appreciation,
            n.date_evaluation::text AS date_evaluation,
            m.id AS matiere_id, m.libelle AS matiere_libelle, m.coefficient AS matiere_coefficient
     FROM note n
     JOIN matiere m ON m.id = n.matiere_id
     WHERE n.eleve_id = $1 AND n.periode_id = $2
       AND n.publiee = TRUE
       AND (n.date_publication IS NULL OR n.date_publication <= CURRENT_DATE)
       AND n.supprime_le IS NULL
     ORDER BY n.date_evaluation DESC, n.id DESC`,
    [eleveId, periodeId]
  );
  return result.rows;
}

// Les notes d'évaluation comptent dans les moyennes mais ne sont pas montrées à l'élève.
const visibleEleve = (n) => n.type !== 'evaluation';

// Contenu du bulletin. La moyenne annuelle n'apparaît qu'au 3e trimestre,
// une fois les trois bulletins publiés.
async function donneesBulletin(eleve, periodes, periode) {
  const lignes = await lireNotesPubliees(eleve.id, periode.id);
  const matieres = await lireMatieres(pool, eleve.classe_id);
  let annuelle = null;
  if (periodes[2]?.id === periode.id) {
    const generales = [];
    for (const p of periodes.slice(0, 3)) {
      if (!(await bulletinPublie(eleve.classe_id, p.id))) break;
      const notes = await lireNotesPubliees(eleve.id, p.id);
      generales.push(notes.length ? calculerMoyennes(notes, matieres).generale : null);
    }
    annuelle = moyenneAnnuelle(generales);
  }
  const details = await completerBulletin(pool, {
    eleveId: eleve.id,
    classeId: eleve.classe_id,
    periodeId: periode.id,
    notes: lignes,
    moyennes: calculerMoyennes(lignes, matieres),
  });
  return { details, annuelle };
}

const formaterNote = (n) => ({
  id: n.id,
  intitule: n.intitule,
  matiere: n.matiere_libelle,
  valeur: n.valeur === null ? null : Number(n.valeur),
  bareme: Number(n.bareme),
  coefficient: Number(n.coefficient),
  type: n.type,
  statut: n.statut,
  appreciation: n.appreciation,
  date_evaluation: n.date_evaluation,
});

async function notes(req, res, next) {
  try {
    const periodes = await lirePeriodes(req.eleve.etablissement_id);
    if (periodes.length === 0) {
      return res.json({ periodes: [], periode: null, notes: [], bulletinDisponible: false });
    }

    const choix = choisirPeriode(periodes, req.query.periode_id);
    if (choix.invalide) return res.status(400).json({ error: 'Période invalide' });
    const { periode } = choix;

    const lignes = await lireNotesPubliees(req.eleve.id, periode.id);

    res.json({
      periodes: periodes.map(({ id, nom, debut, fin }) => ({ id, nom, debut, fin })),
      periode: { id: periode.id, nom: periode.nom },
      notes: lignes.filter(visibleEleve).map(formaterNote),
      bulletinDisponible: await bulletinPublie(req.eleve.classe_id, periode.id),
    });
  } catch (err) {
    logger.error('espace_eleve_failed', { path: req.originalUrl, error: err.message });
    return next(err);
  }
}

// GET /api/me/bulletin.pdf?periode_id= : bulletin de la période
async function bulletin(req, res, next) {
  try {
    const periodes = await lirePeriodes(req.eleve.etablissement_id);
    const choix = choisirPeriode(periodes, req.query.periode_id);
    if (choix.invalide || !choix.periode) return res.status(400).json({ error: 'Période invalide' });
    const { periode } = choix;

    if (!(await bulletinPublie(req.eleve.classe_id, periode.id))) {
      return res.status(403).json({ error: "Le bulletin n'est pas encore publié par l'administration." });
    }

    const { details, annuelle } = await donneesBulletin(req.eleve, periodes, periode);
    const etablissement = (
      await pool.query('SELECT nom, adresse FROM etablissement WHERE id = $1', [req.eleve.etablissement_id])
    ).rows[0];

    // Pas de res.json en cas de succès (flux PDF) : l'audit est écrit explicitement.
    await persistAudit(req, 200, 'TELECHARGEMENT_BULLETIN', 'bulletin', req.eleve.id, { periode_id: periode.id });

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="bulletin-${periode.id}.pdf"`);
    ecrireBulletin(res, {
      etablissement,
      eleve: req.eleve,
      classe: req.eleve.classe_id ? { nom: req.eleve.classe_nom, annee_scolaire: req.eleve.annee_scolaire } : null,
      periode,
      details,
      annuelle,
    });
  } catch (err) {
    logger.error('bulletin_failed', { error: err.message });
    if (res.headersSent) return res.end();
    return next(err);
  }
}

// GET /api/me/bulletin?periode_id= : bulletin affiché à l'écran
async function bulletinEcran(req, res, next) {
  try {
    const periodes = await lirePeriodes(req.eleve.etablissement_id);
    const choix = choisirPeriode(periodes, req.query.periode_id);
    if (choix.invalide || !choix.periode) return res.status(400).json({ error: 'Période invalide' });
    const { periode } = choix;
    if (!(await bulletinPublie(req.eleve.classe_id, periode.id))) {
      return res.status(403).json({ error: "Le bulletin n'est pas encore publié par l'administration." });
    }
    const { details, annuelle } = await donneesBulletin(req.eleve, periodes, periode);
    return res.json({ periode: { id: periode.id, nom: periode.nom },
      ...details,
      annuelle,
      etablissement: (
        await pool.query('SELECT nom FROM etablissement WHERE id = $1', [req.eleve.etablissement_id])
      ).rows[0]?.nom,
      eleve: { nom: req.eleve.nom, prenom: req.eleve.prenom, matricule: req.eleve.matricule },
      classe: { nom: req.eleve.classe_nom, annee_scolaire: req.eleve.annee_scolaire },
    });
  } catch (err) {
    logger.error('bulletin_failed', { error: err.message });
    return next(err);
  }
}

// GET /api/eleves/:id/notes : l'identifiant de l'URL ne sert qu'à être comparé à celui du JWT (anti-IDOR).
async function notesParId(req, res, next) {
  const demande = Number(req.params.id);
  if (!Number.isInteger(demande) || demande !== req.eleve.id) {
    return res.status(403).json({ error: 'Accès refusé' });
  }
  return notes(req, res, next);
}

async function emploiDuTemps(req, res, next) {
  try {
    if (!req.eleve.classe_id) return res.json([]);
    const result = await pool.query(
      `SELECT t.id, t.jour,
              to_char(t.heure_debut, 'HH24:MI') AS heure_debut,
              to_char(t.heure_fin, 'HH24:MI') AS heure_fin,
              t.salle, m.libelle AS matiere,
              ens.nom AS enseignant_nom, ens.prenom AS enseignant_prenom
       FROM emploi_du_temps t
       JOIN matiere m ON m.id = t.matiere_id
       JOIN enseignant ens ON ens.id = t.enseignant_id
       WHERE t.classe_id = $1
       ORDER BY array_position($2::text[], t.jour), t.heure_debut`,
      [req.eleve.classe_id, JOURS]
    );
    res.json(result.rows);
  } catch (err) {
    logger.error('espace_eleve_failed', { path: req.originalUrl, error: err.message });
    return next(err);
  }
}

async function devoirs(req, res, next) {
  try {
    if (!req.eleve.classe_id) return res.json([]);
    // Devoirs à venir et ceux des 30 derniers jours.
    const result = await pool.query(
      `SELECT d.id, d.intitule, d.contenu, d.echeance::text AS echeance,
              m.libelle AS matiere,
              ens.nom AS enseignant_nom, ens.prenom AS enseignant_prenom
       FROM devoir d
       JOIN matiere m ON m.id = d.matiere_id
       JOIN enseignant ens ON ens.id = d.enseignant_id
       WHERE d.classe_id = $1 AND d.supprime_le IS NULL
         AND (d.echeance IS NULL OR d.echeance >= CURRENT_DATE - 30)
       ORDER BY d.echeance NULLS LAST, d.id`,
      [req.eleve.classe_id]
    );
    res.json(result.rows);
  } catch (err) {
    logger.error('espace_eleve_failed', { path: req.originalUrl, error: err.message });
    return next(err);
  }
}

async function absences(req, res, next) {
  try {
    const result = await pool.query(
      `SELECT id, date_absence::text AS date_absence, creneau, type, duree_minutes,
              statut_justification, motif_justification
       FROM absence
       WHERE eleve_id = $1 AND supprime_le IS NULL
       ORDER BY date_absence DESC, id DESC`,
      [req.eleve.id]
    );
    res.json(result.rows);
  } catch (err) {
    logger.error('espace_eleve_failed', { path: req.originalUrl, error: err.message });
    return next(err);
  }
}

// Vie scolaire : l'élève ne voit que ce qui est marqué 
// Le déclarant et la gravité restent internes à l'équipe
async function vieScolaire(req, res, next) {
  try {
    const result = await pool.query(
      `SELECT i.id, i.type, i.date_incident::text AS date_incident, i.description
       FROM incident i
       JOIN incident_eleve ie ON ie.incident_id = i.id
       WHERE ie.eleve_id = $1 AND i.visible_familles = TRUE AND i.supprime_le IS NULL
       ORDER BY i.date_incident DESC, i.id DESC`,
      [req.eleve.id]
    );
    res.json(result.rows);
  } catch (err) {
    logger.error('espace_eleve_failed', { path: req.originalUrl, error: err.message });
    return next(err);
  }
}

// Autorisations et sorties de l'élève (lecture seule : la signature est faite par le parent).
async function autorisations(req, res, next) {
  try {
    const result = await pool.query(
      `SELECT a.id, a.titre, a.description, a.date_limite::text AS date_limite,
              ar.reponse, ar.date_signature
       FROM autorisation_reponse ar
       JOIN autorisation a ON a.id = ar.autorisation_id
       WHERE ar.eleve_id = $1
       ORDER BY a.date_limite NULLS LAST, a.id`,
      [req.eleve.id]
    );
    res.json(result.rows);
  } catch (err) {
    logger.error('espace_eleve_failed', { path: req.originalUrl, error: err.message });
    return next(err);
  }
}

module.exports = { profil, notes, notesParId, bulletin, bulletinEcran, emploiDuTemps, devoirs, absences, vieScolaire, autorisations };
