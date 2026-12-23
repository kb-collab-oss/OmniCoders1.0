// Vérifie que le hash bcrypt en base pour parent.a@ecole.test correspond à Test1234!
// Sert de diagnostic en CI : si ça échoue, on sait immédiatement si c'est le seed
// qui n'a pas été exécuté, ou si le hash stocké est le mauvais.

const bcrypt = require('bcrypt');
const { Client } = require('pg');

(async () => {
  const client = new Client({
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT) || 5432,
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME || 'carnet_test',
  });

  try {
    await client.connect();

    const res = await client.query(
      "SELECT email, mot_de_passe_hash, actif FROM utilisateur WHERE email = 'parent.a@ecole.test'"
    );

    if (res.rows.length === 0) {
      console.error('❌ parent.a@ecole.test introuvable en base');
      console.error('   → le seed.sql n\'a pas été exécuté (ou a échoué)');
      console.error('   → vérifier le log de l\'étape psql dans la CI');
      process.exit(1);
    }

    const user = res.rows[0];
    console.log('Utilisateur trouvé :', user.email);
    console.log('actif              :', user.actif);
    console.log('hash               :', user.mot_de_passe_hash);
    console.log('longueur hash      :', user.mot_de_passe_hash.length);

    const ok = await bcrypt.compare('Test1234!', user.mot_de_passe_hash);
    console.log('bcrypt.compare(Test1234!, hash) =', ok);

    if (!ok) {
      console.error('❌ Le hash en base ne correspond pas à Test1234!');
      console.error('   → vérifier que seed.sql sur GitHub a bien le bon hash');
      process.exit(1);
    }

    console.log('✅ Hash OK');
    process.exit(0);
  } catch (err) {
    console.error('Erreur DB :', err.message);
    process.exit(1);
  } finally {
    await client.end().catch(() => {});
  }
})();