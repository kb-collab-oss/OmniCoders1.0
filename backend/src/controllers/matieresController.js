const pool = require('../config/db');

const COLONNES = 'id, libelle, coefficient::float8 AS coefficient, niveau';

function lireMatiere(body = {}) {
  const libelle = typeof body.libelle === 'string' ? body.libelle.trim() : '';
  const niveau = typeof body.niveau === 'string' && body.niveau.trim() ? body.niveau.trim() : null;
  const coefficient = Number(body.coefficient ?? 1);
  if (!libelle || libelle.length > 100) return { erreur: 'Le libellé est obligatoire (100 caractères maximum).' };
  if (!(coefficient >= 0.01 && coefficient <= 99.99)) return { erreur: 'Le coefficient doit être compris entre 0,01 et 99,99.' };
  return { libelle, coefficient, niveau };
}

// La contrainte UNIQUE ne bloque pas les doublons quand niveau est NULL : on vérifie ici.
async function existe(etablissementId, { libelle, niveau }, saufId = 0) {
  const { rows } = await pool.query(
    `SELECT 1 FROM matiere
      WHERE etablissement_id = $1 AND lower(libelle) = lower($2)
        AND niveau IS NOT DISTINCT FROM $3 AND id <> $4`,
    [etablissementId, libelle, niveau, saufId]
  );
  return rows.length > 0;
}

const DOUBLON = { error: 'Cette matière existe déjà pour ce niveau.' };

async function listMatieres(req, res, next) {
  try {
    const { rows } = await pool.query(
      `SELECT ${COLONNES} FROM matiere WHERE etablissement_id = $1 ORDER BY libelle, niveau`,
      [req.user.etablissement_id]
    );
    res.json({ items: rows });
  } catch (err) {
    next(err);
  }
}

async function createMatiere(req, res, next) {
  const m = lireMatiere(req.body);
  if (m.erreur) return res.status(400).json({ error: m.erreur });
  try {
    const etab = req.user.etablissement_id;
    if (await existe(etab, m)) return res.status(409).json(DOUBLON);
    const { rows } = await pool.query(
      `INSERT INTO matiere (etablissement_id, libelle, coefficient, niveau)
       VALUES ($1, $2, $3, $4) RETURNING ${COLONNES}`,
      [etab, m.libelle, m.coefficient, m.niveau]
    );
    return res.status(201).json(rows[0]);
  } catch (err) {
    if (err.code === '23505') return res.status(409).json(DOUBLON);
    return next(err);
  }
}

async function updateMatiere(req, res, next) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1 || id > 2147483647) return res.status(400).json({ error: 'Identifiant invalide.' });
  const m = lireMatiere(req.body);
  if (m.erreur) return res.status(400).json({ error: m.erreur });
  try {
    const etab = req.user.etablissement_id;
    if (await existe(etab, m, id)) return res.status(409).json(DOUBLON);
    const { rows } = await pool.query(
      `UPDATE matiere SET libelle = $1, coefficient = $2, niveau = $3
        WHERE id = $4 AND etablissement_id = $5 RETURNING ${COLONNES}`,
      [m.libelle, m.coefficient, m.niveau, id, etab]
    );
    if (!rows.length) return res.status(404).json({ error: 'Matière introuvable.' });
    return res.json(rows[0]);
  } catch (err) {
    if (err.code === '23505') return res.status(409).json(DOUBLON);
    return next(err);
  }
}

module.exports = { listMatieres, createMatiere, updateMatiere };
