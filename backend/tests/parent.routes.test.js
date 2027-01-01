jest.mock('../src/middleware/audit', () => ({
  auditAccess: jest.fn(() => (req, res, next) => next()),
}));
jest.mock('../src/config/db', () => ({
  query: jest.fn(),
  connect: jest.fn(),
}));

let mockAuthenticatedUser = {
  id: 20,
  role: 'parent',
  etablissement_id: 1,
  actif: true,
};

jest.mock('../src/middleware/auth', () => {
  const actual = jest.requireActual('../src/middleware/auth');

  return {
    ...actual,
    authenticate: (req, res, next) => {
      req.user = mockAuthenticatedUser;
      next();
    },
  };
});

const request = require('supertest');
const app = require('../src/app');
const pool = require('../src/config/db');

const profilParent = {
  id: 5,
  utilisateur_id: 20,
  etablissement_id: 1,
  nom: 'Haddad',
  prenom: 'Karim',
  telephone: '0550 00 00 01',
};

const accesComplet = {
  parent_id: 5,
  eleve_id: 11,
  lien_parente: 'père',
  droit_acces: true,
  droit_justification: true,
  droit_signature: true,
  droit_messages: true,
};

beforeEach(() => {
  mockAuthenticatedUser = {
    id: 20,
    role: 'parent',
    etablissement_id: 1,
    actif: true,
  };
});

afterEach(() => {
  jest.clearAllMocks();
  pool.query.mockReset();
  pool.connect.mockReset();
});

test('refuse un utilisateur non parent sur /api/parent/eleves', async () => {
  mockAuthenticatedUser = {
    id: 10,
    role: 'enseignant',
    etablissement_id: 1,
    actif: true,
  };

  const res = await request(app).get('/api/parent/eleves');

  expect(res.status).toBe(403);
  expect(pool.query).not.toHaveBeenCalled();
});

test('refuse un parent désactivé sur /api/parent/eleves', async () => {
  mockAuthenticatedUser = {
    id: 20,
    role: 'parent',
    etablissement_id: 1,
    actif: false,
  };

  const res = await request(app).get('/api/parent/eleves');

  expect(res.status).toBe(403);
  expect(res.body).toEqual({ error: 'Compte désactivé' });
  expect(pool.query).not.toHaveBeenCalled();
});

test('GET /api/parent/eleves retourne les enfants autorisés du parent', async () => {
  const enfants = [
    {
      id: 11,
      nom: 'Haddad',
      prenom: 'Yacine',
      matricule: 'M-0001',
      classe: '3ème A',
      lien_parente: 'père',
      droit_justification: true,
      droit_signature: true,
      droit_messages: true,
    },
  ];

  pool.query
    .mockResolvedValueOnce({ rows: [profilParent] })
    .mockResolvedValueOnce({ rows: enfants });

  const res = await request(app).get('/api/parent/eleves');

  expect(res.status).toBe(200);
  expect(res.body).toEqual(enfants);
  expect(pool.query).toHaveBeenNthCalledWith(
    2,
    expect.stringContaining('pe.droit_acces = TRUE'),
    [5, 1]
  );
});

test('GET /api/parent/eleves retourne 503 si la base est indisponible', async () => {
  const erreur = new Error('Base indisponible');
  erreur.code = 'ECONNREFUSED';

  pool.query
    .mockResolvedValueOnce({ rows: [profilParent] })
    .mockRejectedValueOnce(erreur);

  const res = await request(app).get('/api/parent/eleves');

  expect(res.status).toBe(503);
});

test('GET /api/parent/eleves/:eleveId/notes retourne les notes publiées et non supprimées', async () => {
  const notes = [
    {
      id: 3,
      intitule: 'Devoir 1',
      valeur: '16.50',
      bareme: '20.00',
      coefficient: '2.00',
      date_evaluation: '2026-10-15',
      type: 'DS',
      statut: 'normale',
      matiere: 'Mathématiques',
      appreciation: 'Très bien',
      date_publication: '2026-10-18',
    },
  ];

  pool.query
    .mockResolvedValueOnce({ rows: [profilParent] })
    .mockResolvedValueOnce({ rows: [accesComplet] })
    .mockResolvedValueOnce({ rows: notes });

  const res = await request(app).get('/api/parent/eleves/11/notes');

  expect(res.status).toBe(200);
  expect(res.body).toEqual(notes);
  expect(pool.query).toHaveBeenNthCalledWith(
    3,
    expect.stringContaining('n.supprime_le IS NULL'),
    [11]
  );
});

test('GET /api/parent/eleves/:eleveId/notes refuse un élève qui ne lui appartient pas', async () => {
  pool.query
    .mockResolvedValueOnce({ rows: [profilParent] })
    .mockResolvedValueOnce({ rows: [] });

  const res = await request(app).get('/api/parent/eleves/99/notes');

  expect(res.status).toBe(403);
  expect(pool.query).toHaveBeenCalledTimes(2);
});

test('GET /api/parent/eleves/:eleveId/notes refuse un identifiant élève invalide', async () => {
  pool.query.mockResolvedValueOnce({ rows: [profilParent] });

  const res = await request(app).get('/api/parent/eleves/not-a-number/notes');

  expect(res.status).toBe(400);
  expect(pool.query).toHaveBeenCalledTimes(1);
});

