const pool = require('../config/db');
const bcrypt = require('bcrypt');
const crypto = require('crypto');
const logger = require('../config/logger');

const ROLES_DEMANDE = ['eleve', 'parent', 'enseignant', 'administration'];
const STATUTS_VALIDES = ['en_attente', 'approuvee', 'refusee'];

function validatePassword(pwd) {
  if (typeof pwd !== 'string') return false;
  if (pwd.length < 8 || pwd.length > 128) return false;
  if (!/[a-zA-Z]/.test(pwd)) return false;
  if (!/[0-9]/.test(pwd)) return false;
  return true;
}

function isValidDate(str) {
  if (typeof str !== 'string') return false;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(str)) return false;
  const d = new Date(`${str}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return false;
  return d.toISOString().slice(0, 10) === str;
}

// ---------- Route publique ----------
async function createRequest(req, res) {
  const {
    etablissement_code,
    nom,
    prenom,
    email,
    role_demande,
    date_naissance,
    telephone,
    specialites,
    photo_url,
    password,
  } = req.body || {};

  if (!etablissement_code || !nom || !prenom || !email || !role_demande) {
    return res.status(400).json({
      error: 'Champs requis : etablissement_code, nom, prenom, email, role_demande',
    });
  }
  if (!ROLES_DEMANDE.includes(role_demande)) {
    return res.status(400).json({ error: 'role_demande invalide' });
  }
  if (typeof email !== 'string' || !email.includes('@')) {
    return res.status(400).json({ error: 'Email invalide' });
  }

  // Validation des champs optionnels enseignant
  if (date_naissance !== undefined && date_naissance !== null && date_naissance !== '') {
    if (!isValidDate(date_naissance)) {
      return res.status(400).json({ error: 'Date de naissance invalide (YYYY-MM-DD)' });
    }
  }
  if (telephone !== undefined && telephone !== null && typeof telephone !== 'string') {
    return res.status(400).json({ error: 'Téléphone invalide' });
  }
  if (specialites !== undefined && specialites !== null && typeof specialites !== 'string') {
    return res.status(400).json({ error: 'Spécialités invalides' });
  }
  if (photo_url !== undefined && photo_url !== null && typeof photo_url !== 'string') {
    return res.status(400).json({ error: 'URL photo invalide' });
  }

  // Mot de passe optionnel (si fourni, validé et hashé)
  let motDePasseHash = null;
  if (password !== undefined && password !== null && password !== '') {
    if (!validatePassword(password)) {
      return res.status(400).json({
        error: 'Mot de passe invalide (8+ caractères, 1 lettre, 1 chiffre)',
      });
    }
    motDePasseHash = await bcrypt.hash(password, 10);
  }

  try {
    const etabRes = await pool.query(
      'SELECT id FROM etablissement WHERE code = $1',
      [etablissement_code]
    );
    if (etabRes.rows.length === 0) {
      return res.status(404).json({ error: 'Établissement introuvable' });
    }
    const etabId = etabRes.rows[0].id;

    const existingUser = await pool.query(
      'SELECT 1 FROM utilisateur WHERE email = $1',
      [email]
    );
    if (existingUser.rows.length > 0) {
      return res.status(409).json({ error: 'Un compte avec cet email existe déjà' });
    }

    const existingPending = await pool.query(
      "SELECT 1 FROM demande_compte WHERE email = $1 AND statut = 'en_attente'",
      [email]
    );
    if (existingPending.rows.length > 0) {
      return res.status(409).json({ error: 'Une demande en attente existe déjà pour cet email' });
    }

    const result = await pool.query(
      `INSERT INTO demande_compte (
         etablissement_id, nom, prenom, email, role_demande,
         date_naissance, telephone, specialites, photo_url, mot_de_passe_hash
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       RETURNING id, nom, prenom, email, role_demande, statut, cree_le`,
      [
        etabId,
        nom,
        prenom,
        email,
        role_demande,
        date_naissance || null,
        telephone || null,
        specialites || null,
        photo_url || null,
        motDePasseHash,
      ]
    );

    res.status(201).json({
      message: 'Demande enregistrée. Un administrateur va la traiter.',
      request: result.rows[0],
    });
  } catch (err) {
    logger.error('createRequest', { error: err.message });
    res.status(500).json({ error: 'Erreur serveur' });
  }
}

// ---------- Super admin / Administration ----------
async function getRequests(req, res) {
  try {
    const etabId = req.user.etablissement_id;
    const { statut } = req.query;

    const params = [etabId];
    let query = `
      SELECT d.id, d.etablissement_id, d.nom, d.prenom, d.email, d.role_demande,
             d.statut, d.cree_le, d.traite_par, d.traite_le, d.motif_refus,
             d.date_naissance, d.telephone, d.specialites, d.photo_url,
             u.email AS traite_par_email
      FROM demande_compte d
      LEFT JOIN utilisateur u ON u.id = d.traite_par
      WHERE d.etablissement_id = $1
    `;

    if (statut) {
      if (!STATUTS_VALIDES.includes(statut)) {
        return res.status(400).json({ error: 'Statut invalide (en_attente|approuvee|refusee)' });
      }
      query += ' AND d.statut = $2';
      params.push(statut);
    }
    query += ' ORDER BY d.cree_le DESC';

    const { rows } = await pool.query(query, params);
    res.json(rows);
  } catch (err) {
    logger.error('getRequests', { error: err.message });
    res.status(500).json({ error: 'Erreur serveur' });
  }
}

async function approveRequest(req, res) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: 'ID invalide' });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const etabId = req.user.etablissement_id;

    const { rows } = await client.query(
      'SELECT * FROM demande_compte WHERE id = $1 AND etablissement_id = $2 FOR UPDATE',
      [id, etabId]
    );
    if (rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Demande introuvable' });
    }
    const demande = rows[0];
    if (demande.statut !== 'en_attente') {
      await client.query('ROLLBACK');
      return res.status(409).json({ error: `Demande déjà traitée (statut: ${demande.statut})` });
    }

    const existing = await client.query(
      'SELECT 1 FROM utilisateur WHERE email = $1',
      [demande.email]
    );
    if (existing.rows.length > 0) {
      await client.query('ROLLBACK');
      return res.status(409).json({ error: 'Un compte avec cet email existe déjà' });
    }

    // 🔒 Mot de passe : si l'utilisateur en a fourni un → on l'utilise.
    //    Sinon → comportement historique (génération d'un mot de passe temporaire).
    let hashToUse;
    let motDePasseTemporaire = null;
    if (demande.mot_de_passe_hash) {
      hashToUse = demande.mot_de_passe_hash;
    } else {
      motDePasseTemporaire = 'Temp-' + crypto.randomBytes(6).toString('hex') + '!';
      hashToUse = await bcrypt.hash(motDePasseTemporaire, 10);
    }

    const userRes = await client.query(
      `INSERT INTO utilisateur (etablissement_id, email, mot_de_passe_hash, role, actif)
       VALUES ($1, $2, $3, $4, TRUE)
       RETURNING id`,
      [etabId, demande.email, hashToUse, demande.role_demande]
    );
    const userId = userRes.rows[0].id;

    // Créer le profil correspondant
    if (demande.role_demande === 'parent') {
      await client.query(
        'INSERT INTO parent (etablissement_id, utilisateur_id, nom, prenom) VALUES ($1, $2, $3, $4)',
        [etabId, userId, demande.nom, demande.prenom]
      );
    } else if (demande.role_demande === 'enseignant') {
      await client.query(
        `INSERT INTO enseignant
           (etablissement_id, utilisateur_id, nom, prenom,
            specialites, date_naissance, telephone, photo_url)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [
          etabId,
          userId,
          demande.nom,
          demande.prenom,
          demande.specialites,
          demande.date_naissance,
          demande.telephone,
          demande.photo_url,
        ]
      );
    } else if (demande.role_demande === 'eleve') {
      const matricule = 'M-AUTO-' + Date.now();
      await client.query(
        `INSERT INTO eleve (etablissement_id, utilisateur_id, nom, prenom, matricule, date_naissance)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [etabId, userId, demande.nom, demande.prenom, matricule, demande.date_naissance]
      );
    }

    await client.query(
      `UPDATE demande_compte
       SET statut = 'approuvee', traite_par = $1, traite_le = now(), motif_refus = NULL
       WHERE id = $2`,
      [req.user.id, id]
    );

    await client.query('COMMIT');

    res.json({
      message: 'Demande approuvée',
      utilisateur_id: userId,
      email: demande.email,
      role: demande.role_demande,
      // null si l'utilisateur a choisi son mot de passe à l'inscription
      mot_de_passe_temporaire: motDePasseTemporaire,
    });
  } catch (err) {
    await client.query('ROLLBACK');
    logger.error('approveRequest', { error: err.message });
    res.status(500).json({ error: 'Erreur serveur' });
  } finally {
    client.release();
  }
}

async function rejectRequest(req, res) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: 'ID invalide' });
  }
  const motif = (req.body && typeof req.body.motif === 'string') ? req.body.motif : null;

  try {
    const etabId = req.user.etablissement_id;
    const result = await pool.query(
      `UPDATE demande_compte
       SET statut = 'refusee', traite_par = $1, traite_le = now(), motif_refus = $2
       WHERE id = $3 AND etablissement_id = $4 AND statut = 'en_attente'
       RETURNING id, email, statut, motif_refus, traite_le`,
      [req.user.id, motif, id, etabId]
    );

    if (result.rows.length === 0) {
      const check = await pool.query(
        'SELECT statut FROM demande_compte WHERE id = $1 AND etablissement_id = $2',
        [id, etabId]
      );
      if (check.rows.length === 0) {
        return res.status(404).json({ error: 'Demande introuvable' });
      }
      return res.status(409).json({
        error: `Demande déjà traitée (statut: ${check.rows[0].statut})`,
      });
    }

    res.json({ message: 'Demande refusée', request: result.rows[0] });
  } catch (err) {
    logger.error('rejectRequest', { error: err.message });
    res.status(500).json({ error: 'Erreur serveur' });
  }
}

module.exports = { createRequest, getRequests, approveRequest, rejectRequest };