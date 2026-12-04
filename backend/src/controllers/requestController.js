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
    const hash = await bcrypt.hash('MotDePasseTemporaire123!', 10);

    // Nouveau schéma : etablissement_id, mot_de_passe_hash
    const userResult = await client.query(
      `INSERT INTO utilisateur (etablissement_id, email, mot_de_passe_hash, role)
       VALUES ((SELECT id FROM etablissement LIMIT 1), $1, $2, $3) RETURNING id`,
      [d.email, hash, d.role_demande]
    );

    await client.query(
      'UPDATE demande_compte SET statut = $1, traite_le = NOW() WHERE id = $2',
      ['approuvee', id]
    );

    await client.query('COMMIT');

    res.json({
      message: 'Demande approuvée, compte créé',
      id_utilisateur: userResult.rows[0].id,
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
  const { motif } = req.body;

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