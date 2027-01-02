
const express = require('express');
const { authenticate } = require('../middleware/auth');
const { requireEnseignant } = require('../middleware/enseignant');
const pool = require('../config/db');
const logger = require('../config/logger');
const { auditAccess } = require('../middleware/audit');


// Types d'évaluation autorisés pour les notes.
const TYPES_AUTORISES = [
  'evaluation',
  'composition',
  'devoir',
  'controle',
  'examen',
  'devoir_maison',
  'oral',
  'projet'
];

// Vérifie strictement une date au format YYYY-MM-DD, y compris les jours réels du mois.
function isValidDateOnly(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) &&
    date.toISOString().slice(0, 10) === value;
}

// Répond avec 503 lorsque la base de données est indisponible.
const CODES_DB_INDISPO = new Set([
  'ECONNREFUSED',
  'ETIMEDOUT',
  '57P01',
  '57P02',
  '57P03',
  '08000',
  '08003',
  '08006',
  '08001'
]);

function repondreErreurServeur(res, err, message) {
  if (CODES_DB_INDISPO.has(err?.code)) {
    return res.status(503).json({
      error: 'Base de données indisponible. Merci de réessayer plus tard.'
    });
  }

  return res.status(500).json({ error: message });
}

const router = express.Router();

// Toutes les routes enseignant nécessitent une authentification
// et un profil enseignant actif.
const protection = [authenticate, requireEnseignant];

// GET /api/enseignant/profil
router.get('/profil', ...protection, (req, res) => {
  
  res.status(200).json({
    message: 'Profil enseignant récupéré avec succès',
    enseignant: req.enseignant
  });
});

