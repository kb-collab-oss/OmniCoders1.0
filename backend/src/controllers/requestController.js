const pool = require('../config/db');
const bcrypt = require('bcrypt');

async function getRequests(req, res) {
  try {
    const result = await pool.query(
      `SELECT id, nom, prenom, email, role_demande, statut, cree_le
       FROM demande_compte
       ORDER BY cree_le DESC`
    );
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
}

async function approveRequest(req, res) {
  const { id } = req.params;
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const demande = await client.query(
      'SELECT * FROM demande_compte WHERE id = $1 AND statut = $2',
      [id, 'en_attente']
    );

    if (demande.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Demande introuvable ou déjà traitée' });
    }

    const d = demande.rows[0];
    const tempPassword = 'MotDePasseTemporaire123!';
    const hash = await bcrypt.hash(tempPassword, 10);
    
    // On récupère l'ID de l'établissement (puisqu'il est NOT NULL)
    const etabResult = await client.query('SELECT id FROM etablissement LIMIT 1');
    const etabId = etabResult.rows[0].id;

    // 1. Création du compte utilisateur
    const userResult = await client.query(
      `INSERT INTO utilisateur (etablissement_id, email, mot_de_passe_hash, role)
       VALUES ($1, $2, $3, $4) RETURNING id`,
      [etabId, d.email, hash, d.role_demande]
    );
    const userId = userResult.rows[0].id;

    // 2. Création du profil correspondant au rôle
    if (d.role_demande === 'parent') {
      await client.query(
        "INSERT INTO parent (etablissement_id, utilisateur_id, nom, prenom) VALUES ($1, $2, $3, $4)",
        [etabId, userId, d.nom, d.prenom]
      );
    } else if (d.role_demande === 'enseignant') {
      await client.query(
        "INSERT INTO enseignant (etablissement_id, utilisateur_id, nom, prenom) VALUES ($1, $2, $3, $4)",
        [etabId, userId, d.nom, d.prenom]
      );
    } else if (d.role_demande === 'eleve') {
      // Pour un élève, on a besoin d'un matricule (généré ici pour l'exemple)
      const matricule = `M-${Date.now()}`;
      await client.query(
        "INSERT INTO eleve (etablissement_id, utilisateur_id, nom, prenom, matricule) VALUES ($1, $2, $3, $4, $5)",
        [etabId, userId, d.nom, d.prenom, matricule]
      );
    }

    // 3. Mise à jour du statut de la demande
    await client.query(
      'UPDATE demande_compte SET statut = $1, traite_le = NOW() WHERE id = $2',
      ['approuvee', id]
    );

    await client.query('COMMIT');

    // On ne renvoie PAS le mot de passe en clair
    res.json({
      message: 'Demande approuvée, compte créé. Le mot de passe temporaire doit être envoyé par email.',
      id_utilisateur: userId
    });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error(err);
    res.status(500).json({ error: 'Erreur lors de l’approbation' });
  } finally {
    client.release();
  }
}

async function rejectRequest(req, res) {
  const { id } = req.params;

  try {
    const result = await pool.query(
      `UPDATE demande_compte
       SET statut = 'refusee', traite_le = NOW()
       WHERE id = $1 AND statut = 'en_attente'
       RETURNING *`,
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Demande introuvable ou déjà traitée' });
    }

    res.json({ message: 'Demande refusée', demande: result.rows[0] });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur lors du refus' });
  }
}

module.exports = { getRequests, approveRequest, rejectRequest };