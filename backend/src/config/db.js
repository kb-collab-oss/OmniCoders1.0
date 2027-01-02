
require('dotenv').config();

const { Pool } = require('pg');

const configuration = process.env.DATABASE_URL
  ? {
      connectionString: process.env.DATABASE_URL,
      ssl: {
        rejectUnauthorized: false,
      },
      max: 10,
      connectionTimeoutMillis: 10000,
      idleTimeoutMillis: 30000,
    }
  : {
      // Connexion PostgreSQL locale, si DATABASE_URL n'est pas défini.
      host: process.env.DB_HOST || 'localhost',
      port: Number(process.env.DB_PORT) || 5432,
      user: process.env.DB_USER || 'postgres',
      password: process.env.DB_PASSWORD,
      database: process.env.DB_NAME || 'carnet_scolaire',
      max: 10,
      connectionTimeoutMillis: 10000,
      idleTimeoutMillis: 30000,
    };

const pool = new Pool(configuration);

pool.on('error', (err) => {
  console.error(
    'Erreur inattendue du pool PostgreSQL :',
    err.message
  );
});

module.exports = pool;
