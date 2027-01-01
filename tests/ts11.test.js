const API = process.env.API_URL || "http://localhost:4000/api";
const { Client } = require('pg');

let db;

beforeAll(async () => {
  db = new Client({
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT) || 5432,
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME || 'carnet_scolaire',
  });
  await db.connect();
});

afterAll(async () => {
  // Restaurer actif=true au cas où
  await db.query("UPDATE utilisateur SET actif = TRUE WHERE email = 'parent.b@ecole.test'");
  await db.end();
});

test('TS-11 : compte désactivé → 403 au login', async () => {
  await db.query("UPDATE utilisateur SET actif = FALSE WHERE email = 'parent.b@ecole.test'");

  const res = await fetch(`${API}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'parent.b@ecole.test', password: 'Test1234' }),
  });
  expect(res.status).toBe(403);

  await db.query("UPDATE utilisateur SET actif = TRUE WHERE email = 'parent.b@ecole.test'");
});