// GET /api/enseignant/classes
router.get('/classes', ...protection, async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT
         c.id AS classe_id,
         c.nom AS classe,
         c.niveau,
         c.annee_scolaire,
         m.id AS matiere_id,
         m.libelle AS matiere,
         m.coefficient
       FROM affectation a
       JOIN classe c ON c.id = a.classe_id
       JOIN matiere m ON m.id = a.matiere_id
       WHERE a.enseignant_id = $1
         AND c.etablissement_id = $2
         AND m.etablissement_id = $2
         AND c.annee_scolaire = a.annee_scolaire
       ORDER BY c.nom, m.libelle`,
      [req.enseignant.id, req.enseignant.etablissement_id]
    );

    res.status(200).json({
      message: 'Classes récupérées avec succès',
      classes: result.rows
    });
  } catch (err) {
    logger.error('Erreur récupération classes enseignant', {
      error: err.message,
      code: err.code
    });
    return repondreErreurServeur(res, err, 'Erreur lors de la récupération des classes');
  }
});
// GET /api/enseignant/classes/:classeId/eleves
router.get('/classes/:classeId/eleves', ...protection, async (req, res) => {
  const { classeId } = req.params;

  if (!/^\d+$/.test(classeId)) {
    return res.status(400).json({
      error: 'Identifiant de classe invalide'
    });
  }

  try {
    const autorisation = await pool.query(
      `SELECT c.id
       FROM classe c
       JOIN affectation a
         ON a.classe_id = c.id
        AND a.annee_scolaire = c.annee_scolaire
       WHERE a.enseignant_id = $1
         AND c.id = $2
         AND c.etablissement_id = $3
       LIMIT 1`,
      [req.enseignant.id, Number(classeId), req.enseignant.etablissement_id]
    );

    if (autorisation.rows.length === 0) {
      return res.status(403).json({
        error: 'Accès non autorisé à cette classe'
      });
    }

    const result = await pool.query(
      `SELECT
         e.id AS eleve_id,
         e.nom,
         e.prenom,
         e.matricule,
         e.date_naissance,
         e.statut
       FROM eleve e
       JOIN classe c ON c.id = e.classe_id
       JOIN affectation a ON a.classe_id = c.id
       WHERE a.enseignant_id = $1
         AND a.classe_id = $2
         AND a.annee_scolaire = c.annee_scolaire
         AND c.etablissement_id = $3
         AND e.etablissement_id = $3
         AND e.statut = 'actif'
       ORDER BY e.nom, e.prenom`,
      [
        req.enseignant.id,
        Number(classeId),
        req.enseignant.etablissement_id
      ]
    );

    res.status(200).json({
      message: 'Élèves récupérés avec succès',
      eleves: result.rows
    });
  } catch (err) {
    logger.error('Erreur récupération élèves enseignant', {
      error: err.message,
      code: err.code
    });
    return repondreErreurServeur(res, err, 'Erreur lors de la récupération des élèves');
  }
});
// GET /api/enseignant/classes/:classeId/notes?periodeId=4
router.get('/classes/:classeId/notes', ...protection, async (req, res) => {
  const { classeId } = req.params;
  const { periodeId } = req.query;

  if (!/^\d+$/.test(classeId) || !/^\d+$/.test(periodeId || '')) {
    return res.status(400).json({
      error: 'Identifiant de classe ou de période invalide'
    });
  }

  try {
    const result = await pool.query(
      `SELECT
         n.id AS note_id,
          n.matiere_id,
         e.id AS eleve_id,
         e.nom AS nom_eleve,
         e.prenom AS prenom_eleve,
         e.matricule,
         m.libelle AS matiere,
         p.nom AS periode,
         n.intitule,
         n.valeur,
         n.bareme,
         n.coefficient,
         n.date_evaluation,
         n.type,
         n.statut,
         n.appreciation,
         n.publiee
       FROM note n
       JOIN eleve e ON e.id = n.eleve_id
       JOIN classe c ON c.id = e.classe_id
       JOIN matiere m ON m.id = n.matiere_id
       JOIN periode p ON p.id = n.periode_id
       JOIN affectation a
         ON a.enseignant_id = n.enseignant_id
        AND a.classe_id = c.id
        AND a.matiere_id = n.matiere_id
        AND a.annee_scolaire = c.annee_scolaire
       WHERE n.enseignant_id = $1
         AND c.id = $2
         AND p.id = $3
         AND c.etablissement_id = $4
         AND e.etablissement_id = $4
         AND m.etablissement_id = $4
         AND p.etablissement_id = $4
         AND n.supprime_le IS NULL
       ORDER BY e.nom, e.prenom, n.date_evaluation`,
      [
        req.enseignant.id,
        Number(classeId),
        Number(periodeId),
        req.enseignant.etablissement_id
      ]
    );

    res.status(200).json({
      message: 'Notes récupérées avec succès',
      notes: result.rows
    });
  } catch (err) {
    logger.error('Erreur récupération notes enseignant', {
      error: err.message,
      code: err.code
    });
    return repondreErreurServeur(res, err, 'Erreur lors de la récupération des notes');
  }
});

// POST /api/enseignant/classes/:classeId/notes
// Ajouter une note pour un élève de la classe.
router.post(   '/classes/:classeId/notes',   auditAccess({     action: 'CREATE_NOTE',     ressource: 'note'   }),   ...protection, async (req, res) => {
  const { classeId } = req.params;

  const {
    eleveId,
    matiereId,
    periodeId,
    intitule,
    valeur,
    bareme = 20,
    coefficient = 1,
    dateEvaluation,
    type,
    statut = 'normale',
    appreciation
  } = req.body || {};

  // 1. Vérification des identifiants
  if (
    !/^\d+$/.test(classeId) ||
    !/^\d+$/.test(String(eleveId || '')) ||
    !/^\d+$/.test(String(matiereId || '')) ||
    !/^\d+$/.test(String(periodeId || ''))
  ) {
    return res.status(400).json({
      error: 'Identifiant de classe, élève, matière ou période invalide'
    });
  }

  // 2. Vérification des champs obligatoires
  if (
    typeof intitule !== 'string' ||
    !intitule.trim() ||
    typeof dateEvaluation !== 'string'
  ) {
    return res.status(400).json({
      error: 'L’intitulé et la date d’évaluation sont obligatoires'
    });
  }

  // Vérification du type d'évaluation (facultatif, mais contrôlé s'il est fourni).
  if (
    type !== undefined &&
    type !== null &&
    !TYPES_AUTORISES.includes(type)
  ) {
    return res.status(400).json({
      error: "Type d'évaluation invalide"
    });
  }

  // 3. Vérification du statut
  const statutsAutorises = ['normale', 'absent', 'dispense'];

  if (!statutsAutorises.includes(statut)) {
    return res.status(400).json({
      error: 'Statut de note invalide'
    });
  }

  // 4. Vérification des valeurs numériques
  const noteValeur =
    valeur === undefined || valeur === null || valeur === ''
      ? null
      : Number(valeur);

  const noteBareme = Number(bareme);
  const noteCoefficient = Number(coefficient);

  if (
    !Number.isFinite(noteBareme) ||
    !Number.isFinite(noteCoefficient) ||
    noteBareme <= 0 ||
    noteCoefficient <= 0 ||
    (statut === 'normale' && (
      noteValeur === null ||
      !Number.isFinite(noteValeur) ||
      noteValeur < 0 ||
      noteValeur > noteBareme
    )) ||
    (statut !== 'normale' && noteValeur !== null)
  ) {
    return res.status(400).json({
      error: 'Valeur, barème ou coefficient invalide pour ce statut'
    });
  }

  // 5. Vérification de la date au format YYYY-MM-DD
  if (
    !isValidDateOnly(dateEvaluation)
  ) {
    return res.status(400).json({
      error: 'Date d’évaluation invalide (format attendu : YYYY-MM-DD)'
    });
  }

  // 6. Vérification de l'appréciation
  if (
    appreciation !== undefined &&
    appreciation !== null &&
    typeof appreciation !== 'string'
  ) {
    return res.status(400).json({
      error: 'L’appréciation doit être un texte'
    });
  }

  const appreciationValidee = appreciation?.trim() || null;

  if (
    appreciationValidee !== null &&
    appreciationValidee.length > 1000
  ) {
    return res.status(400).json({
      error: 'L’appréciation ne doit pas dépasser 1000 caractères'
    });
  }
  try {
    // 6. Vérification des droits de l'enseignant
    const verification = await pool.query(
      `SELECT
         e.id AS eleve_id,
         m.id AS matiere_id,
         p.id AS periode_id
       FROM eleve e
       JOIN classe c ON c.id = e.classe_id
       JOIN affectation a
         ON a.classe_id = c.id
        AND a.enseignant_id = $1
        AND a.matiere_id = $3
        AND a.annee_scolaire = c.annee_scolaire
       JOIN matiere m
         ON m.id = a.matiere_id
        AND m.etablissement_id = $4
       JOIN periode p
         ON p.id = $5
        AND p.etablissement_id = $4
       WHERE e.id = $2
         AND c.id = $6
         AND e.etablissement_id = $4
         AND c.etablissement_id = $4
         AND e.statut = 'actif'
         AND p.verrouillee = FALSE
         AND $7::date BETWEEN p.debut AND p.fin`,
      [
        req.enseignant.id,
        Number(eleveId),
        Number(matiereId),
        req.enseignant.etablissement_id,
        Number(periodeId),
        Number(classeId),
        dateEvaluation
      ]
    );

    if (verification.rows.length === 0) {
      return res.status(403).json({
        error: 'Élève, classe, matière ou période non autorisé, ou période verrouillée'
      });
    }

    // 7. Insertion de la note non publiée
    const result = await pool.query(
      `INSERT INTO note (
         eleve_id,
         matiere_id,
         enseignant_id,
         periode_id,
         intitule,
         valeur,
         bareme,
         coefficient,
         date_evaluation,
         type,
         statut,
         appreciation,
         publiee
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, FALSE)
       RETURNING id, eleve_id, matiere_id, periode_id,
                 intitule, valeur, bareme, coefficient,
                 date_evaluation, type, statut, appreciation, publiee`,
      [
        Number(eleveId),
        Number(matiereId),
        req.enseignant.id,
        Number(periodeId),
        intitule.trim(),
        noteValeur,
        noteBareme,
        noteCoefficient,
        dateEvaluation,
        type || null,
        statut,
        appreciationValidee
      ]
    );

    return res.status(201).json({
      message: 'Note ajoutée avec succès. Elle n’est pas encore publiée.',
      note: result.rows[0]
    });
  } catch (err) {
    logger.error('Erreur ajout note enseignant', {
      error: err.message,
      code: err.code
    });
    return repondreErreurServeur(res, err, 'Erreur lors de l’ajout de la note');
  }
});

// PUT /api/enseignant/classes/:classeId/notes/:noteId
// Modifier une note qui n'a pas encore été publiée.
router.put(   '/classes/:classeId/notes/:noteId',   auditAccess({     action: 'UPDATE_NOTE',     ressource: 'note',     getResourceId: (req) => req.params.noteId   }),   ...protection, async (req, res) => {
  const { classeId, noteId } = req.params;

  const {
    intitule,
    valeur,
    bareme = 20,
    coefficient = 1,
    dateEvaluation,
    type,
    statut = 'normale',
    appreciation
  } = req.body || {};

  // 1. Vérification des identifiants
  if (
    !/^\d+$/.test(classeId) ||
    !/^\d+$/.test(noteId)
  ) {
    return res.status(400).json({
      error: 'Identifiant de classe ou de note invalide'
    });
  }

  // 2. Vérification des champs obligatoires
  if (
    typeof intitule !== 'string' ||
    !intitule.trim() ||
    typeof dateEvaluation !== 'string'
  ) {
    return res.status(400).json({
      error: 'L’intitulé et la date d’évaluation sont obligatoires'
    });
  }

  // Vérification du type d'évaluation (facultatif, mais contrôlé s'il est fourni).
  if (
    type !== undefined &&
    type !== null &&
    !TYPES_AUTORISES.includes(type)
  ) {
    return res.status(400).json({
      error: "Type d'évaluation invalide"
    });
  }

  // 3. Vérification du statut
  const statutsAutorises = ['normale', 'absent', 'dispense'];

  if (!statutsAutorises.includes(statut)) {
    return res.status(400).json({
      error: 'Statut de note invalide'
    });
  }

  // 4. Vérification des valeurs numériques
  const noteValeur =
    valeur === undefined || valeur === null || valeur === ''
      ? null
      : Number(valeur);

  const noteBareme = Number(bareme);
  const noteCoefficient = Number(coefficient);

  if (
    !Number.isFinite(noteBareme) ||
    !Number.isFinite(noteCoefficient) ||
    noteBareme <= 0 ||
    noteCoefficient <= 0 ||
    (statut === 'normale' && (
      noteValeur === null ||
      !Number.isFinite(noteValeur) ||
      noteValeur < 0 ||
      noteValeur > noteBareme
    )) ||
    (statut !== 'normale' && noteValeur !== null)
  ) {
    return res.status(400).json({
      error: 'Valeur, barème ou coefficient invalide pour ce statut'
    });
  }

  // 5. Vérification de la date
  if (
    !isValidDateOnly(dateEvaluation)
  ) {
    return res.status(400).json({
      error: 'Date d’évaluation invalide (format attendu : YYYY-MM-DD)'
    });
  }

  // 6. Vérification de l'appréciation
  if (
    appreciation !== undefined &&
    appreciation !== null &&
    typeof appreciation !== 'string'
  ) {
    return res.status(400).json({
      error: 'L’appréciation doit être un texte'
    });
  }

  const appreciationValidee = appreciation?.trim() || null;

  if (
    appreciationValidee !== null &&
    appreciationValidee.length > 1000
  ) {
    return res.status(400).json({
      error: 'L’appréciation ne doit pas dépasser 1000 caractères'
    });
  }
  try {
    // 6. Modification uniquement si toutes les conditions sont respectées
    const result = await pool.query(
      `UPDATE note n
       SET intitule = $1,
           valeur = $2,
           bareme = $3,
           coefficient = $4,
           date_evaluation = $5,
           type = $6,
           statut = $7,
           appreciation = $8
       FROM eleve e
       JOIN classe c
         ON c.id = e.classe_id
       JOIN affectation a
         ON a.classe_id = c.id
        AND a.enseignant_id = $9
        AND a.annee_scolaire = c.annee_scolaire
       JOIN matiere m
         ON m.id = a.matiere_id
        AND m.etablissement_id = $10
       JOIN periode p
         ON p.etablissement_id = $10
       WHERE n.id = $11
         AND n.eleve_id = e.id
         AND n.enseignant_id = $9
         AND n.matiere_id = a.matiere_id
         AND n.periode_id = p.id
         AND c.id = $12
         AND e.etablissement_id = $10
         AND c.etablissement_id = $10
         AND n.supprime_le IS NULL
         AND n.publiee = FALSE
         AND e.statut = 'actif'
         AND p.verrouillee = FALSE
         AND $5::date BETWEEN p.debut AND p.fin
       RETURNING n.id, n.eleve_id, n.matiere_id,
                 n.periode_id, n.intitule, n.valeur,
                 n.bareme, n.coefficient, n.date_evaluation,
                 n.type, n.statut, n.appreciation, n.publiee`,
      [
        intitule.trim(),
        noteValeur,
        noteBareme,
        noteCoefficient,
        dateEvaluation,
        type || null,
        statut,
        appreciationValidee,
        req.enseignant.id,
        req.enseignant.etablissement_id,
        Number(noteId),
        Number(classeId)
      ]
    );

    if (result.rows.length === 0) {
      return res.status(403).json({
        error: 'Note introuvable, publiée ou modification non autorisée'
      });
    }

    return res.status(200).json({
      message: 'Note modifiée avec succès.',
      note: result.rows[0]
    });
  } catch (err) {
    logger.error('Erreur modification note enseignant', {
      error: err.message,
      code: err.code
    });
    return repondreErreurServeur(res, err, 'Erreur lors de la modification de la note');
  }
});


// PUT /api/enseignant/classes/:classeId/notes/:noteId/publier
// Publier une note appartenant à l'enseignant.
router.put(   '/classes/:classeId/notes/:noteId/publier',   auditAccess({     action: 'PUBLISH_NOTE',     ressource: 'note',     getResourceId: (req) => req.params.noteId   }),   ...protection, async (req, res) => {
  const { classeId, noteId } = req.params;

  // 1. Vérification des identifiants
  if (!/^\d+$/.test(classeId) || !/^\d+$/.test(noteId)) {
    return res.status(400).json({
      error: 'Identifiant de classe ou de note invalide'
    });
  }

  try {
    // 2. Publication uniquement si la note est autorisée,
    // non supprimée, non publiée et dans une période ouverte.
    const result = await pool.query(
      `UPDATE note n
       SET publiee = TRUE,
           date_publication = CURRENT_DATE
       FROM eleve e
       JOIN classe c
         ON c.id = e.classe_id
       JOIN affectation a
         ON a.classe_id = c.id
        AND a.enseignant_id = $1
        AND a.annee_scolaire = c.annee_scolaire
       JOIN matiere m
         ON m.id = a.matiere_id
        AND m.etablissement_id = $3
       JOIN periode p
         ON p.etablissement_id = $3
       WHERE n.id = $2
         AND n.eleve_id = e.id
         AND n.enseignant_id = $1
         AND n.matiere_id = a.matiere_id
         AND n.periode_id = p.id
         AND c.id = $4
         AND e.etablissement_id = $3
         AND c.etablissement_id = $3
         AND e.statut = 'actif'
         AND n.supprime_le IS NULL
         AND n.publiee = FALSE
         AND p.verrouillee = FALSE
         AND n.date_evaluation BETWEEN p.debut AND p.fin
       RETURNING n.id, n.eleve_id, n.matiere_id,
                 n.periode_id, n.intitule, n.valeur,
                 n.bareme, n.coefficient, n.date_evaluation,
                 n.statut, n.publiee, n.date_publication`,
      [
        req.enseignant.id,
        Number(noteId),
        req.enseignant.etablissement_id,
        Number(classeId)
      ]
    );

    if (result.rows.length === 0) {
      return res.status(403).json({
        error: 'Note introuvable, déjà publiée ou publication non autorisée'
      });
    }

    return res.status(200).json({
      message: 'Note publiée avec succès.',
      note: result.rows[0]
    });
  } catch (err) {
    logger.error('Erreur publication note enseignant :', {
      error: err.message,
      code: err.code
    });
    return repondreErreurServeur(res, err, 'Erreur lors de la publication de la note');
  }
});
// GET /api/enseignant/classes/:classeId/absences
// Consulter les absences et retards des élèves d'une classe.
router.get('/classes/:classeId/absences', ...protection, async (req, res) => {
  const { classeId } = req.params;

  // 1. Vérifier l'identifiant de la classe
  if (!/^\d+$/.test(classeId)) {
    return res.status(400).json({
      error: 'Identifiant de classe invalide'
    });
  }

  try {
    // 2. Récupérer uniquement les absences des classes autorisées
    const result = await pool.query(
      `SELECT
         a.id AS absence_id,
         e.id AS eleve_id,
         e.nom AS nom_eleve,
         e.prenom AS prenom_eleve,
         e.matricule,
         a.date_absence,
         a.creneau,
         a.type,
         a.duree_minutes,
         a.motif,
         a.statut_justification,
         a.date_justification,
         a.motif_justification
       FROM absence a
       JOIN eleve e ON e.id = a.eleve_id
       JOIN classe c ON c.id = e.classe_id
       JOIN affectation af
         ON af.classe_id = c.id
        AND af.enseignant_id = $1
        AND af.annee_scolaire = c.annee_scolaire
       WHERE c.id = $2
         AND c.etablissement_id = $3
         AND e.etablissement_id = $3
         AND e.statut = 'actif'
         AND a.supprime_le IS NULL
       ORDER BY a.date_absence DESC, e.nom, e.prenom`,
      [
        req.enseignant.id,
        Number(classeId),
        req.enseignant.etablissement_id
      ]
    );

    return res.status(200).json({
      message: 'Absences récupérées avec succès.',
      absences: result.rows
    });
  } catch (err) {
    logger.error('Erreur récupération absences enseignant :', {
      error: err.message,
      code: err.code
    });
    return repondreErreurServeur(res, err, 'Erreur lors de la récupération des absences');
  }
});
// POST /api/enseignant/classes/:classeId/absences
// Enregistrer une absence ou un retard.
router.post(   '/classes/:classeId/absences',   auditAccess({     action: 'CREATE_ABSENCE',     ressource: 'absence'   }),   ...protection, async (req, res) => {
  const { classeId } = req.params;

  const {
    eleveId,
    dateAbsence,
    creneau,
    type = 'absence',
    dureeMinutes,
    motif
  } = req.body || {};

  // 1. Vérifier les identifiants
  if (
    !/^\d+$/.test(classeId) ||
    !/^\d+$/.test(String(eleveId || ''))
  ) {
    return res.status(400).json({
      error: 'Identifiant de classe ou d’élève invalide'
    });
  }

  // 2. Vérifier la date
  if (
    typeof dateAbsence !== 'string' ||
    !isValidDateOnly(dateAbsence)
  ) {
    return res.status(400).json({
      error: 'Date invalide (format attendu : YYYY-MM-DD)'
    });
  }

  // 3. Vérifier le type
  if (!['absence', 'retard'].includes(type)) {
    return res.status(400).json({
      error: 'Type invalide : absence ou retard attendu'
    });
  }

  // 4. Vérifier la durée si elle est renseignée
  const duree = dureeMinutes === undefined || dureeMinutes === null || dureeMinutes === ''
    ? null
    : Number(dureeMinutes);

  if (
    duree !== null &&
    (!Number.isInteger(duree) || duree <= 0)
  ) {
    return res.status(400).json({
      error: 'La durée doit être un nombre entier positif'
    });
  }

  // 5. Vérifier les champs textuels
  if (
    (creneau !== undefined && creneau !== null && typeof creneau !== 'string') ||
    (motif !== undefined && motif !== null && typeof motif !== 'string')
  ) {
    return res.status(400).json({
      error: 'Le créneau et le motif doivent être des textes'
    });
  }

  try {
    // 6. Vérifier les droits de l'enseignant sur l'élève
    const verification = await pool.query(
      `SELECT e.id
       FROM eleve e
       JOIN classe c ON c.id = e.classe_id
       JOIN affectation a
         ON a.classe_id = c.id
        AND a.enseignant_id = $1
        AND a.annee_scolaire = c.annee_scolaire
       WHERE e.id = $2
         AND c.id = $3
         AND c.etablissement_id = $4
         AND e.etablissement_id = $4
         AND e.statut = 'actif'`,
      [
        req.enseignant.id,
        Number(eleveId),
        Number(classeId),
        req.enseignant.etablissement_id
      ]
    );

    if (verification.rows.length === 0) {
      return res.status(403).json({
        error: 'Élève ou classe non autorisé'
      });
    }

    // 7. Enregistrer l'absence ou le retard
    const result = await pool.query(
      `INSERT INTO absence (
         eleve_id,
         enseignant_id,
         date_absence,
         creneau,
         type,
         duree_minutes,
         motif,
         statut_justification
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, 'non_justifiee')
       RETURNING *`,
      [
        Number(eleveId),
        req.enseignant.id,
        dateAbsence,
        creneau?.trim() || null,
        type,
        duree,
        motif?.trim() || null
      ]
    );

    return res.status(201).json({
      message: 'Absence ou retard enregistré avec succès.',
      absence: result.rows[0]
    });
  } catch (err) {
    logger.error('Erreur enregistrement absence enseignant :', {
      error: err.message,
      code: err.code
    });
    return repondreErreurServeur(res, err, 'Erreur lors de l’enregistrement de l’absence');
  }
});

// ======================================================
// DEVOIRS : consultation, création et modification
// ======================================================

// GET /api/enseignant/classes/:classeId/devoirs
router.get('/classes/:classeId/devoirs', ...protection, async (req, res) => {
  const classeId = Number(req.params.classeId);

  if (!Number.isInteger(classeId) || classeId <= 0) {
    return res.status(400).json({ error: 'Identifiant de classe invalide' });
  }

  try {
    const autorisation = await pool.query(
      `SELECT c.id
       FROM classe c
       JOIN affectation a
         ON a.classe_id = c.id
        AND a.enseignant_id = $1
        AND a.annee_scolaire = c.annee_scolaire
       WHERE c.id = $2
         AND c.etablissement_id = $3
       LIMIT 1`,
      [req.enseignant.id, classeId, req.enseignant.etablissement_id]
    );

    if (autorisation.rows.length === 0) {
      return res.status(403).json({ error: 'Accès non autorisé à cette classe' });
    }

    const result = await pool.query(
      `SELECT
         d.id,
         d.classe_id,
         d.matiere_id,
         m.libelle AS matiere,
         d.enseignant_id,
         d.intitule,
         d.contenu,
         d.echeance,
         d.cree_le
       FROM devoir d
       JOIN classe c ON c.id = d.classe_id
       JOIN matiere m ON m.id = d.matiere_id
       JOIN affectation a
         ON a.classe_id = d.classe_id
        AND a.matiere_id = d.matiere_id
        AND a.enseignant_id = d.enseignant_id
        AND a.annee_scolaire = c.annee_scolaire
       WHERE d.classe_id = $1
         AND d.enseignant_id = $2
         AND c.etablissement_id = $3
         AND d.supprime_le IS NULL
       ORDER BY d.echeance ASC NULLS LAST, d.cree_le DESC`,
      [classeId, req.enseignant.id, req.enseignant.etablissement_id]
    );

    return res.status(200).json({ devoirs: result.rows });
  } catch (err) {
    logger.error('Erreur consultation devoirs enseignant :', {
      error: err.message,
      code: err.code
    });
    return repondreErreurServeur(res, err, 'Erreur lors de la consultation des devoirs');
  }
});

// POST /api/enseignant/classes/:classeId/devoirs
router.post(   '/classes/:classeId/devoirs',   auditAccess({     action: 'CREATE_DEVOIR',     ressource: 'devoir'   }),   ...protection, async (req, res) => {
  const classeId = Number(req.params.classeId);
  const {   matiereId,   intitule,   contenu = '',   echeance = null } = req.body || {};

  if (
    !Number.isInteger(classeId) || classeId <= 0 ||
    !Number.isInteger(Number(matiereId)) || Number(matiereId) <= 0 ||
    typeof intitule !== 'string' || !intitule.trim() ||
    typeof contenu !== 'string' || contenu.trim().length > 200 
    
  ) {
    return res.status(400).json({ error: 'Données du devoir invalides ou incomplètes' });
  }

  if (
    echeance !== null &&
    (typeof echeance !== 'string' || !isValidDateOnly(echeance))
  ) {
    return res.status(400).json({ error: 'Date d’échéance invalide' });
  }

  try {
    const autorisation = await pool.query(
      `SELECT c.id, m.id AS matiere_id
       FROM classe c
       JOIN affectation a
         ON a.classe_id = c.id
        AND a.enseignant_id = $1
        AND a.matiere_id = $2
        AND a.annee_scolaire = c.annee_scolaire
       JOIN matiere m
         ON m.id = a.matiere_id
        AND m.etablissement_id = $3
       WHERE c.id = $4
         AND c.etablissement_id = $3
       LIMIT 1`,
      [
        req.enseignant.id,
        Number(matiereId),
        req.enseignant.etablissement_id,
        classeId
      ]
    );

    if (autorisation.rows.length === 0) {
      return res.status(403).json({
        error: 'Classe ou matière non autorisée pour cet enseignant'
      });
    }

    const result = await pool.query(
      `INSERT INTO devoir (
         classe_id, matiere_id, enseignant_id, intitule, contenu, echeance
       )
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [
        classeId,
        Number(matiereId),
        req.enseignant.id,
        intitule.trim(),
        contenu.trim(),
        echeance
      ]
    );

    return res.status(201).json({
      message: 'Devoir créé avec succès.',
      devoir: result.rows[0]
    });
  } catch (err) {
    logger.error('Erreur création devoir enseignant :', {
      error: err.message,
      code: err.code
    });
    return repondreErreurServeur(res, err, 'Erreur lors de la création du devoir');
  }
});

