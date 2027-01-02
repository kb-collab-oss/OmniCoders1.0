const { Buffer } = require('buffer');
const request = require('supertest');
const jwt = require('jsonwebtoken');

process.env.JWT_SECRET = 'secret_de_test';
process.env.LOG_LEVEL = 'error'; // pas de bruit : seules les erreurs sont affichées

// Fausse base : ces tests de droits tournent sans PostgreSQL.
jest.mock('../src/config/db', () => ({ query: jest.fn() }));

const db = require('../src/config/db');
const app = require('../src/app');

const ELEVE = {
  id: 7, nom: 'Haddad', prenom: 'Yacine', matricule: 'M-0001', statut: 'actif',
  email: 'eleve.a1@ecole.test', date_naissance: '2011-04-12',
  classe_id: 3, etablissement_id: 1, classe_nom: '3ème A', classe_niveau: '3ème', annee_scolaire: '2026-2027',
};

const token = (role = 'eleve', id = 42) =>
  jwt.sign({ id, role, etablissement_id: 1 }, process.env.JWT_SECRET, { algorithm: 'HS256', expiresIn: '1h' });
const auth = (t) => ({ Authorization: `Bearer ${t}` });

// authenticate (leur middleware) relit le compte en base : on simule « compte actif / désactivé ».
function mockBase({ eleve = ELEVE, actif = true, publie = true } = {}) {
  db.query.mockImplementation(async (sql) => {
    if (sql.includes('SELECT actif FROM utilisateur')) return { rows: [{ actif }] };
    if (sql.includes('INSERT INTO journal_audit')) return { rows: [] };
    if (sql.includes('FROM eleve e')) return { rows: eleve ? [eleve] : [] };
    if (sql.includes('FROM incident i')) {
      return { rows: [{ id: 1, type: 'recompense', date_incident: '2026-11-20', description: 'Félicitations.' }] };
    }
    if (sql.includes('FROM autorisation_reponse')) {
      return { rows: [{ id: 3, titre: 'Sortie musée', description: 'Journée', date_limite: '2026-12-20', reponse: 'en_attente', date_signature: null }] };
    }
    if (sql.includes('FROM etablissement')) return { rows: [{ nom: 'Collège Les Oliviers', adresse: 'Béjaïa' }] };
    if (sql.includes('FROM parent_eleve')) return { rows: [{ nom: 'Haddad', prenom: 'Karim', lien_parente: 'père' }] };
    if (sql.includes('FROM classe c JOIN enseignant')) return { rows: [{ nom: 'Meziane', prenom: 'Samira' }] };
    if (sql.includes('FROM bulletin_publication')) return { rows: publie ? [{}] : [] };
    if (sql.includes('FROM periode')) {
      return { rows: [{ id: 1, nom: 'Trimestre 1', debut: '2026-09-01', fin: '2026-12-20', en_cours: true, commencee: true }] };
    }
    if (sql.includes('FROM note n')) {
      return {
        rows: [{
          id: 1, intitule: 'Contrôle 1', valeur: '14.50', bareme: '20.00', coefficient: '1.00', type: null,
          statut: 'normale', appreciation: null, date_evaluation: '2026-10-12',
          matiere_id: 1, matiere_libelle: 'Mathématiques', matiere_coefficient: '4.00',
        }],
      };
    }
    return { rows: [] };
  });
}

// Lignes écrites dans leur journal_audit (colonnes : voir middleware/audit.js).
const lignesAudit = () =>
  db.query.mock.calls
    .filter(([sql]) => sql.includes('INSERT INTO journal_audit'))
    .map(([, p]) => ({ role: p[2], action: p[3], ressource: p[4], ressource_id: p[5], code: p[8], decision: p[9] }));

beforeEach(() => mockBase());
afterEach(() => jest.resetAllMocks());

// ---------- Authentification et RBAC ----------

test('sans jeton : 401, et la tentative est journalisée en « anonyme »', async () => {
  const res = await request(app).get('/api/me/notes');
  expect(res.status).toBe(401);
  expect(lignesAudit().pop()).toMatchObject({ role: 'anonyme', action: 'LECTURE_NOTES', code: 401, decision: 'refuse' });
});

