const pool = require('../config/db');

async function getSettings(req, res) {
  try {
    // On récupère l'ID de l'établissement (on prend le premier car il n'y en a qu'un dans le seed)
    const etabResult = await pool.query('SELECT id FROM etablissement LIMIT 1');
    
    if (etabResult.rows.length === 0) {
      return res.status(404).json({ error: 'Aucun établissement trouvé' });
    }
    const etabId = etabResult.rows[0].id;

    // On filtre bien par etablissement_id
    const result = await pool.query(
      'SELECT cle, valeur FROM parametre_etablissement WHERE etablissement_id = $1 ORDER BY cle',
      [etabId]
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
    
    // On récupère l'ID de l'établissement
    const etabResult = await client.query('SELECT id FROM etablissement LIMIT 1');
    const etabId = etabResult.rows[0].id;

    // On insère ou on met à jour les paramètres (clé-valeur)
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