// PUT /api/enseignant/classes/:classeId/devoirs/:devoirId
router.put(   '/classes/:classeId/devoirs/:devoirId',   auditAccess({     action: 'UPDATE_DEVOIR',     ressource: 'devoir',     getResourceId: (req) => req.params.devoirId   }),   ...protection, async (req, res) => {
  const classeId = Number(req.params.classeId);
  const devoirId = Number(req.params.devoirId);
  const {   matiereId,   intitule,   contenu = '',   echeance = null } = req.body || {};

  if (
    !Number.isInteger(classeId) || classeId <= 0 ||
    !Number.isInteger(devoirId) || devoirId <= 0 ||
    !Number.isInteger(Number(matiereId)) || Number(matiereId) <= 0 ||
    typeof intitule !== 'string' || !intitule.trim() ||
    typeof contenu !== 'string' || contenu.trim().length > 200 
  ) {
    return res.status(400).json({ error: 'Données du devoir invalides ou incomplètes' });
  }

  if (
    echeance !== null &&
    (typeof echeance !== 'string' || !isValidDateOnly(echeance))
  ) {
    return res.status(400).json({ error: 'Date d’échéance invalide' });
  }

  try {
    const result = await pool.query(
      `UPDATE devoir d
       SET matiere_id = $1,
           intitule = $2,
           contenu = $3,
           echeance = $4
       FROM classe c
       JOIN affectation a
         ON a.classe_id = c.id
        AND a.enseignant_id = $5
        AND a.matiere_id = $1
        AND a.annee_scolaire = c.annee_scolaire
       JOIN matiere m
         ON m.id = a.matiere_id
        AND m.etablissement_id = $6
       WHERE d.id = $7
         AND d.classe_id = c.id
         AND d.classe_id = $8
         AND d.enseignant_id = $5
         AND d.supprime_le IS NULL
         AND c.etablissement_id = $6
       RETURNING d.*`,
      [
        Number(matiereId),
        intitule.trim(),
        contenu.trim(),
        echeance,
        req.enseignant.id,
        req.enseignant.etablissement_id,
        devoirId,
        classeId
      ]
    );

    if (result.rows.length === 0) {
      return res.status(403).json({
        error: 'Devoir introuvable ou modification non autorisée'
      });
    }

    return res.status(200).json({
      message: 'Devoir modifié avec succès.',
      devoir: result.rows[0]
    });
  } catch (err) {
    logger.error('Erreur modification devoir enseignant :', {
      error: err.message,
      code: err.code
    });
    return repondreErreurServeur(res, err, 'Erreur lors de la modification du devoir');
  }
});