const ROUTES = ['profil', 'notes', 'bulletin.pdf', 'emploi-du-temps', 'devoirs', 'absences', 'vie-scolaire', 'autorisations'];
const ROLES_INTERDITS = ['parent', 'enseignant', 'administration', 'super_admin'];

describe.each(ROLES_INTERDITS)('RBAC : le rôle « %s » est refusé sur tout l\'espace élève', (role) => {
  test.each(ROUTES)('GET /api/me/%s -> 403 + refus journalisé', async (route) => {
    const res = await request(app).get(`/api/me/${route}`).set(auth(token(role)));
    expect(res.status).toBe(403);
    expect(lignesAudit().pop()).toMatchObject({ role, code: 403, decision: 'refuse' });
    // Aucune donnée scolaire n'a été lue pour ce rôle.
    expect(db.query.mock.calls.some(([sql]) => sql.includes('FROM eleve e'))).toBe(false);
  });
});

test('compte désactivé : 401 (vérifié par authenticate à chaque requête, TS-11)', async () => {
  mockBase({ actif: false });
  const res = await request(app).get('/api/me/devoirs').set(auth(token()));
  expect(res.status).toBe(401);
  expect(res.body.code).toBe('ACCOUNT_DISABLED');
});

test('compte élève sans fiche élève : 403', async () => {
  mockBase({ eleve: null });
  const res = await request(app).get('/api/me/profil').set(auth(token()));
  expect(res.status).toBe(403);
});

// ---------- Notes ----------

test('un élève lit ses notes publiées sans aucune moyenne', async () => {
  const res = await request(app).get('/api/me/notes').set(auth(token()));
  expect(res.status).toBe(200);
  expect(res.body.periode).toEqual({ id: 1, nom: 'Trimestre 1' });
  expect(res.body.notes[0]).toMatchObject({ matiere: 'Mathématiques', valeur: 14.5, bareme: 20 });
  expect(res.body.moyennes).toBeUndefined();
  expect(res.body.bulletinDisponible).toBe(true);
});

test('la consultation des notes est journalisée (LECTURE_NOTES, autorisé, ressource_id = utilisateur)', async () => {
  await request(app).get('/api/me/notes').set(auth(token('eleve', 42)));
  expect(lignesAudit().pop()).toMatchObject({ role: 'eleve', action: 'LECTURE_NOTES', ressource: 'note', ressource_id: '42', code: 200, decision: 'autorise' });
});

test('la requête de notes est filtrée par l\'élève du JWT et par les notes publiées', async () => {
  await request(app).get('/api/me/notes').set(auth(token()));
  const [sql, params] = db.query.mock.calls.find(([s]) => s.includes('FROM note n'));
  expect(sql).toContain('publiee = TRUE');
  expect(sql).toContain('supprime_le IS NULL');
  expect(params[0]).toBe(ELEVE.id);
});

test('IDOR : un élève demande les notes d\'un autre élève -> 403, aucune note lue, refus journalisé (TS-04, TS-08)', async () => {
  const res = await request(app).get('/api/eleves/8/notes').set(auth(token()));
  expect(res.status).toBe(403);
  expect(db.query.mock.calls.some(([s]) => s.includes('FROM note n'))).toBe(false);
  expect(lignesAudit().pop()).toMatchObject({ role: 'eleve', action: 'LECTURE_NOTES', ressource_id: '8', code: 403, decision: 'refuse' });
});

test('un élève peut lire ses propres notes par son identifiant', async () => {
  const res = await request(app).get(`/api/eleves/${ELEVE.id}/notes`).set(auth(token()));
  expect(res.status).toBe(200);
});

test('identifiant non numérique dans l\'URL : 403', async () => {
  const res = await request(app).get('/api/eleves/abc/notes').set(auth(token()));
  expect(res.status).toBe(403);
});

test('période inconnue : 400', async () => {
  const res = await request(app).get('/api/me/notes?periode_id=999').set(auth(token()));
  expect(res.status).toBe(400);
});

// ---------- Profil ----------

test('le profil renvoie identité, classe, établissement et responsables', async () => {
  const res = await request(app).get('/api/me/profil').set(auth(token()));
  expect(res.status).toBe(200);
  expect(res.body).toMatchObject({
    prenom: 'Yacine',
    email: 'eleve.a1@ecole.test',
    date_naissance: '2011-04-12',
    etablissement: { nom: 'Collège Les Oliviers' },
    classe: { nom: '3ème A', professeur_principal: { nom: 'Meziane' } },
    responsables: [{ nom: 'Haddad', prenom: 'Karim', lien_parente: 'père' }],
  });
});

