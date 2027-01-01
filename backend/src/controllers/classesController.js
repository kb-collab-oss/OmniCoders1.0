const pool = require('../config/db');
const { texte } = require('./admin/outils');

async function listClasses(req, res, next) {
  try {
    const { rows } = await pool.query(
      `SELECT c.id, c.nom, c.niveau, c.annee_scolaire, c.enseignant_principal_id,
              COALESCE(ens.prenom || ' ' || ens.nom, '') AS "professeurPrincipal",
              (SELECT count(*)::int FROM eleve e WHERE e.classe_id = c.id AND e.statut = 'actif') AS effectif
         FROM classe c
         LEFT JOIN enseignant ens ON ens.id = c.enseignant_principal_id
        WHERE c.etablissement_id = $1
        ORDER BY c.annee_scolaire DESC, c.nom`,
      [req.user.etablissement_id]
    );
    res.json({ items: rows });
  } catch (err) {
    next(err);
  }
}


function lireClasse(body = {}) {
  const nom = texte(body.nom, 50);
  const niveau = texte(body.niveau, 50);
  const annee = texte(body.annee_scolaire);
  const principal = body.enseignant_principal_id ? Number(body.enseignant_principal_id) : null;
  if (!nom || !niveau) return { erreur: 'Le nom et le niveau sont obligatoires (50 caractères maximum).' };
  const m = /^(\d{4})-(\d{4})$/.exec(annee);
  if (!m || Number(m[2]) !== Number(m[1]) + 1) return { erreur: "L'année scolaire doit être au format 2026-2027." };
  if (principal !== null && (!Number.isInteger(principal) || principal < 1 || principal > 2147483647)) {
    return { erreur: 'Professeur principal invalide.' };
  }
  return { nom, niveau, annee, principal };
}

async function principalConnu(id, etab) {
  if (id === null) return true;
  const { rows } = await pool.query('SELECT 1 FROM enseignant WHERE id = $1 AND etablissement_id = $2', [id, etab]);
  return rows.length > 0;
}

const DOUBLON = { error: 'Cette classe existe déjà pour cette année.' };
const RETOUR = 'RETURNING id, nom, niveau, annee_scolaire, enseignant_principal_id';

async function createClass(req, res, next) {
  const c = lireClasse(req.body);
  if (c.erreur) return res.status(400).json({ error: c.erreur });
  try {
    const etab = req.user.etablissement_id;
    if (!(await principalConnu(c.principal, etab))) return res.status(400).json({ error: 'Professeur principal introuvable.' });
    const { rows } = await pool.query(
      `INSERT INTO classe (etablissement_id, nom, niveau, annee_scolaire, enseignant_principal_id)
       VALUES ($1, $2, $3, $4, $5) ${RETOUR}`,
      [etab, c.nom, c.niveau, c.annee, c.principal]
    );
    return res.status(201).json(rows[0]);
  } catch (err) {
    if (err.code === '23505') return res.status(409).json(DOUBLON);
    return next(err);
  }
}

async function updateClass(req, res, next) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1 || id > 2147483647) return res.status(400).json({ error: 'Identifiant invalide.' });
  const c = lireClasse(req.body);
  if (c.erreur) return res.status(400).json({ error: c.erreur });
  try {
    const etab = req.user.etablissement_id;
    if (!(await principalConnu(c.principal, etab))) return res.status(400).json({ error: 'Professeur principal introuvable.' });
    const { rows } = await pool.query(
      `UPDATE classe SET nom = $1, niveau = $2, annee_scolaire = $3, enseignant_principal_id = $4
        WHERE id = $5 AND etablissement_id = $6 ${RETOUR}`,
      [c.nom, c.niveau, c.annee, c.principal, id, etab]
    );
    if (!rows.length) return res.status(404).json({ error: 'Classe introuvable.' });
    return res.json(rows[0]);
  } catch (err) {
    if (err.code === '23505') return res.status(409).json(DOUBLON);
    return next(err);
  }
}

module.exports = { listClasses, createClass, updateClass };
