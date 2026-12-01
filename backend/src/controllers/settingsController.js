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
  const { parametres } = req.body; // { cle1: valeur1, cle2: valeur2 }

  if (!parametres || typeof parametres !== 'object') {
    return res.status(400).json({ error: 'Format de paramètres invalide' });
  }

  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    for (const [cle, valeur] of Object.entries(parametres)) {
      await client.query(
        `INSERT INTO parametre_etablissement (cle, valeur, modifie_par, date_modification)
         VALUES ($1, $2, $3, NOW())
         ON CONFLICT (cle) DO UPDATE
         SET valeur = EXCLUDED.valeur,
             modifie_par = EXCLUDED.modifie_par,
             date_modification = NOW()`,
        [cle, valeur, req.user.id]
      );
    }

    await client.query('COMMIT');
    res.json({ message: 'Paramètres mis à jour' });
  } catch (err) {
    console.error(err);
    await client.query('ROLLBACK');
    res.status(500).json({ error: 'Erreur lors de la mise à jour' });
  } finally {
    client.release();
  }
}

module.exports = { getSettings, updateSettings };