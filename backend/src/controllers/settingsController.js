const pool = require('../config/db');

// Récupère l'ID de l'établissement : d'abord depuis le JWT (req.user),
// sinon repli sur le premier établissement du seed.
async function getEtablissementId(req, db) {
  if (req.user && req.user.etablissement_id) {
    return req.user.etablissement_id;
  }
  const result = await db.query('SELECT id FROM etablissement LIMIT 1');
  return result.rows.length > 0 ? result.rows[0].id : null;
}

async function getSettings(req, res) {
  try {
    const etabId = await getEtablissementId(req, pool);

    if (!etabId) {
      return res.status(404).json({ error: 'Aucun établissement trouvé' });
    }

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

  if (!parametres || typeof parametres !== 'object' || Array.isArray(parametres)) {
    return res.status(400).json({ error: 'Format de paramètres invalide' });
  }

  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const etabId = await getEtablissementId(req, client);

    if (!etabId) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Aucun établissement trouvé' });
    }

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