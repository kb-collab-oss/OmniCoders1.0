const API = process.env.API_URL || "http://localhost:4000/api";
const { Client } = require('pg');
const bcrypt = require('bcrypt');

let db;
let userId = null;

beforeAll(async () => {
  db = new Client({
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT) || 5432,
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME || 'carnet_scolaire',
  });
  await db.connect();

  // Créer un super_admin SANS 2FA
  const hash = await bcrypt.hash('Test1234', 10);
  const res = await db.query(
    `INSERT INTO utilisateur (etablissement_id, email, mot_de_passe_hash, role, actif, double_auth)
     VALUES (1, 'ts12-superadmin@test.local', $1, 'super_admin', TRUE, FALSE)
     RETURNING id`,
    [hash]
  );
  userId = res.rows[0].id;
});

afterAll(async () => {
  if (userId) {
    await db.query('DELETE FROM journal_audit WHERE utilisateur_id = $1', [userId]);
    await db.query('DELETE FROM utilisateur WHERE id = $1', [userId]);
  }
  await db.end();
});

test('TS-12 : super_admin sans 2FA → refus sur actions d\'administration', async () => {
  const loginRes = await fetch(`${API}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: 'ts12-superadmin@test.local',
      password: 'Test1234',
    }),
  });
  expect(loginRes.status).toBe(200);
  const loginData = await loginRes.json();
  expect(loginData.token).toBeTruthy();
  expect(loginData.token).toBeTruthy();

  // Tente un GET /api/settings → doit être refusé
  const settingsRes = await fetch(`${API}/settings`, {
    headers: { Authorization: `Bearer ${loginData.token}` },
  });
  expect(settingsRes.status).toBe(403);
  const body = await settingsRes.json();
  expect(body.code).toBe('2FA_REQUIRED');

  // Vérifie que l'action refusée est journalisée (TS-15)
  const audit = await db.query(
    `SELECT * FROM journal_audit
     WHERE utilisateur_id = $1 AND action = 'READ_SETTINGS' AND decision = 'refuse'
     ORDER BY id DESC LIMIT 1`,
    [userId]
  );
  expect(audit.rows.length).toBe(1);
  expect(audit.rows[0].code_statut).toBe(403);
});