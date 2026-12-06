const { Pool } = require('pg');
require('dotenv').config();

const pool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT) || 5432,
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || 'postgres',
  database: process.env.DB_NAME || 'carnet_scolaire',
  connectionTimeoutMillis: 2000, // <--- Ta sécurité pour le test 503
});

pool.on('error', (err) => {
  console.error('Erreur inattendue du pool PostgreSQL (base arrêtée) :', err.message);
});

module.exports = pool;