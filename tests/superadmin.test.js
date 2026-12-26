const API = process.env.API_URL || "http://localhost:4000/api";
const { Client } = require('pg');
const PASSWORD = "Test1234";
const SUPER = "super@ecole.test";
const PARENT_A = "parent.a@ecole.test";
const speakeasy = require('speakeasy');
const SUPER_TOTP_SECRET = 'JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP';

let db;

async function cleanup() {
  const userIds = (await db.query(
    "SELECT id FROM utilisateur WHERE email LIKE '%superadmintest%'"
  )).rows.map((r) => r.id);
  if (userIds.length > 0) {
    await db.query('DELETE FROM parent     WHERE utilisateur_id = ANY($1)', [userIds]);
    await db.query('DELETE FROM enseignant WHERE utilisateur_id = ANY($1)', [userIds]);
    await db.query('DELETE FROM eleve      WHERE utilisateur_id = ANY($1)', [userIds]);
    await db.query('DELETE FROM utilisateur WHERE id = ANY($1)', [userIds]);
  }
  await db.query("DELETE FROM demande_compte WHERE email LIKE '%superadmintest%'");
}

beforeAll(async () => {
  db = new Client({
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT) || 5432,
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME || 'carnet_scolaire',
  });
  await db.connect();
  await cleanup();
});

afterAll(async () => {
  await cleanup();
  await db.end();
});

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

async function creerDemande(suffix) {
  const email = `${suffix}-superadmintest@ecole.test`;
  const res = await fetch(`${API}/requests`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      etablissement_code: 'OLIV-01',
      nom: 'Test',
      prenom: 'SuperAdmin',
      email,
      role_demande: 'parent',
    }),
  });
  return { status: res.status, body: await res.json(), email };
}

describe('Super admin - settings', () => {
  test('GET /api/settings -> 200, tableau de {cle, valeur}', async () => {
    const token = await getToken(SUPER);
    const res = await fetch(`${API}/settings`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(Array.isArray(body)).toBe(true);
    const keys = body.map((p) => p.cle);
    expect(keys).toContain('devise');
  });

  test('PUT /api/settings avec { parametres } -> 200', async () => {
    const token = await getToken(SUPER);
    const res = await fetch(`${API}/settings`, {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ parametres: { cle_test_superadmin: 'valeur_test' } }),
    });
    expect(res.status).toBe(200);

    const res2 = await fetch(`${API}/settings`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const body2 = await res2.json();
    const found = body2.find((p) => p.cle === 'cle_test_superadmin');
    expect(found).toBeDefined();
    expect(found.valeur).toBe('valeur_test');
  });

  test('Un parent ne peut PAS lire les settings -> 403', async () => {
    const token = await getToken(PARENT_A);
    const res = await fetch(`${API}/settings`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(res.status).toBe(403);
  });

  test('Sans token sur /api/settings -> 401', async () => {
    const res = await fetch(`${API}/settings`);
    expect(res.status).toBe(401);
  });
});

describe('Super admin - demandes de compte', () => {
  test('POST /api/requests (public) -> 201', async () => {
    const created = await creerDemande('list');
    expect(created.status).toBe(201);
    expect(created.body.request.email).toBe(created.email);
  });

  test('GET /api/admin-requests renvoie un tableau contenant la demande', async () => {
    const created = await creerDemande('getlist');
    const token = await getToken(SUPER);
    const res = await fetch(`${API}/admin-requests`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(Array.isArray(body)).toBe(true);
    expect(body.some((r) => r.email === created.email)).toBe(true);
  });

  test('Approbation -> 200, utilisateur créé, login OK avec mot de passe temporaire', async () => {
    const created = await creerDemande('approve');
    const token = await getToken(SUPER);

    const res = await fetch(`${API}/admin-requests/${created.body.request.id}/approve`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.utilisateur_id).toBeGreaterThan(0);
    expect(body.mot_de_passe_temporaire).toBeTruthy();

    const login = await fetch(`${API}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: created.email, password: body.mot_de_passe_temporaire }),
    });
    expect(login.status).toBe(200);
  });

  test('Refus avec motif -> 200, motif stocké, aucun utilisateur créé', async () => {
    const created = await creerDemande('reject');
    const token = await getToken(SUPER);

    const res = await fetch(`${API}/admin-requests/${created.body.request.id}/reject`, {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ motif: 'Informations incomplètes' }),
    });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.request.motif_refus).toBe('Informations incomplètes');

    const check = await db.query(
      'SELECT 1 FROM utilisateur WHERE email = $1',
      [created.email]
    );
    expect(check.rows.length).toBe(0);
  });

  test('Double approbation -> 409', async () => {
    const created = await creerDemande('double');
    const token = await getToken(SUPER);
    const first = await fetch(`${API}/admin-requests/${created.body.request.id}/approve`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(first.status).toBe(200);

    const second = await fetch(`${API}/admin-requests/${created.body.request.id}/approve`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(second.status).toBe(409);
  });

  test('Un parent ne peut PAS approuver -> 403', async () => {
    const token = await getToken(PARENT_A);
    const res = await fetch(`${API}/admin-requests/1/approve`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(res.status).toBe(403);
  });

  test('Sans token sur /api/admin-requests -> 401', async () => {
    const res = await fetch(`${API}/admin-requests`);
    expect(res.status).toBe(401);
  });
});