// ======================================================
// EMPLOI DU TEMPS : consultation de l'emploi du temps
// ======================================================

// GET /api/enseignant/emploi-du-temps
router.get('/emploi-du-temps', ...protection, async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT
         e.id,
         e.classe_id,
         c.nom AS classe,
         e.matiere_id,
         m.libelle AS matiere,
         e.jour,
         e.heure_debut,
         e.heure_fin,
         e.salle,
         e.recurrence
       FROM emploi_du_temps e
       JOIN classe c ON c.id = e.classe_id
       JOIN matiere m ON m.id = e.matiere_id
       JOIN affectation a
         ON a.classe_id = e.classe_id
        AND a.matiere_id = e.matiere_id
        AND a.enseignant_id = e.enseignant_id
        AND a.annee_scolaire = c.annee_scolaire
       WHERE e.enseignant_id = $1
         AND c.etablissement_id = $2
       ORDER BY
         CASE e.jour
           WHEN 'lundi' THEN 1
           WHEN 'mardi' THEN 2
           WHEN 'mercredi' THEN 3
           WHEN 'jeudi' THEN 4
           WHEN 'vendredi' THEN 5
           WHEN 'samedi' THEN 6
           WHEN 'dimanche' THEN 7
         END,
         e.heure_debut`,
      [req.enseignant.id, req.enseignant.etablissement_id]
    );

    return res.status(200).json({ emploiDuTemps: result.rows });
  } catch (err) {
    logger.error('Erreur consultation emploi du temps enseignant :', {
      error: err.message,
      code: err.code
    });
    return repondreErreurServeur(res, err, 'Erreur lors de la consultation de l’emploi du temps');
  }
});

// ======================================================
// MESSAGERIE ENSEIGNANT
// ======================================================

// GET /api/enseignant/messages/recus
// Consulter uniquement les messages reçus par l'enseignant.
router.get('/messages/recus', ...protection, async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT
         m.id,
         m.objet,
         m.contenu,
         m.date_envoi,
         m.expediteur_id,
         u.email AS email_expediteur,
         md.lu,
         md.date_lecture
       FROM message_destinataire md
       JOIN message m ON m.id = md.message_id
       JOIN utilisateur u ON u.id = m.expediteur_id
       WHERE md.utilisateur_id = $1
       ORDER BY m.date_envoi DESC`,
      [req.user.id]
    );

    return res.status(200).json({
      messages: result.rows
    });
  } catch (err) {
    logger.error('Erreur consultation messages reçus :', {
      error: err.message,
      code: err.code
    });
    return repondreErreurServeur(res, err, 'Erreur lors de la consultation des messages reçus');
  }
});


