const fs = require('fs');
const path = require('path');
const pool = require('../src/config/db');

async function runMigrations() {
  const client = await pool.connect();
  try {
    // 1. Créer la table de suivi des migrations si elle n'existe pas
    await client.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        id SERIAL PRIMARY KEY,
        name VARCHAR(255) UNIQUE NOT NULL,
        applied_at TIMESTAMP DEFAULT NOW()
      );
    `);

    const migrationName = '01-init.sql';
    
    // 2. Vérifier si la migration a déjà été appliquée
    const res = await client.query('SELECT * FROM schema_migrations WHERE name = $1', [migrationName]);
    
    if (res.rows.length > 0) {
      console.log(`✅ Migration ${migrationName} déjà appliquée. Ignorée.`);
      return;
    }

    // 3. Lire et exécuter le fichier SQL (situé à la racine du projet)
    const sqlPath = path.join(__dirname, '../../database/init.sql');
    const sql = fs.readFileSync(sqlPath, 'utf8');

    await client.query('BEGIN');
    await client.query(sql);
    await client.query('INSERT INTO schema_migrations (name) VALUES ($1)', [migrationName]);
    await client.query('COMMIT');

    console.log(`🚀 Migration ${migrationName} appliquée avec succès.`);
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('❌ Erreur lors de la migration:', err);
    process.exit(1); // Code d'erreur pour faire échouer le CI
  } finally {
    client.release();
    process.exit(0);
  }
}

runMigrations();