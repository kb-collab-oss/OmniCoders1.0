const pool = require('../config/db');
const bcrypt = require('bcrypt');
const crypto = require('crypto');
const logger = require('../config/logger');
const { validerDemande } = require('../utils/demandeValidation');
const { emailAccepte } = require('../utils/emailDomaine');

const ROLES_DEMANDE = ['eleve', 'parent', 'enseignant', 'administration'];
const STATUTS_VALIDES = ['en_attente', 'approuvee', 'refusee'];

function validatePassword(pwd) {
  return (
    typeof pwd === 'string' &&
    pwd.length >= 8 &&
    pwd.length <= 128 &&
    /[a-zA-Z]/.test(pwd) &&
    /[0-9]/.test(pwd)
  );
}

// ---------- Création publique d'une demande ----------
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

  try {
    if (
      !etablissement_code ||
      !nom ||
      !prenom ||
      !email ||
      !role_demande
    ) {
      return res.status(400).json({
        error: 'Champs requis : etablissement_code, nom, prenom, email, role_demande',
      });
    }

    if (!ROLES_DEMANDE.includes(role_demande)) {
      return res.status(400).json({
        error: 'role_demande invalide',
      });
    }

    if (typeof email !== 'string' || !email.includes('@')) {
      return res.status(400).json({
        error: 'Email invalide',
      });
    }

    const emailNormalise = email.trim().toLowerCase();

    if (!(await emailAccepte(emailNormalise))) {
      return res.status(400).json({
        error: 'Email invalide ou domaine inexistant',
      });
    }

    if (
      photo_url !== undefined &&
      photo_url !== null &&
      typeof photo_url !== 'string'
    ) {
      return res.status(400).json({
        error: 'URL photo invalide',
      });
    }

    if (!validatePassword(password)) {
      return res.status(400).json({
        error: 'Mot de passe invalide ou manquant (8+ caractères, 1 lettre, 1 chiffre)',
      });
    }

    // Validation de la date, de l'âge, du téléphone et des spécialités.
    const regles = validerDemande({
      role_demande,
      date_naissance,
      telephone,
      specialites,
    });

    if (regles.error) {
      return res.status(400).json({
        error: regles.error,
      });
    }

    const motDePasseHash = await bcrypt.hash(password, 10);

    const etabRes = await pool.query(
      'SELECT id FROM etablissement WHERE code = $1',
      [etablissement_code]
    );

    if (etabRes.rows.length === 0) {
      return res.status(404).json({
        error: 'Établissement introuvable',
      });
    }

    const etabId = etabRes.rows[0].id;

    const existingUser = await pool.query(
      'SELECT 1 FROM utilisateur WHERE email = $1',
      [emailNormalise]
    );

    if (existingUser.rows.length > 0) {
      return res.status(409).json({
        error: 'Un compte avec cet email existe déjà',
      });
    }

    const existingPending = await pool.query(
      `SELECT 1
       FROM demande_compte
       WHERE email = $1 AND statut = 'en_attente'`,
      [emailNormalise]
    );

    if (existingPending.rows.length > 0) {
      return res.status(409).json({
        error: 'Une demande en attente existe déjà pour cet email',
      });
    }

    const result = await pool.query(
      `INSERT INTO demande_compte (
        etablissement_id,
        nom,
        prenom,
        email,
        role_demande,
        date_naissance,
        telephone,
        specialites,
        photo_url,
        mot_de_passe_hash
      )
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
      RETURNING id, nom, prenom, email, role_demande, statut, cree_le`,
      [
        etabId,
        nom,
        prenom,
        emailNormalise,
        role_demande,
        regles.valeurs.date_naissance,
        regles.valeurs.telephone,
        regles.valeurs.specialites,
        photo_url || null,
        motDePasseHash,
      ]
    );

    return res.status(201).json({
      message: 'Demande enregistrée. Un administrateur va la traiter.',
      request: result.rows[0],
    });
  } catch (err) {
    logger.error('createRequest', {
      error: err.message,
    });

    return res.status(500).json({
      error: 'Erreur serveur',
    });
  }
}

// ---------- Liste des demandes ----------
async function getRequests(req, res) {
  try {
    const isSuperAdmin = req.user.role === 'super_admin';
    const { statut } = req.query;

    if (statut && !STATUTS_VALIDES.includes(statut)) {
      return res.status(400).json({
        error: 'Statut invalide (en_attente|approuvee|refusee)',
      });
    }

    let query = `
      SELECT
        d.id,
        d.etablissement_id,
        d.nom,
        d.prenom,
        d.email,
        d.role_demande,
        d.statut,
        d.cree_le,
        d.traite_par,
        d.traite_le,
        d.motif_refus,
        d.date_naissance,
        d.telephone,
        d.specialites,
        d.photo_url,
        u.email AS traite_par_email
      FROM demande_compte d
      LEFT JOIN utilisateur u ON u.id = d.traite_par
    `;

    const conditions = [];
    const params = [];

    if (!isSuperAdmin) {
      params.push(req.user.etablissement_id);
      conditions.push(`d.etablissement_id = $${params.length}`);
    }

    if (statut) {
      params.push(statut);
      conditions.push(`d.statut = $${params.length}`);
    }

    if (conditions.length) {
      query += ' WHERE ' + conditions.join(' AND ');
    }

    query += ' ORDER BY d.cree_le DESC';

    const { rows } = await pool.query(query, params);

    return res.json(rows);
  } catch (err) {
    logger.error('getRequests', {
      error: err.message,
    });

    return res.status(500).json({
      error: 'Erreur serveur',
    });
  }
}