// GET /api/enseignant/messages/envoyes
// Consulter uniquement les messages envoyés par l'enseignant.
router.get('/messages/envoyes', ...protection, async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT
         m.id,
         m.objet,
         m.contenu,
         m.date_envoi,
         md.utilisateur_id AS destinataire_id,
         u.email AS email_destinataire,
         md.lu,
         md.date_lecture
       FROM message m
       JOIN message_destinataire md ON md.message_id = m.id
       JOIN utilisateur u ON u.id = md.utilisateur_id
       WHERE m.expediteur_id = $1
       ORDER BY m.date_envoi DESC`,
      [req.user.id]
    );

    return res.status(200).json({
      messages: result.rows
    });
  } catch (err) {
    logger.error('Erreur consultation messages envoyés :', {
      error: err.message,
      code: err.code
    });
    return repondreErreurServeur(res, err, 'Erreur lors de la consultation des messages envoyés');
  }
});


// POST /api/enseignant/messages
// Envoyer un message à un parent autorisé ou à l'administration.
router.post(   '/messages',   auditAccess({     action: 'SEND_MESSAGE',     ressource: 'message'   }),   ...protection, async (req, res) => {
  const { destinataireId, objet, contenu } = req.body || {};

  // 1. Vérification du destinataire
  if (
    !Number.isInteger(destinataireId) ||
    destinataireId <= 0
  ) {
    return res.status(400).json({
      error: 'Identifiant du destinataire invalide'
    });
  }

  // 2. Vérification du contenu
   if (
    typeof contenu !== 'string' ||
    !contenu.trim()
  ) {
    return res.status(400).json({
      error: 'Le contenu du message est obligatoire'
    });
  }

  if (contenu.trim().length > 5000) {
    return res.status(400).json({
      error: 'Le message ne doit pas dépasser 5000 caractères'
    });
  }

  // 3. Vérification de l'objet
  if (
    objet !== undefined &&
    objet !== null &&
    typeof objet !== 'string'
  ) {
    return res.status(400).json({
      error: 'L’objet doit être un texte'
    });
  }

  const objetValide = objet?.trim() || null;

  if (objetValide !== null && objetValide.length > 200) {
    return res.status(400).json({
      error: 'L’objet ne doit pas dépasser 200 caractères'
    });
  }

  try {
    // 4. Vérification du destinataire et enregistrement du message.
    // Le destinataire doit être :
    // - un compte administration actif du même établissement ;
    // - ou un parent ayant droit_messages = TRUE pour un élève
    //   d'une classe attribuée à cet enseignant.

    const result = await pool.query(
      `WITH destinataire_autorise AS (
         SELECT u.id
         FROM utilisateur u
         WHERE u.id = $3
           AND u.actif = TRUE
           AND u.etablissement_id = $4
           AND (
             u.role = 'administration'
             OR (
               u.role = 'parent'
               AND EXISTS (
                 SELECT 1
                 FROM parent p
                 JOIN parent_eleve pe ON pe.parent_id = p.id
                 JOIN eleve e ON e.id = pe.eleve_id
                 JOIN classe c ON c.id = e.classe_id
                 JOIN affectation a ON a.classe_id = c.id
                 WHERE p.utilisateur_id = u.id
                   AND pe.droit_messages = TRUE
                   AND e.statut = 'actif'
                   AND e.etablissement_id = $4
                   AND c.etablissement_id = $4
                   AND a.enseignant_id = $2
                   AND a.annee_scolaire = c.annee_scolaire
               )
             )
           )
       ),
       nouveau_message AS (
         INSERT INTO message (
           expediteur_id,
           objet,
           contenu
         )
         SELECT $1, $5, $6
         FROM destinataire_autorise
         RETURNING id, expediteur_id, objet, contenu, date_envoi
       ),
       destinataire_insere AS (
         INSERT INTO message_destinataire (
           message_id,
           utilisateur_id
         )
         SELECT id, $3
         FROM nouveau_message
         RETURNING message_id, utilisateur_id, lu
       )
       SELECT
         m.id,
         m.objet,
         m.contenu,
         m.date_envoi,
         d.utilisateur_id AS destinataire_id,
         d.lu
       FROM nouveau_message m
       JOIN destinataire_insere d ON d.message_id = m.id`,
      [
        req.user.id,
        req.enseignant.id,
        destinataireId,
        req.enseignant.etablissement_id,
        objetValide,
        contenu.trim()
      ]
    );

    if (result.rows.length === 0) {
      return res.status(403).json({
        error: 'Destinataire non autorisé'
      });
    }

    return res.status(201).json({
      message: 'Message envoyé avec succès',
      messageEnvoye: result.rows[0]
    });
  } catch (err) {
    logger.error('Erreur envoi message enseignant :', {
      error: err.message,
      code: err.code
    });
    return repondreErreurServeur(res, err, 'Erreur lors de l’envoi du message');
  }
});


// PUT /api/enseignant/messages/:messageId/lire
// Marquer comme lu uniquement un message reçu par l'enseignant.
router.put(   '/messages/:messageId/lire',   auditAccess({     action: 'READ_MESSAGE',     ressource: 'message',     getResourceId: (req) => req.params.messageId   }),   ...protection, async (req, res) => {
  const { messageId } = req.params;

  if (!/^[1-9]\d*$/.test(messageId)) {
    return res.status(400).json({
      error: 'Identifiant du message invalide'
    });
  }

  try {
    const result = await pool.query(
      `UPDATE message_destinataire md
       SET lu = TRUE,
           date_lecture = NOW()
       FROM message m
       WHERE md.message_id = m.id
         AND md.message_id = $1
         AND md.utilisateur_id = $2
       RETURNING
         md.message_id,
         md.utilisateur_id,
         md.lu,
         md.date_lecture`,
      [Number(messageId), req.user.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        error: 'Message introuvable'
      });
    }

    return res.status(200).json({
      message: 'Message marqué comme lu',
      lecture: result.rows[0]
    });
  } catch (err) {
    logger.error('Erreur lecture message enseignant :', {
      error: err.message,
      code: err.code
    });
    return repondreErreurServeur(res, err, 'Erreur lors de la mise à jour du message');
  }
});


// ======================================================
// AUTORISATIONS ENSEIGNANT
// ======================================================

// POST /api/enseignant/autorisations
// Créer une autorisation pour les élèves d'une classe affectée.
router.post(   '/autorisations',   auditAccess({     action: 'CREATE_AUTORISATION',     ressource: 'autorisation'   }),   ...protection, async (req, res) => {
  const {
    classeId,
    eleveIds,
    titre,
    description,
    dateLimite
  } = req.body || {};

  // 1. Vérification de la classe
  if (!Number.isInteger(classeId) || classeId <= 0) {
    return res.status(400).json({
      error: 'Identifiant de classe invalide'
    });
  }

  // 2. Vérification des élèves
  if (
    !Array.isArray(eleveIds) ||
    eleveIds.length === 0 ||
    eleveIds.some(id => !Number.isInteger(id) || id <= 0) ||
    new Set(eleveIds).size !== eleveIds.length
  ) {
    return res.status(400).json({
      error: 'La liste des élèves est invalide'
    });
  }

  // 3. Vérification du titre
  if (
    typeof titre !== 'string' ||
    !titre.trim() ||
    titre.trim().length > 200
  ) {
    return res.status(400).json({
      error: 'Le titre est obligatoire et ne doit pas dépasser 200 caractères'
    });
  }

  // 4. Vérification de la description
  if (
    description !== undefined &&
    description !== null &&
    typeof description !== 'string'
  ) {
    return res.status(400).json({
      error: 'La description doit être un texte'
    });
  }

  const descriptionValidee = description?.trim() || null;

  if (
    descriptionValidee !== null &&
    descriptionValidee.length > 2000
  ) {
    return res.status(400).json({
      error: 'La description ne doit pas dépasser 2000 caractères'
    });
  }

  // 5. Vérification de la date limite
  if (dateLimite !== undefined && dateLimite !== null) {
    if (
      typeof dateLimite !== 'string' ||
      !/^\d{4}-\d{2}-\d{2}$/.test(dateLimite)
    ) {
      return res.status(400).json({
        error: 'La date limite doit être au format AAAA-MM-JJ'
      });
    }

   

    if (!isValidDateOnly(dateLimite)) {
      return res.status(400).json({
        error: 'La date limite est invalide'
      });
    }
  }

  let client;
  let transactionDemarree = false;

  try {
    client = await pool.connect();

    await client.query('BEGIN');
    transactionDemarree = true;

    // 6. Vérifier que tous les élèves appartiennent
    // à une classe et une matière affectées à l'enseignant.
    const verification = await client.query(
      `SELECT e.id
       FROM eleve e
       JOIN classe c ON c.id = e.classe_id
       JOIN affectation a ON a.classe_id = c.id
       WHERE e.id = ANY($1::int[])
         AND e.classe_id = $2
         AND e.etablissement_id = $3
         AND e.statut = 'actif'
         AND c.etablissement_id = $3
         AND a.enseignant_id = $4
         AND a.annee_scolaire = c.annee_scolaire`,
      [
        eleveIds,
        classeId,
        req.enseignant.etablissement_id,
        req.enseignant.id
      ]
    );

    if (verification.rows.length !== eleveIds.length) {
      await client.query('ROLLBACK');
      transactionDemarree = false;

      return res.status(403).json({
        error: 'Un ou plusieurs élèves ne sont pas autorisés'
      });
    }

    // 7. Créer l'autorisation
    const autorisation = await client.query(
      `INSERT INTO autorisation (
         createur_id,
         titre,
         description,
         date_limite
       )
       VALUES ($1, $2, $3, $4)
       RETURNING id, createur_id, titre, description, date_limite`,
      [
        req.user.id,
        titre.trim(),
        descriptionValidee,
        dateLimite || null
      ]
    );

    const autorisationId = autorisation.rows[0].id;

    // 8. Associer les élèves à l'autorisation.
    // La réponse reste en_attente par défaut.
    await client.query(
      `INSERT INTO autorisation_reponse (
         autorisation_id,
         eleve_id
       )
       SELECT $1, unnest($2::int[])`,
      [autorisationId, eleveIds]
    );

    await client.query('COMMIT');
    transactionDemarree = false;

    return res.status(201).json({
      message: 'Autorisation créée avec succès',
      autorisation: autorisation.rows[0],
      eleves: verification.rows
    });
  } catch (err) {
    if (client && transactionDemarree) {
      try {
        await client.query('ROLLBACK');
      } catch (rollbackError) {
        logger.error('Erreur rollback autorisation :', { error: rollbackError.message, code: rollbackError.code });
      }
    }

    logger.error('Erreur création autorisation enseignant :', {
      error: err.message,
      code: err.code
    });

    return repondreErreurServeur(res, err, 'Erreur lors de la création de l’autorisation');
  } finally {
    if (client) {
      client.release();
    }
  }
});


// GET /api/enseignant/autorisations
// Consulter les autorisations créées par l'enseignant.
router.get('/autorisations', ...protection, async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT
         a.id,
         a.titre,
         a.description,
         a.date_limite,
         a.createur_id,
         json_agg(
           json_build_object(
             'eleve_id', e.id,
             'nom', e.nom,
             'prenom', e.prenom,
             'classe_id', e.classe_id,
             'reponse', ar.reponse
           )
           ORDER BY e.nom, e.prenom
         ) AS eleves
       FROM autorisation a
       JOIN autorisation_reponse ar
         ON ar.autorisation_id = a.id
       JOIN eleve e
         ON e.id = ar.eleve_id
       WHERE a.createur_id = $1
         AND e.etablissement_id = $2
         AND EXISTS (
           SELECT 1
           FROM classe c
           JOIN affectation af ON af.classe_id = c.id
           WHERE c.id = e.classe_id
             AND c.etablissement_id = $2
             AND af.enseignant_id = $3
             AND af.annee_scolaire = c.annee_scolaire
         )
       GROUP BY a.id
       ORDER BY a.id DESC`,
      [
        req.user.id,
        req.enseignant.etablissement_id,
        req.enseignant.id
      ]
    );

    return res.status(200).json({
      autorisations: result.rows
    });
  } catch (err) {
    logger.error('Erreur consultation autorisations enseignant :', {
      error: err.message,
      code: err.code
    });

    return repondreErreurServeur(res, err, 'Erreur lors de la récupération des autorisations');
  }
});


