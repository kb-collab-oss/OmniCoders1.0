const pool = require('../config/db');
const bcrypt = require('bcrypt');

// Lister toutes les demandes de comptes (en attente, approuvées, refusées)
async function getRequests(req, res) {
  try {
    const result = await pool.query(
      `SELECT dr.id_demande, dr.nom, dr.prenom, dr.email, dr.role_demande,
              dr.statut, dr.date_demande, dr.motif_refus
       FROM demande_compte dr
       ORDER BY dr.date_demande DESC`
    );
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
}

// Approuver une demande
async function approveRequest(req, res) {
  const { id } = req.params;
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const demande = await client.query(
      'SELECT * FROM demande_compte WHERE id_demande = $1 AND statut = $2',
      [id, 'en_attente']
    );

    if (demande.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Demande introuvable ou déjà traitée' });
    }

    const d = demande.rows[0];
    const hash = await bcrypt.hash('MotDePasseTemporaire123!', 10);

    // Créer l'utilisateur
    const userResult = await client.query(
      `INSERT INTO utilisateur (nom, prenom, email, mot_de_passe, role)
       VALUES ($1, $2, $3, $4, $5) RETURNING id_utilisateur`,
      [d.nom, d.prenom, d.email, hash, d.role_demande]
    );

    // Mettre à jour le statut de la demande
    await client.query(
      'UPDATE demande_compte SET statut = $1, date_traitement = NOW() WHERE id_demande = $2',
      ['approuvee', id]
    );

    await client.query('COMMIT');

    res.json({
      message: 'Demande approuvée, compte créé',
      id_utilisateur: userResult.rows[0].id_utilisateur,
    });
  } catch (err) {
    console.error(err);
    await client.query('ROLLBACK');
    res.status(500).json({ error: 'Erreur lors de l’approbation' });
  } finally {
    client.release();
  }
}

// Refuser une demande
async function rejectRequest(req, res) {
  const { id } = req.params;
  const { motif } = req.body;

  try {
    const result = await pool.query(
      `UPDATE demande_compte
       SET statut = 'refusee', motif_refus = $1, date_traitement = NOW()
       WHERE id_demande = $2 AND statut = 'en_attente'
       RETURNING *`,
      [motif || 'Non spécifié', id]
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