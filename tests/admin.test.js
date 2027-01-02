// Tests d'intégration de l'administration : serveur démarré + base chargée (init.sql + seed.sql).
const { Client } = require('pg');
const bcrypt = require('bcrypt');
const speakeasy = require('speakeasy');

const API = process.env.API_URL || 'http://localhost:4000/api';
const PASSWORD = 'Test1234';
const EMAIL = 'admin-admintest@ecole.test';
const SECRET = 'JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP';

let db;
let admin;
let parent;
let classeId;
let eleveId;

async function cleanup() {
  const u = `(SELECT id FROM utilisateur WHERE email = '${EMAIL}')`;
  const c = "(SELECT id FROM classe WHERE nom LIKE 'ADMTEST%')";
  const e = "(SELECT id FROM eleve WHERE matricule LIKE 'ADMTEST%')";
  for (const sql of [
    `DELETE FROM message_destinataire WHERE message_id IN (SELECT id FROM message WHERE expediteur_id IN ${u})`,
    `DELETE FROM message WHERE expediteur_id IN ${u}`,
    `DELETE FROM autorisation_reponse WHERE autorisation_id IN (SELECT id FROM autorisation WHERE createur_id IN ${u})`,
    `DELETE FROM autorisation WHERE createur_id IN ${u}`,
    `DELETE FROM incident_eleve WHERE incident_id IN (SELECT id FROM incident WHERE declarant_id IN ${u})`,
    `DELETE FROM incident WHERE declarant_id IN ${u}`,
    `DELETE FROM emploi_du_temps WHERE classe_id IN ${c}`,
    `DELETE FROM affectation WHERE classe_id IN ${c}`,
    `DELETE FROM parent_eleve WHERE eleve_id IN ${e}`,
    "DELETE FROM eleve WHERE matricule LIKE 'ADMTEST%'",
    "DELETE FROM classe WHERE nom LIKE 'ADMTEST%'",
    "DELETE FROM matiere WHERE libelle LIKE 'ADMTEST%'",
    `DELETE FROM journal_audit WHERE utilisateur_id IN ${u}`,
    `DELETE FROM utilisateur WHERE email = '${EMAIL}'`,
  ]) await db.query(sql);
}

async function login(email) {
  const post = async (url, body) => (await fetch(`${API}${url}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  })).json();
  let data = await post('/auth/login', { email, password: PASSWORD });
  if (data.requires2FA) {
    const code = speakeasy.totp({ secret: SECRET, encoding: 'base32' });
    data = await post('/auth/2fa/verify', { tempToken: data.tempToken, code });
  }
  if (!data.token) throw new Error(`Login échoué pour ${email} : ${JSON.stringify(data)}`);
  return data.token;
}

async function call(method, url, body, token = admin) {
  const res = await fetch(`${API}/admin${url}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
    body: body && JSON.stringify(body),
  });
  return { status: res.status, body: res.status === 204 ? null : await res.json() };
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
  // Compte dédié avec 2FA, pour ne pas modifier les comptes du seed.
  await db.query(
    `INSERT INTO utilisateur (etablissement_id, email, mot_de_passe_hash, role, double_auth, totp_secret)
     SELECT id, $1, $2, 'administration', TRUE, $3 FROM etablissement ORDER BY id LIMIT 1`,
    [EMAIL, await bcrypt.hash(PASSWORD, 10), SECRET]
  );
  admin = await login(EMAIL);
  parent = await login('parent.a@ecole.test');
});

afterAll(async () => {
  await cleanup();
  await db.end();
});

describe('Administration - accès', () => {
  const routes = ['/stats', '/eleves', '/parents', '/enseignants', '/classes', '/matieres', '/affectations',
    '/emploi-du-temps', '/justificatifs', '/vie-scolaire', '/sanctions', '/circulaires', '/autorisations'];

  test.each(routes)('GET %s : 401 sans jeton, 403 pour un parent', async (url) => {
    expect((await call('GET', url, undefined, null)).status).toBe(401);
    expect((await call('GET', url, undefined, parent)).status).toBe(403);
  });

  test('un élève inconnu ou d’un autre établissement répond 404', async () => {
    expect((await call('PATCH', '/eleves/999999', { statut: 'sorti' })).status).toBe(404);
  });
});