// ======================================================
// INCIDENTS ENSEIGNANT
// ======================================================

// POST /api/enseignant/incidents
// Signaler un incident concernant un ou plusieurs élèves
// de ses classes affectées.
router.post(   '/incidents',   auditAccess({     action: 'CREATE_INCIDENT',     ressource: 'incident'   }),   ...protection, async (req, res) => {
  const {
    eleveIds,
    dateIncident,
    description,
    gravite
  } = req.body || {};

  // 1. Vérifier la liste des élèves
  if (
    !Array.isArray(eleveIds) ||
    eleveIds.length === 0 ||
    eleveIds.some(id => !Number.isInteger(id) || id <= 0) ||
    new Set(eleveIds).size !== eleveIds.length
  ) {
    return res.status(400).json({
      error: 'La liste des élèves est invalide'
    });
  }

  // 2. Vérifier la date
  if (
    typeof dateIncident !== 'string' ||
    !/^\d{4}-\d{2}-\d{2}$/.test(dateIncident)
  ) {
    return res.status(400).json({
      error: 'La date de l’incident doit être au format AAAA-MM-JJ'
    });
  }

 

  if (!isValidDateOnly(dateIncident)) {
    return res.status(400).json({
      error: 'La date de l’incident est invalide'
    });
  }

  // 3. Vérifier la description
  if (
    typeof description !== 'string' ||
    !description.trim() ||
    description.trim().length > 3000
  ) {
    return res.status(400).json({
      error: 'La description est obligatoire et ne doit pas dépasser 3000 caractères'
    });
  }

  // 4. Vérifier la gravité
  const gravitesAutorisees = ['faible', 'moyenne', 'grave'];

  if (
    gravite !== undefined &&
    gravite !== null &&
    !gravitesAutorisees.includes(gravite)
  ) {
    return res.status(400).json({
      error: 'La gravité doit être faible, moyenne ou grave'
    });
  }

  let client;
  let transactionDemarree = false;

  try {
    client = await pool.connect();

    await client.query('BEGIN');
    transactionDemarree = true;

    // 5. Vérifier que tous les élèves appartiennent
    // à des classes affectées à cet enseignant.
    const verification = await client.query(
      `SELECT DISTINCT e.id
       FROM eleve e
       JOIN classe c ON c.id = e.classe_id
       WHERE e.id = ANY($1::int[])
         AND e.etablissement_id = $2
         AND e.statut = 'actif'
         AND c.etablissement_id = $2
         AND EXISTS (
           SELECT 1
           FROM affectation a
           WHERE a.classe_id = c.id
             AND a.enseignant_id = $3
             AND a.annee_scolaire = c.annee_scolaire
         )`,
      [
        eleveIds,
        req.enseignant.etablissement_id,
        req.enseignant.id
      ]
    );

    if (verification.rows.length !== eleveIds.length) {
      await client.query('ROLLBACK');
      transactionDemarree = false;

      return res.status(403).json({
        error: 'Un ou plusieurs élèves ne sont pas autorisés'
      });
    }

    // 6. Créer uniquement un incident.
    // L'enseignant ne peut pas créer une sanction
    // ou une récompense.
    const incident = await client.query(
      `INSERT INTO incident (
         declarant_id,
         type,
         date_incident,
         description,
         gravite
       )
       VALUES ($1, 'incident', $2, $3, $4)
       RETURNING id, declarant_id, type,
                 date_incident, description, gravite`,
      [
        req.user.id,
        dateIncident,
        description.trim(),
        gravite || null
      ]
    );

    const incidentId = incident.rows[0].id;

    // 7. Associer les élèves à l'incident.
    await client.query(
      `INSERT INTO incident_eleve (
         incident_id,
         eleve_id
       )
       SELECT $1, unnest($2::int[])`,
      [incidentId, eleveIds]
    );

    await client.query('COMMIT');
    transactionDemarree = false;

    return res.status(201).json({
      message: 'Incident signalé avec succès',
      incident: incident.rows[0],
      eleves: verification.rows
    });
  } catch (err) {
    if (client && transactionDemarree) {
      try {
        await client.query('ROLLBACK');
      } catch (rollbackError) {
        logger.error('Erreur rollback incident :', { error: rollbackError.message, code: rollbackError.code });
      }
    }

    logger.error('Erreur signalement incident enseignant :', {
      error: err.message,
      code: err.code
    });

    return repondreErreurServeur(res, err, 'Erreur lors du signalement de l’incident');
  } finally {
    if (client) {
      client.release();
    }
  }
});


