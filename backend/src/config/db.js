const { Pool } = require('pg');
require('dotenv').config();

const pool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT) || 5432,
  user: process.env.DB_USER || 'postgres',
  // 🔒 SÉCURITÉ (Review) : Suppression du mot de passe par défaut.
  // Si DB_PASSWORD n'est pas défini, la connexion échouera, ce qui est le comportement voulu.
  password: process.env.DB_PASSWORD, 
  database: process.env.DB_NAME || 'carnet_scolaire',
  connectionTimeoutMillis: 5000, 
});

pool.on('error', (err) => {
  console.error('Erreur inattendue du pool PostgreSQL (base arrêtée) :', err.message);
});

module.exports = pool;