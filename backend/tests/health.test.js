const request = require('supertest');

// On remplace la vraie base par une fausse : le test fonctionne sans PostgreSQL.
jest.mock('../src/config/db', () => ({ query: jest.fn() }));

const db = require('../src/config/db');
const app = require('../src/app');

afterEach(() => jest.clearAllMocks());

test('GET /health répond "ok" quand la base fonctionne', async () => {
  db.query.mockResolvedValue({ rows: [{ ok: 1 }] });

  const res = await request(app).get('/health');

  expect(res.status).toBe(200);
  expect(res.body).toEqual({ status: 'ok', database: 'up' });
});

test('GET /api/health répond aussi (adresse utilisée par nginx)', async () => {
  db.query.mockResolvedValue({ rows: [{ ok: 1 }] });

  const res = await request(app).get('/api/health');

  expect(res.status).toBe(200);
  expect(res.body).toEqual({ status: 'ok', database: 'up' });
});

test('GET /health répond 503 quand la base est arrêtée', async () => {
  db.query.mockRejectedValue(new Error('base arrêtée'));

  const res = await request(app).get('/health');

  expect(res.status).toBe(503);
  expect(res.body).toEqual({ status: 'error', database: 'down' });
});
