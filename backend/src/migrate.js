
require('dotenv').config();
const { URL } = require('url');

const fs = require('fs');
const path = require('path');
const db = require('./config/db');

const dossier = path.join(__dirname, '..', 'migrations');

async function migrer() {
  try {
    console.log('=== DEBUT DES MIGRATIONS ===');

    console.log('Base de données :', process.env.DATABASE_URL
      ? new URL(process.env.DATABASE_URL).pathname
      : process.env.DB_NAME
    );

    console.log('Dossier des migrations :', dossier);

    // Vérifier que le dossier existe
    if (!fs.existsSync(dossier)) {
      throw new Error(`Dossier introuvable : ${dossier}`);
    }

    // Vérifier la connexion
    const connexion = await db.query(
      'SELECT current_database(), current_user'
    );

    console.log('Connexion PostgreSQL :', connexion.rows[0]);

    // Créer la table de suivi
    await db.query(`
      CREATE TABLE IF NOT EXISTS public.schema_migrations (
        nom TEXT PRIMARY KEY,
        appliquee_le TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `);

    console.log('Table schema_migrations créée ou déjà existante.');

    const result = await db.query(
      'SELECT nom FROM public.schema_migrations'
    );

    const faites = new Set(result.rows.map((r) => r.nom));

    const fichiers = fs.readdirSync(dossier)
      .filter((f) => f.endsWith('.sql'))
      .sort();

    console.log('Nombre de migrations trouvées :', fichiers.length);

    if (fichiers.length === 0) {
      throw new Error('Aucun fichier SQL trouvé dans le dossier migrations.');
    }

    for (const fichier of fichiers) {
      if (faites.has(fichier)) {
        console.log(`Déjà appliquée : ${fichier}`);
        continue;
      }

      console.log(`Application de : ${fichier}`);

      const sql = fs.readFileSync(
        path.join(dossier, fichier),
        'utf8'
      );

      const client = await db.connect();

      try {
        await client.query('BEGIN');

        await client.query(sql);

        await client.query(
          'INSERT INTO public.schema_migrations(nom) VALUES($1)',
          [fichier]
        );

        await client.query('COMMIT');

        console.log(`Migration réussie : ${fichier}`);
      } catch (error) {
        await client.query('ROLLBACK');
        throw new Error(
          `Échec de ${fichier} : ${error.message}`
        );
      } finally {
        client.release();
      }
    }

    console.log('=== MIGRATIONS TERMINEES AVEC SUCCES ===');

  } catch (error) {
    console.error('=== ERREUR MIGRATION ===');
    console.error(error.stack || error.message);
    process.exitCode = 1;

  } finally {
    await db.end();
  }
}

migrer();
