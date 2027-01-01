const pool = require('../config/db');
const crypto = require('crypto');
const logger = require('../config/logger');

function generateCode(nom) {
  const slug = nom
    .toUpperCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 6) || 'ETAB';
  const year = new Date().getFullYear();
  const suffix = crypto.randomBytes(2).toString('hex').toUpperCase();
  return `${slug}-${year}-${suffix}`;
}

async function createEtablissement(req, res) {
  const { nom, adresse, annee_active } = req.body || {};

  if (typeof nom !== 'string' || !nom.trim()) {
    return res.status(400).json({ error: "Le nom de l'établissement est requis" });
  }
  if (nom.trim().length > 200) {
    return res.status(400).json({ error: 'Le nom ne doit pas dépasser 200 caractères' });
  }

  try {
    let code = null;
    for (let i = 0; i < 5; i++) {
      const candidate = generateCode(nom.trim());
      const exists = await pool.query('SELECT 1 FROM etablissement WHERE code = $1', [candidate]);
      if (exists.rows.length === 0) {
        code = candidate;
        break;
      }
    }
    if (!code) {
      return res.status(500).json({ error: 'Impossible de générer un code unique' });
    }

    const result = await pool.query(
      `INSERT INTO etablissement (nom, code, adresse, annee_active)
       VALUES ($1, $2, $3, $4)
       RETURNING id, nom, code, adresse, annee_active`,
      [nom.trim(), code, adresse || null, annee_active || `${new Date().getFullYear()}-${new Date().getFullYear() + 1}`]
    );

    res.status(201).json({
      message: 'Établissement créé',
      etablissement: result.rows[0],
    });
  } catch (err) {
    logger.error('createEtablissement', { error: err.message });
    res.status(500).json({ error: 'Erreur serveur' });
  }
}

// Public — vérifier qu'un code existe (utilisé par RequestAccount.jsx)
async function getEtablissementByCode(req, res) {
  const { code } = req.params;
  if (!code || typeof code !== 'string') {
    return res.status(400).json({ error: 'Code requis' });
  }
  try {
    const { rows } = await pool.query(
      'SELECT nom FROM etablissement WHERE code = $1',
      [code]
    );
    if (rows.length === 0) {
      return res.status(404).json({ error: 'Code établissement invalide' });
    }
    res.json({ nom: rows[0].nom });
  } catch (err) {
    logger.error('getEtablissementByCode', { error: err.message });
    res.status(500).json({ error: 'Erreur serveur' });
  }
}

async function listEtablissements(req, res) {
  try {
    const { rows } = await pool.query(
      'SELECT id, nom, code, adresse, annee_active FROM etablissement ORDER BY nom'
    );
    res.json(rows);
  } catch (err) {
    logger.error('listEtablissements', { error: err.message });
    res.status(500).json({ error: 'Erreur serveur' });
  }
}

async function listEtablissementsPublic(req, res) {
  try {
    const { rows } = await pool.query(
      'SELECT code, nom FROM etablissement ORDER BY nom'
    );
    res.json(rows);
  } catch (err) {
    logger.error('listEtablissementsPublic', { error: err.message });
    res.status(500).json({ error: 'Erreur serveur' });
  }
}

module.exports = { createEtablissement, getEtablissementByCode, listEtablissements, listEtablissementsPublic };