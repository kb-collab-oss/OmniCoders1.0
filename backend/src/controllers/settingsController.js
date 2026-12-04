const pool = require('../config/db');

async function getSettings(req, res) {
  try {
    const result = await pool.query(
      'SELECT cle, valeur FROM parametre_etablissement ORDER BY cle'
    );
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
}

async function updateSettings(req, res) {
  const { parametres } = req.body;

  if (!parametres || typeof parametres !== 'object') {
    return res.status(400).json({ error: 'Format de paramètres invalide' });
  }

  const client = await pool.connect();

  try {
    await client.query('BEGIN');
    const etabId = (await client.query('SELECT id FROM etablissement LIMIT 1')).rows[0].id;

    for (const [cle, valeur] of Object.entries(parametres)) {
      await client.query(
        `INSERT INTO parametre_etablissement (etablissement_id, cle, valeur)
         VALUES ($1, $2, $3)
         ON CONFLICT (etablissement_id, cle) DO UPDATE
         SET valeur = EXCLUDED.valeur`,
        [etabId, cle, valeur]
      );
    }

    await client.query('COMMIT');
    res.json({ message: 'Paramètres mis à jour' });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error(err);
    res.status(500).json({ error: 'Erreur lors de la mise à jour' });
  } finally {
    client.release();
  }
}

module.exports = { getSettings, updateSettings };