test('le profil n\'expose ni mot de passe ni coordonnées des parents', async () => {
  const res = await request(app).get('/api/me/profil').set(auth(token()));
  expect(JSON.stringify(res.body)).not.toMatch(/mot_de_passe|hash|telephone/i);
});

test('le profil est celui de l\'élève du JWT : les requêtes sont filtrées par son id', async () => {
  await request(app).get('/api/me/profil').set(auth(token()));
  const [, params] = db.query.mock.calls.find(([s]) => s.includes('FROM parent_eleve'));
  expect(params[0]).toBe(ELEVE.id);
});

// ---------- Vie scolaire, autorisations ----------

test('vie scolaire : seules les entrées visibles des familles, pour l\'élève du JWT (TS-14)', async () => {
  const res = await request(app).get('/api/me/vie-scolaire').set(auth(token()));
  expect(res.status).toBe(200);
  const [sql, params] = db.query.mock.calls.find(([s]) => s.includes('FROM incident i'));
  expect(sql).toContain('visible_familles = TRUE');
  expect(sql).toContain('supprime_le IS NULL');
  expect(params[0]).toBe(ELEVE.id);
  expect(JSON.stringify(res.body)).not.toMatch(/declarant|gravite/i);
});

test('autorisations : filtrées par l\'élève du JWT, sans identité du parent signataire', async () => {
  const res = await request(app).get('/api/me/autorisations').set(auth(token()));
  expect(res.status).toBe(200);
  expect(res.body[0]).toMatchObject({ titre: 'Sortie musée', reponse: 'en_attente' });
  const [, params] = db.query.mock.calls.find(([s]) => s.includes('FROM autorisation_reponse'));
  expect(params[0]).toBe(ELEVE.id);
  expect(JSON.stringify(res.body)).not.toMatch(/parent_id/);
});

// ---------- Bulletin PDF ----------

const lirePdf = (res, cb) => {
  const morceaux = [];
  res.on('data', (c) => morceaux.push(c));
  res.on('end', () => cb(null, Buffer.concat(morceaux)));
};

test('bulletin : un vrai PDF est renvoyé et le téléchargement est journalisé (autorisé)', async () => {
  const res = await request(app).get('/api/me/bulletin.pdf').set(auth(token())).buffer(true).parse(lirePdf);
  expect(res.status).toBe(200);
  expect(res.headers['content-type']).toContain('application/pdf');
  expect(res.body.subarray(0, 5).toString()).toBe('%PDF-');
  expect(lignesAudit().pop()).toMatchObject({ action: 'TELECHARGEMENT_BULLETIN', ressource: 'bulletin', code: 200, decision: 'autorise' });
});

test('bulletin : non publié par l’administration -> 403 et aucune note lue', async () => {
  mockBase({ publie: false });
  const res = await request(app).get('/api/me/bulletin.pdf').set(auth(token()));
  expect(res.status).toBe(403);
  expect(db.query.mock.calls.some(([sql]) => sql.includes('FROM note n'))).toBe(false);
});

test('bulletin : période inconnue -> 400 journalisé comme refus', async () => {
  const res = await request(app).get('/api/me/bulletin.pdf?periode_id=999').set(auth(token()));
  expect(res.status).toBe(400);
  expect(lignesAudit().pop()).toMatchObject({ action: 'TELECHARGEMENT_BULLETIN', decision: 'refuse' });
});

// ---------- Résilience ----------

test('base de données indisponible : erreur propre (pas de crash), via errorHandler de l\'équipe', async () => {
  db.query.mockImplementation(async (sql) => {
    if (sql.includes('SELECT actif FROM utilisateur')) return { rows: [{ actif: true }] };
    if (sql.includes('INSERT INTO journal_audit')) return { rows: [] };
    throw Object.assign(new Error('connexion refusée'), { code: 'ECONNREFUSED' });
  });
  const res = await request(app).get('/api/me/profil').set(auth(token()));
  expect(res.status).toBeGreaterThanOrEqual(500);
  expect(res.body.error).toBeTruthy();
});
