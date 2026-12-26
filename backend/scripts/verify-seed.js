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
      console.error('❌ parent.a@ecole.test introuvable en base (seed pas execute ?)');
      process.exit(1);
    }
    const u = res.rows[0];
    console.log('email     :', u.email);
    console.log('actif     :', u.actif);
    console.log('hash      :', u.mot_de_passe_hash.substring(0, 7) + '...' + u.mot_de_passe_hash.slice(-4));
    console.log('longueur  :', u.mot_de_passe_hash.length);
    const ok = await bcrypt.compare('Test1234', u.mot_de_passe_hash);
    console.log('bcrypt compare (Test1234) =', ok);
    process.exit(ok ? 0 : 1);
  } catch (e) {
    console.error('Erreur DB :', e.message);
    process.exit(1);
  } finally {
    await client.end().catch(() => {});
  }
})();