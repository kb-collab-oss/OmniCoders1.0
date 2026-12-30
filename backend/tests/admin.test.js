process.env.JWT_SECRET = 'secret-de-test';
const request = require('supertest');
const jwt = require('jsonwebtoken');

jest.mock('../src/config/db', () => ({ query: jest.fn() }));
jest.mock('../src/config/logger', () => ({ info: jest.fn(), warn: jest.fn(), error: jest.fn() }));

const db = require('../src/config/db');
const app = require('../src/app');

const token = (over = {}) =>
  `Bearer ${jwt.sign({ id: 2, role: 'administration', etablissement_id: 7, twoFactorVerified: true, ...over }, process.env.JWT_SECRET)}`;

// Répond aux contrôles communs (compte actif, journal) puis délègue le reste.
let metier;
beforeEach(() => {
  metier = jest.fn(async () => ({ rows: [] }));
  db.query.mockImplementation(async (sql, params) => {
    if (sql.includes('SELECT actif')) return { rows: [{ actif: true }] };
    if (sql.includes('journal_audit')) return { rows: [] };
    return metier(sql, params);
  });
});

test.each(['/api/admin/matieres', '/api/admin/classes'])('%s refuse les accès non autorisés', async (url) => {
  expect((await request(app).get(url)).status).toBe(401);
  expect((await request(app).get(url).set('Authorization', token({ role: 'enseignant' }))).status).toBe(403);
  const sans2fa = await request(app).get(url).set('Authorization', token({ twoFactorVerified: false }));
  expect(sans2fa.body.code).toBe('2FA_REQUIRED');
  expect(metier).not.toHaveBeenCalled();
});

test('les listes sont limitées à l’établissement du jeton', async () => {
  const res = await request(app).get('/api/admin/classes').set('Authorization', token());
  expect(res.body).toEqual({ items: [] });
  expect(metier.mock.calls[0][1]).toEqual([7]);
});

test.each([
  ['/api/admin/matieres', { libelle: ' ', coefficient: 1 }],
  ['/api/admin/matieres', { libelle: 'Arabe', coefficient: 0 }],
  ['/api/admin/classes', { nom: '6C', niveau: '6e', annee_scolaire: '2026' }],
])('%s refuse une saisie invalide', async (url, body) => {
  const res = await request(app).post(url).set('Authorization', token()).send(body);
  expect(res.status).toBe(400);
  expect(metier).not.toHaveBeenCalled();
});

test('refuse une matière en double', async () => {
  metier.mockResolvedValueOnce({ rows: [{}] });
  const res = await request(app).post('/api/admin/matieres').set('Authorization', token()).send({ libelle: 'Arabe' });
  expect(res.status).toBe(409);
});

test('modifier la matière d’un autre établissement répond 404', async () => {
  const res = await request(app).patch('/api/admin/matieres/99').set('Authorization', token()).send({ libelle: 'Arabe' });
  expect(res.status).toBe(404);
});

test('crée une classe', async () => {
  metier.mockResolvedValueOnce({ rows: [{ id: 3, nom: '6C' }] });
  const res = await request(app).post('/api/admin/classes').set('Authorization', token())
    .send({ nom: '6C', niveau: '6e', annee_scolaire: '2026-2027' });
  expect(res.status).toBe(201);
  expect(metier.mock.calls[0][1]).toEqual([7, '6C', '6e', '2026-2027', null]);
});
