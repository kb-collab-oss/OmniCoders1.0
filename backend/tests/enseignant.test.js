jest.mock('../src/config/db', () => ({
  query: jest.fn(),
  connect: jest.fn()
}));

const pool = require('../src/config/db');
const { requireEnseignant } = require('../src/middleware/enseignant');

function creerResponse() {
  return {
    status: jest.fn().mockReturnThis(),
    json: jest.fn()
  };
}

afterEach(() => {
  jest.clearAllMocks();
  pool.query.mockReset();
  pool.connect.mockReset();
});

test('refuse un utilisateur qui n’est pas enseignant', async () => {
  const req = { user: { id: 1, role: 'parent', etablissement_id: 1 } };
  const res = creerResponse();
  const next = jest.fn();

  await requireEnseignant(req, res, next);

  expect(res.status).toHaveBeenCalledWith(403);
  expect(pool.query).not.toHaveBeenCalled();
  expect(next).not.toHaveBeenCalled();
});

test('refuse un utilisateur sans JWT', async () => {
  const req = {};
  const res = creerResponse();
  const next = jest.fn();

  await requireEnseignant(req, res, next);

  expect(res.status).toHaveBeenCalledWith(403);
  expect(pool.query).not.toHaveBeenCalled();
  expect(next).not.toHaveBeenCalled();
});

test('refuse un enseignant dont le compte est désactivé dans le JWT', async () => {
  const req = {
    user: {
      id: 1,
      role: 'enseignant',
      etablissement_id: 2,
      actif: false
    }
  };
  const res = creerResponse();
  const next = jest.fn();

  await requireEnseignant(req, res, next);

  expect(res.status).toHaveBeenCalledWith(403);
  expect(res.json).toHaveBeenCalledWith({
    error: 'Compte désactivé'
  });
  expect(pool.query).not.toHaveBeenCalled();
  expect(next).not.toHaveBeenCalled();
});

test('refuse un JWT sans établissement', async () => {
  const req = { user: { id: 1, role: 'enseignant' } };
  const res = creerResponse();
  const next = jest.fn();

  await requireEnseignant(req, res, next);

  expect(res.status).toHaveBeenCalledWith(403);
  expect(pool.query).not.toHaveBeenCalled();
  expect(next).not.toHaveBeenCalled();
});

test('autorise un enseignant actif avec un profil existant', async () => {
  const profil = {
    id: 10,
    utilisateur_id: 1,
    etablissement_id: 2,
    nom: 'Meziane',
    prenom: 'Samira'
  };

  pool.query.mockResolvedValue({ rows: [profil] });

  const req = {
    user: { id: 1, role: 'enseignant', etablissement_id: 2 }
  };
  const res = creerResponse();
  const next = jest.fn();

  await requireEnseignant(req, res, next);

  expect(pool.query).toHaveBeenCalledWith(
    expect.stringContaining('u.actif = TRUE'),
    [1, 2]
  );
  expect(req.enseignant).toEqual(profil);
  expect(next).toHaveBeenCalledTimes(1);
  expect(res.status).not.toHaveBeenCalled();
});

test('refuse un enseignant sans profil correspondant', async () => {
  pool.query.mockResolvedValue({ rows: [] });

  const req = {
    user: { id: 1, role: 'enseignant', etablissement_id: 2 }
  };
  const res = creerResponse();
  const next = jest.fn();

  await requireEnseignant(req, res, next);

  expect(res.status).toHaveBeenCalledWith(403);
  expect(next).not.toHaveBeenCalled();
});

test('renvoie 503 si la base de données est indisponible', async () => {
  const erreur = new Error('Base indisponible');
  erreur.code = 'ECONNREFUSED';

  pool.query.mockRejectedValue(erreur);

  const req = {
    user: { id: 1, role: 'enseignant', etablissement_id: 2 }
  };
  const res = creerResponse();
  const next = jest.fn();

  await requireEnseignant(req, res, next);

  expect(res.status).toHaveBeenCalledWith(503);
  expect(res.json).toHaveBeenCalledWith({
    error: 'Service temporairement indisponible'
  });
  expect(next).not.toHaveBeenCalled();
});