// GET /api/enseignant/incidents
// Consulter les incidents concernant ses propres élèves.
router.get('/incidents', ...protection, async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT
         i.id,
         i.date_incident,
         i.description,
         i.gravite,
         i.declarant_id,
         json_agg(
           json_build_object(
             'eleve_id', e.id,
             'nom', e.nom,
             'prenom', e.prenom,
             'classe_id', e.classe_id
           )
           ORDER BY e.nom, e.prenom
         ) AS eleves
       FROM incident i
       JOIN incident_eleve ie
         ON ie.incident_id = i.id
       JOIN eleve e
         ON e.id = ie.eleve_id
       WHERE i.type = 'incident'
         AND i.supprime_le IS NULL
         AND e.etablissement_id = $1
         AND EXISTS (
           SELECT 1
           FROM classe c
           JOIN affectation a ON a.classe_id = c.id
           WHERE c.id = e.classe_id
             AND c.etablissement_id = $1
             AND a.enseignant_id = $2
             AND a.annee_scolaire = c.annee_scolaire
         )
       GROUP BY i.id
       ORDER BY i.date_incident DESC, i.id DESC`,
      [
        req.enseignant.etablissement_id,
        req.enseignant.id
      ]
    );

    return res.status(200).json({
      incidents: result.rows
    });
  } catch (err) {
    logger.error('Erreur consultation incidents enseignant :', {
      error: err.message,
      code: err.code
    });

    return repondreErreurServeur(res, err, 'Erreur lors de la récupération des incidents');
  }
});

// ======================================================
// TABLEAU DE BORD ENSEIGNANT
// ======================================================

// GET /api/enseignant/dashboard
// Consulter les indicateurs de ses classes affectées.
router.get('/dashboard', ...protection, async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT
         (
           SELECT COUNT(*)::int
           FROM absence ab
           JOIN eleve e ON e.id = ab.eleve_id
           WHERE ab.enseignant_id = $1
             AND ab.date_absence = CURRENT_DATE
             AND ab.supprime_le IS NULL
             AND e.etablissement_id = $2
             AND EXISTS (
               SELECT 1
               FROM classe c
               JOIN affectation a ON a.classe_id = c.id
               WHERE c.id = e.classe_id
                 AND c.etablissement_id = $2
                 AND a.enseignant_id = $1
                 AND a.annee_scolaire = c.annee_scolaire
             )
         ) AS "absencesAujourdHui",

         (
           SELECT COUNT(*)::int
           FROM devoir d
           JOIN classe c ON c.id = d.classe_id
           WHERE d.enseignant_id = $1
             AND d.supprime_le IS NULL
             AND c.etablissement_id = $2
             AND EXISTS (
               SELECT 1
               FROM affectation a
               WHERE a.classe_id = c.id
                 AND a.enseignant_id = $1
                 AND a.annee_scolaire = c.annee_scolaire
             )
         ) AS "devoirsActifs",

         (
           SELECT COUNT(*)::int
           FROM note n
           JOIN eleve e ON e.id = n.eleve_id
           WHERE n.enseignant_id = $1
             AND n.publiee = FALSE
             AND n.supprime_le IS NULL
             AND e.etablissement_id = $2
             AND EXISTS (
               SELECT 1
               FROM classe c
               JOIN affectation a ON a.classe_id = c.id
               WHERE c.id = e.classe_id
                 AND c.etablissement_id = $2
                 AND a.enseignant_id = $1
                 AND a.annee_scolaire = c.annee_scolaire
             )
         ) AS "evaluationsNonPubliees",

         (
           SELECT COUNT(*)::int
           FROM message_destinataire md
           WHERE md.utilisateur_id = $3
             AND md.lu = FALSE
         ) AS "messagesNonLus",

         (
           SELECT COUNT(DISTINCT i.id)::int
           FROM incident i
           JOIN incident_eleve ie ON ie.incident_id = i.id
           JOIN eleve e ON e.id = ie.eleve_id
           WHERE i.type = 'incident'
             AND i.supprime_le IS NULL
             AND e.etablissement_id = $2
             AND EXISTS (
               SELECT 1
               FROM classe c
               JOIN affectation a ON a.classe_id = c.id
               WHERE c.id = e.classe_id
                 AND c.etablissement_id = $2
                 AND a.enseignant_id = $1
                 AND a.annee_scolaire = c.annee_scolaire
             )
         ) AS "incidentsActifs"`,
      [
        req.enseignant.id,
        req.enseignant.etablissement_id,
        req.user.id
      ]
    );

    return res.status(200).json({
      dashboard: result.rows[0]
    });
  } catch (err) {
    logger.error('Erreur tableau de bord enseignant :', {
      error: err.message,
      code: err.code
    });

    return repondreErreurServeur(res, err, 'Erreur lors de la récupération du tableau de bord');
  }
});

// ======================================================
// STATISTIQUES DE L'ENSEIGNANT
// ======================================================