describe('Administration - gestion scolaire', () => {
  test('crée et modifie une classe, refuse le doublon', async () => {
    const classe = { nom: 'ADMTEST-A', niveau: '3ème', annee_scolaire: '2026-2027' };
    const created = await call('POST', '/classes', classe);
    expect(created.status).toBe(201);
    classeId = created.body.id;
    expect((await call('POST', '/classes', classe)).status).toBe(409);
    expect((await call('PATCH', `/classes/${classeId}`, { ...classe, nom: 'ADMTEST-B' })).body.nom).toBe('ADMTEST-B');
  });

  test('crée un élève et vérifie âge et matricule', async () => {
    const eleve = { matricule: 'ADMTEST-1', prenom: 'Test', nom: 'Admin', classeId };
    expect((await call('POST', '/eleves', { ...eleve, date_naissance: '2099-01-01' })).status).toBe(400);
    const created = await call('POST', '/eleves', { ...eleve, date_naissance: '2012-05-10' });
    expect(created.status).toBe(201);
    eleveId = created.body.id;
    expect((await call('POST', '/eleves', eleve)).body.error).toMatch(/matricule/);
    expect((await call('PATCH', `/eleves/${eleveId}`, { statut: 'archive' })).body.statut).toBe('archive');
    await call('PATCH', `/eleves/${eleveId}`, { statut: 'actif' });
  });

  test('lie un parent puis refuse de le lier deux fois', async () => {
    const { body } = await call('GET', '/parents');
    const lien = { parentId: body.items.find((p) => p.email === 'parent.a@ecole.test').id, lien_parente: 'père' };
    expect((await call('POST', `/eleves/${eleveId}/parents`, lien)).status).toBe(201);
    expect((await call('POST', `/eleves/${eleveId}/parents`, lien)).status).toBe(409);
  });

  test('refuse un conflit dans l’emploi du temps', async () => {
    const enseignantId = (await call('GET', '/enseignants')).body.items[0].id;
    const matiereId = (await call('POST', '/matieres', { libelle: 'ADMTEST', coefficient: 2 })).body.id;
    const cours = { classeId, enseignantId, matiereId, jour: 'samedi', debut: '16:00', fin: '17:00', salle: 'ADMTEST' };
    expect((await call('POST', '/emploi-du-temps/creneaux', cours)).status).toBe(201);
    const conflit = await call('POST', '/emploi-du-temps/creneaux', cours);
    expect(conflit.status).toBe(409);
    expect(conflit.body.error).toMatch(/enseignant.*salle/);
  });

  test('ajoute une récompense, visible avec le filtre de type', async () => {
    const res = await call('POST', '/vie-scolaire', {
      eleveIds: [eleveId], type: 'recompense', description: 'Très bon travail', date_incident: '2026-12-01',
    });
    expect(res.status).toBe(201);
    const liste = await call('GET', '/vie-scolaire?type=recompense');
    expect(liste.body.items.map((i) => i.id)).toContain(res.body.id);
  });

  test('diffuse une circulaire à la classe et une autorisation', async () => {
    const circ = await call('POST', '/circulaires', { titre: 'Test', message: 'Test', cible: { type: 'classe', classeId } });
    expect(circ.status).toBe(201);
    expect(circ.body.destinataires).toBe(1);
    const auto = await call('POST', '/autorisations', { titre: 'Sortie', date_limite: '2099-01-01', classeId });
    expect(auto.status).toBe(201);
    expect((await call('GET', `/autorisations/${auto.body.id}`)).body.total).toBe(1);
  });
});
