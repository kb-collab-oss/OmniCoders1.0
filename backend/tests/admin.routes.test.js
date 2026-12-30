process.env.JWT_SECRET = 'secret-de-test';
const request = require('supertest');
const jwt = require('jsonwebtoken');

jest.mock('../src/config/db', () => ({ query: jest.fn(async () => ({ rows: [] })), connect: jest.fn() }));
jest.mock('../src/config/logger', () => ({ info: jest.fn(), warn: jest.fn(), error: jest.fn() }));

const db = require('../src/config/db');
const app = require('../src/app');

const ROUTES = [
  ['get', '/stats'],
  ['get', '/eleves'],
  ['post', '/eleves'],
  ['patch', '/eleves/1'],
  ['post', '/eleves/1/parents'],
  ['patch', '/eleves/1/parents/1'],
  ['get', '/parents'],
  ['get', '/enseignants'],
  ['get', '/affectations'],
  ['post', '/affectations'],
  ['delete', '/affectations/1'],
  ['get', '/emploi-du-temps'],
  ['post', '/emploi-du-temps/creneaux'],
  ['delete', '/emploi-du-temps/creneaux/1'],
  ['get', '/justificatifs'],
  ['post', '/justificatifs/1/decision'],
  ['get', '/sanctions'],
  ['post', '/sanctions'],
  ['get', '/circulaires'],
  ['get', '/circulaires/1'],
  ['post', '/circulaires'],
  ['post', '/circulaires/1/relance'],
  ['get', '/autorisations'],
  ['get', '/autorisations/1'],
  ['post', '/autorisations'],
];
const token = (role) => `Bearer ${jwt.sign({ id: 2, role, etablissement_id: 7, twoFactorVerified: true }, process.env.JWT_SECRET)}`;

test.each(ROUTES)('%s %s est réservée à l’administration', async (method, url) => {
  db.query.mockImplementation(async (sql) => ({ rows: sql.includes('SELECT actif') ? [{ actif: true }] : [] }));
  expect((await request(app)[method](`/api/admin${url}`)).status).toBe(401);
  for (const role of ['parent', 'enseignant', 'eleve']) {
    expect((await request(app)[method](`/api/admin${url}`).set('Authorization', token(role))).status).toBe(403);
  }
});
