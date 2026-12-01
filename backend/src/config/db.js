const { Pool } = require('pg');
require('dotenv').config();

const pool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  port: process.env.DB_PORT || 5432,
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || 'postgres',
  database: process.env.DB_NAME || 'carnet_scolaire',
  connectionTimeoutMillis: 2000, // <--- AJOUTE CETTE LIGNE (Timeout de 2s)
});

pool.on('error', (err) => {
  console.error('Erreur inattendue du pool PostgreSQL (base arrêtée) :', err.message);
});

module.exports = pool;