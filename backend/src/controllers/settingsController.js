const pool = require('../config/db');

async function getSettings(req, res) {
  try {
    // 🔒 SÉCURITÉ (Review) : Utilisation stricte du token, plus de repli
    const etabId = req.user.etablissement_id;

    if (!etabId) {
      return res.status(403).json({ error: 'Accès non autorisé : établissement manquant dans le jeton' });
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

  // 🔒 SÉCURITÉ (Review) : On récupère l'ID avant la transaction
  const etabId = req.user.etablissement_id;
  if (!etabId) {
    return res.status(403).json({ error: 'Accès non autorisé : établissement manquant dans le jeton' });
  }

  const client = await pool.connect();

  try {
    await client.query('BEGIN');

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