test('GET /api/parent/eleves/:eleveId/absences retourne les absences non supprimées', async () => {
  const absences = [
    {
      id: 40,
      date_absence: '2026-11-02',
      creneau: '08:00-09:00',
      type: 'absence',
      duree_minutes: 60,
      statut_justification: 'non_justifiee',
      motif: null,
      piece_jointe: null,
      parent_justif_id: null,
      date_justification: null,
      motif_justification: null,
    },
  ];

  pool.query
    .mockResolvedValueOnce({ rows: [profilParent] })
    .mockResolvedValueOnce({ rows: [accesComplet] })
    .mockResolvedValueOnce({ rows: absences });

  const res = await request(app).get('/api/parent/eleves/11/absences');

  expect(res.status).toBe(200);
  expect(res.body).toEqual(absences);
  expect(pool.query).toHaveBeenNthCalledWith(
    3,
    expect.stringContaining('supprime_le IS NULL'),
    [11]
  );
});

test('POST /api/parent/eleves/:eleveId/absences/:absenceId/justifier enregistre un motif nettoyé', async () => {
  const absenceMaj = {
    id: 40,
    date_absence: '2026-11-02',
    creneau: '08:00-09:00',
    type: 'absence',
    duree_minutes: 60,
    statut_justification: 'en_attente',
    motif: null,
    piece_jointe: null,
    parent_justif_id: 5,
    date_justification: '2026-11-03T09:00:00.000Z',
    motif_justification: 'Certificat médical',
  };

  pool.query
    .mockResolvedValueOnce({ rows: [profilParent] })
    .mockResolvedValueOnce({ rows: [accesComplet] })
    .mockResolvedValueOnce({ rows: [absenceMaj] });

  const res = await request(app)
    .post('/api/parent/eleves/11/absences/40/justifier')
    .send({ motif_justification: '  Certificat médical  ' });

  expect(res.status).toBe(200);
  expect(res.body).toEqual(absenceMaj);
  expect(pool.query).toHaveBeenNthCalledWith(
    3,
    expect.stringContaining("statut_justification = 'en_attente'"),
    [5, 'Certificat médical', 40, 11]
  );
});

test('POST justifier refuse si le parent n’a pas droit_justification', async () => {
  pool.query
    .mockResolvedValueOnce({ rows: [profilParent] })
    .mockResolvedValueOnce({
      rows: [{ ...accesComplet, droit_justification: false }],
    });

  const res = await request(app)
    .post('/api/parent/eleves/11/absences/40/justifier')
    .send({ motif_justification: 'Rendez-vous médical' });

  expect(res.status).toBe(403);
  expect(pool.query).toHaveBeenCalledTimes(2);
});

test('POST justifier refuse un identifiant d’absence invalide', async () => {
  pool.query
    .mockResolvedValueOnce({ rows: [profilParent] })
    .mockResolvedValueOnce({ rows: [accesComplet] });

  const res = await request(app)
    .post('/api/parent/eleves/11/absences/abc/justifier')
    .send({ motif_justification: 'Rendez-vous médical' });

  expect(res.status).toBe(400);
  expect(pool.query).toHaveBeenCalledTimes(2);
});

test('POST justifier refuse un motif vide ou non textuel', async () => {
  pool.query
    .mockResolvedValueOnce({ rows: [profilParent] })
    .mockResolvedValueOnce({ rows: [accesComplet] });

  const res = await request(app)
    .post('/api/parent/eleves/11/absences/40/justifier')
    .send({ motif_justification: '   ' });

  expect(res.status).toBe(400);
  expect(pool.query).toHaveBeenCalledTimes(2);
});

test('POST justifier refuse un motif de plus de 1000 caractères', async () => {
  pool.query
    .mockResolvedValueOnce({ rows: [profilParent] })
    .mockResolvedValueOnce({ rows: [accesComplet] });

  const res = await request(app)
    .post('/api/parent/eleves/11/absences/40/justifier')
    .send({ motif_justification: 'a'.repeat(1001) });

  expect(res.status).toBe(400);
  expect(pool.query).toHaveBeenCalledTimes(2);
});

test('POST justifier retourne 404 si l’absence est introuvable ou déjà en attente', async () => {
  pool.query
    .mockResolvedValueOnce({ rows: [profilParent] })
    .mockResolvedValueOnce({ rows: [accesComplet] })
    .mockResolvedValueOnce({ rows: [] });

  const res = await request(app)
    .post('/api/parent/eleves/11/absences/40/justifier')
    .send({ motif_justification: 'Rendez-vous médical' });

  expect(res.status).toBe(404);
});

test('POST justifier retourne 503 si la base est indisponible', async () => {
  const erreur = new Error('Base indisponible');
  erreur.code = 'ECONNREFUSED';

  pool.query
    .mockResolvedValueOnce({ rows: [profilParent] })
    .mockResolvedValueOnce({ rows: [accesComplet] })
    .mockRejectedValueOnce(erreur);

  const res = await request(app)
    .post('/api/parent/eleves/11/absences/40/justifier')
    .send({ motif_justification: 'Rendez-vous médical' });

  expect(res.status).toBe(503);
});