const API = process.env.API_URL || "http://localhost:4000/api";
const { Client } = require('pg');
const PASSWORD = "Test1234";
const speakeasy = require('speakeasy');
const SUPER_TOTP_SECRET = 'JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP';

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

afterAll(async () => db.end());

async function getToken(email) {
  const res = await fetch(`${API}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password: PASSWORD }),
  });

  if (res.status !== 200) {
    const text = await res.text();
    throw new Error(`Login echoue pour ${email} : HTTP ${res.status} - body: ${text}`);
  }

  const data = await res.json();

  // Si 2FA requise, utiliser le secret fixe
  if (data.requires2FA) {
    const code = speakeasy.totp({
      secret: SUPER_TOTP_SECRET,
      encoding: 'base32',
    });
    const vRes = await fetch(`${API}/auth/2fa/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tempToken: data.tempToken, code }),
    });
    const vData = await vRes.json();
    if (!vData.token) {
      throw new Error(`2FA verify failed: ${JSON.stringify(vData)}`);
    }
    return vData.token;
  }

  return data.token;
}

test('Super admin lit le journal d\'audit (200)', async () => {
  const token = await getToken('super@ecole.test');
  const res = await fetch(`${API}/audit-logs`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  expect(res.status).toBe(200);
  const body = await res.json();
  expect(Array.isArray(body.logs)).toBe(true);
  expect(typeof body.count).toBe('number');
});

test('Parent ne peut PAS lire le journal (403)', async () => {
  const token = await getToken('parent.a@ecole.test');
  const res = await fetch(`${API}/audit-logs`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  expect(res.status).toBe(403);
});

test('Sans token sur /api/audit-logs → 401', async () => {
  const res = await fetch(`${API}/audit-logs`);
  expect(res.status).toBe(401);
});