// GET /api/enseignant/statistiques
// Consulte les moyennes et l'assiduité de ses classes.
router.get('/statistiques', ...protection, async (req, res) => {
  try {
    const enseignantId = req.enseignant.id;
    const etablissementId = req.enseignant.etablissement_id;

    // 1. Moyennes par matière et par période
    const moyennesParPeriode = await pool.query(
      `SELECT
         m.libelle AS matiere,
         p.nom AS periode,
         ROUND(
           (
             SUM((n.valeur / n.bareme) * 20 * n.coefficient)
             / NULLIF(SUM(n.coefficient), 0)
           )::numeric,
           2
         ) AS moyenne,
         COUNT(n.id)::int AS "nombreNotes"
       FROM note n
       JOIN eleve e ON e.id = n.eleve_id
       JOIN classe c ON c.id = e.classe_id
       JOIN matiere m ON m.id = n.matiere_id
       JOIN periode p ON p.id = n.periode_id
       WHERE n.enseignant_id = $1
         AND n.publiee = TRUE
         AND n.supprime_le IS NULL
         AND n.statut = 'normale'
         AND n.valeur IS NOT NULL
         AND n.bareme > 0
         AND n.coefficient > 0
         AND e.etablissement_id = $2
         AND e.statut = 'actif'
         AND EXISTS (
           SELECT 1
           FROM affectation a
           WHERE a.enseignant_id = $1
             AND a.classe_id = c.id
             AND a.matiere_id = n.matiere_id
             AND a.annee_scolaire = c.annee_scolaire
         )
       GROUP BY m.id, m.libelle, p.id, p.nom, p.debut
       ORDER BY p.debut, m.libelle`,
      [enseignantId, etablissementId]
    );

    // 2. Moyennes individuelles par élève, matière et période
    const moyennesParEleve = await pool.query(
      `SELECT
         e.id AS eleve_id,
         e.nom,
         e.prenom,
         m.libelle AS matiere,
         p.nom AS periode,
         ROUND(
           (
             SUM((n.valeur / n.bareme) * 20 * n.coefficient)
             / NULLIF(SUM(n.coefficient), 0)
           )::numeric,
           2
         ) AS moyenne,
         COUNT(n.id)::int AS "nombreNotes"
       FROM note n
       JOIN eleve e ON e.id = n.eleve_id
       JOIN classe c ON c.id = e.classe_id
       JOIN matiere m ON m.id = n.matiere_id
       JOIN periode p ON p.id = n.periode_id
       WHERE n.enseignant_id = $1
         AND n.publiee = TRUE
         AND n.supprime_le IS NULL
         AND n.statut = 'normale'
         AND n.valeur IS NOT NULL
         AND n.bareme > 0
         AND n.coefficient > 0
         AND e.etablissement_id = $2
         AND e.statut = 'actif'
         AND EXISTS (
           SELECT 1
           FROM affectation a
           WHERE a.enseignant_id = $1
             AND a.classe_id = c.id
             AND a.matiere_id = n.matiere_id
             AND a.annee_scolaire = c.annee_scolaire
         )
       GROUP BY
         e.id, e.nom, e.prenom,
         m.id, m.libelle,
         p.id, p.nom, p.debut
       ORDER BY e.nom, e.prenom, p.debut, m.libelle`,
      [enseignantId, etablissementId]
    );

    // 3. Absences et retards par élève
    const assiduiteParEleve = await pool.query(
      `SELECT
         e.id AS eleve_id,
         e.nom,
         e.prenom,
         COUNT(a.id) FILTER (
           WHERE a.type = 'absence'
         )::int AS absences,
         COUNT(a.id) FILTER (
           WHERE a.type = 'retard'
         )::int AS retards
       FROM eleve e
       JOIN classe c ON c.id = e.classe_id
       LEFT JOIN absence a
         ON a.eleve_id = e.id
        AND a.enseignant_id = $1
        AND a.supprime_le IS NULL
       WHERE e.etablissement_id = $2
         AND e.statut = 'actif'
         AND EXISTS (
           SELECT 1
           FROM affectation af
           WHERE af.enseignant_id = $1
             AND af.classe_id = c.id
             AND af.annee_scolaire = c.annee_scolaire
         )
       GROUP BY e.id, e.nom, e.prenom
       ORDER BY e.nom, e.prenom`,
      [enseignantId, etablissementId]
    );

    return res.status(200).json({
      statistiques: {
        moyennesParPeriode: moyennesParPeriode.rows,
        moyennesParEleve: moyennesParEleve.rows,
        assiduiteParEleve: assiduiteParEleve.rows
      }
    });
  } catch (err) {
    logger.error('Erreur statistiques enseignant :', {
      error: err.message,
      code: err.code
    });

    return repondreErreurServeur(res, err, 'Erreur lors de la récupération des statistiques');
  }
});
// GET /api/enseignant/periodes
router.get('/periodes', ...protection, async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT
         id,
         nom,
         to_char(debut, 'YYYY-MM-DD') AS debut,
         to_char(fin, 'YYYY-MM-DD') AS fin,
         verrouillee
       FROM periode
       WHERE etablissement_id = $1
       ORDER BY periode.debut`,
      [req.enseignant.etablissement_id]
    );

    return res.status(200).json({ periodes: result.rows });
  } catch (err) {
    logger.error('Erreur consultation périodes :', {
      error: err.message,
      code: err.code
    });
    return repondreErreurServeur(res, err, 'Erreur lors de la récupération des périodes');
  }
});

// GET /api/enseignant/messages/contacts
// Parents autorisés des élèves des classes de l'enseignant.
router.get('/messages/contacts', ...protection, async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT DISTINCT
         u.id AS utilisateur_id,
         p.nom,
         p.prenom
       FROM parent p
       JOIN utilisateur u ON u.id = p.utilisateur_id
       JOIN parent_eleve pe ON pe.parent_id = p.id
       JOIN eleve e ON e.id = pe.eleve_id
       JOIN classe c ON c.id = e.classe_id
       JOIN affectation a
         ON a.classe_id = c.id
        AND a.annee_scolaire = c.annee_scolaire
       WHERE a.enseignant_id = $1
         AND c.etablissement_id = $2
         AND e.etablissement_id = $2
         AND u.etablissement_id = $2
         AND e.statut = 'actif'
         AND u.actif = TRUE
         AND pe.droit_messages = TRUE
       ORDER BY p.nom, p.prenom`,
      [req.enseignant.id, req.enseignant.etablissement_id]
    );

    return res.status(200).json({ contacts: result.rows });
  } catch (err) {
    logger.error('Erreur consultation contacts :', {
      error: err.message,
      code: err.code
    });
    return repondreErreurServeur(res, err, 'Erreur lors de la récupération des contacts');
  }
});
// GET /api/enseignant/classes/:classeId/emploi-du-temps
// Emploi du temps complet d'une classe affectée, tel que saisi par l'administration.
router.get('/classes/:classeId/emploi-du-temps', ...protection, async (req, res) => {
  const { classeId } = req.params;

  if (!/^\d+$/.test(classeId)) {
    return res.status(400).json({ error: 'Identifiant de classe invalide' });
  }

  try {
    const autorisation = await pool.query(
      `SELECT c.id
       FROM classe c
       JOIN affectation a
         ON a.classe_id = c.id
        AND a.annee_scolaire = c.annee_scolaire
       WHERE a.enseignant_id = $1
         AND c.id = $2
         AND c.etablissement_id = $3
       LIMIT 1`,
      [req.enseignant.id, Number(classeId), req.enseignant.etablissement_id]
    );

    if (autorisation.rows.length === 0) {
      return res.status(403).json({ error: 'Accès non autorisé à cette classe' });
    }

    const result = await pool.query(
      `SELECT
         s.id,
         s.jour,
         to_char(s.heure_debut, 'HH24:MI') AS debut,
         to_char(s.heure_fin, 'HH24:MI') AS fin,
         m.libelle AS matiere,
         t.prenom || ' ' || t.nom AS enseignant,
         s.salle
       FROM emploi_du_temps s
       JOIN matiere m ON m.id = s.matiere_id
       JOIN enseignant t ON t.id = s.enseignant_id
       WHERE s.classe_id = $1
       ORDER BY s.heure_debut`,
      [Number(classeId)]
    );

    return res.status(200).json({ emploiDuTemps: result.rows });
  } catch (err) {
    logger.error('Erreur emploi du temps classe :', { error: err.message, code: err.code });
    return repondreErreurServeur(res, err, 'Erreur lors de la consultation de l’emploi du temps');
  }
});

module.exports = router;