// ---------- Approbation ----------
async function approveRequest(req, res) {
  const id = Number(req.params.id);

  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({
      error: 'ID invalide',
    });
  }

  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const isSuperAdmin = req.user.role === 'super_admin';

    const params = [id];

    let sql = `
      SELECT *
      FROM demande_compte
      WHERE id = $1
    `;

    if (!isSuperAdmin) {
      params.push(req.user.etablissement_id);
      sql += ' AND etablissement_id = $2';
    }

    sql += ' FOR UPDATE';

    const { rows } = await client.query(sql, params);

    if (!rows.length) {
      await client.query('ROLLBACK');

      return res.status(404).json({
        error: 'Demande introuvable',
      });
    }

    const demande = rows[0];
    const etabId = demande.etablissement_id;

    if (demande.statut !== 'en_attente') {
      await client.query('ROLLBACK');

      return res.status(409).json({
        error: `Demande déjà traitée (statut: ${demande.statut})`,
      });
    }

    const existing = await client.query(
      'SELECT 1 FROM utilisateur WHERE email = $1',
      [demande.email]
    );

    if (existing.rows.length > 0) {
      await client.query('ROLLBACK');

      return res.status(409).json({
        error: 'Un compte avec cet email existe déjà',
      });
    }

    let hashToUse;
    let motDePasseTemporaire = null;

    if (demande.mot_de_passe_hash) {
      hashToUse = demande.mot_de_passe_hash;
    } else {
      motDePasseTemporaire =
        'Temp-' + crypto.randomBytes(6).toString('hex') + '!';

      hashToUse = await bcrypt.hash(motDePasseTemporaire, 10);
    }

    const userRes = await client.query(
      `INSERT INTO utilisateur (
        etablissement_id,
        email,
        mot_de_passe_hash,
        role,
        actif
      )
      VALUES ($1, $2, $3, $4, TRUE)
      RETURNING id`,
      [
        etabId,
        demande.email,
        hashToUse,
        demande.role_demande,
      ]
    );

    const userId = userRes.rows[0].id;

    // Création du profil parent.
    if (demande.role_demande === 'parent') {
      await client.query(
        `INSERT INTO parent (
          etablissement_id,
          utilisateur_id,
          nom,
          prenom,
          telephone,
          date_naissance
        )
        VALUES ($1, $2, $3, $4, $5, $6)`,
        [
          etabId,
          userId,
          demande.nom,
          demande.prenom,
          demande.telephone,
          demande.date_naissance,
        ]
      );
    }

    // Création du profil enseignant.
    else if (demande.role_demande === 'enseignant') {
      await client.query(
        `INSERT INTO enseignant (
          etablissement_id,
          utilisateur_id,
          nom,
          prenom,
          specialites,
          date_naissance,
          telephone,
          photo_url
        )
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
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
    }

    // Création du profil élève.
    else if (demande.role_demande === 'eleve') {
      const matricule = 'M-AUTO-' + Date.now();

      await client.query(
        `INSERT INTO eleve (
          etablissement_id,
          utilisateur_id,
          nom,
          prenom,
          matricule,
          date_naissance,
          telephone
        )
        VALUES ($1,$2,$3,$4,$5,$6,$7)`,
        [
          etabId,
          userId,
          demande.nom,
          demande.prenom,
          matricule,
          demande.date_naissance,
          demande.telephone,
        ]
      );
    }

    // Administration : aucun profil supplémentaire prévu ici.

    await client.query(
      `UPDATE demande_compte
       SET statut = 'approuvee',
           traite_par = $1,
           traite_le = now(),
           motif_refus = NULL
       WHERE id = $2`,
      [req.user.id, id]
    );

    await client.query('COMMIT');

    return res.json({
      message: 'Demande approuvée',
      utilisateur_id: userId,
      email: demande.email,
      role: demande.role_demande,
      mot_de_passe_temporaire: motDePasseTemporaire,
    });
  } catch (err) {
    await client.query('ROLLBACK');

    logger.error('approveRequest', {
      error: err.message,
    });

    return res.status(500).json({
      error: 'Erreur serveur',
    });
  } finally {
    client.release();
  }
}

// ---------- Refus ----------
async function rejectRequest(req, res) {
  const id = Number(req.params.id);

  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({
      error: 'ID invalide',
    });
  }

  const motif =
    req.body && typeof req.body.motif === 'string'
      ? req.body.motif
      : null;

  try {
    const isSuperAdmin = req.user.role === 'super_admin';

    const params = [req.user.id, motif, id];

    let sql = `
      UPDATE demande_compte
      SET statut = 'refusee',
          traite_par = $1,
          traite_le = now(),
          motif_refus = $2
      WHERE id = $3 AND statut = 'en_attente'
    `;

    if (!isSuperAdmin) {
      params.push(req.user.etablissement_id);
      sql += ` AND etablissement_id = $${params.length}`;
    }

    sql += `
      RETURNING id, email, statut, motif_refus, traite_le
    `;

    const result = await pool.query(sql, params);

    if (!result.rows.length) {
      const checkParams = [id];

      let checkSql = `
        SELECT statut
        FROM demande_compte
        WHERE id = $1
      `;

      if (!isSuperAdmin) {
        checkParams.push(req.user.etablissement_id);
        checkSql += ' AND etablissement_id = $2';
      }

      const check = await pool.query(checkSql, checkParams);

      if (!check.rows.length) {
        return res.status(404).json({
          error: 'Demande introuvable',
        });
      }

      return res.status(409).json({
        error: `Demande déjà traitée (statut: ${check.rows[0].statut})`,
      });
    }

    return res.json({
      message: 'Demande refusée',
      request: result.rows[0],
    });
  } catch (err) {
    logger.error('rejectRequest', {
      error: err.message,
    });

    return res.status(500).json({
      error: 'Erreur serveur',
    });
  }
}

module.exports = {
  createRequest,
  getRequests,
  approveRequest,
  rejectRequest,
};