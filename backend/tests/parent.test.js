jest.mock('../src/config/db', () => ({
  query: jest.fn(),
  connect: jest.fn(),
}));

const pool = require('../src/config/db');
const {
  requireParent,
  verifierAccesEleve,
  parsePositiveInt,
} = require('../src/parent/parentAccess');

function creerResponse() {
  return {
    status: jest.fn().mockReturnThis(),
    json: jest.fn(),
  };
}

afterEach(() => {
  jest.clearAllMocks();
  pool.query.mockReset();
  pool.connect.mockReset();
});

test('parsePositiveInt valide uniquement les entiers positifs PostgreSQL', () => {
  expect(parsePositiveInt('42')).toBe(42);
  expect(parsePositiveInt('0')).toBeNull();
  expect(parsePositiveInt('-5')).toBeNull();
  expect(parsePositiveInt('12abc')).toBeNull();
  expect(parsePositiveInt('2147483648')).toBeNull();
  expect(parsePositiveInt(42)).toBeNull();
});

test('requireParent refuse un utilisateur qui n’est pas parent', async () => {
  const req = { user: { id: 1, role: 'enseignant', etablissement_id: 1 } };
  const res = creerResponse();
  const next = jest.fn();

  await requireParent(req, res, next);

  expect(res.status).toHaveBeenCalledWith(403);
  expect(pool.query).not.toHaveBeenCalled();
  expect(next).not.toHaveBeenCalled();
});

test('requireParent refuse un utilisateur sans JWT', async () => {
  const req = {};
  const res = creerResponse();
  const next = jest.fn();

  await requireParent(req, res, next);

  expect(res.status).toHaveBeenCalledWith(403);
  expect(pool.query).not.toHaveBeenCalled();
  expect(next).not.toHaveBeenCalled();
});

test('requireParent refuse un parent dont le compte est désactivé dans le JWT', async () => {
  const req = {
    user: { id: 1, role: 'parent', etablissement_id: 2, actif: false },
  };
  const res = creerResponse();
  const next = jest.fn();

  await requireParent(req, res, next);

  expect(res.status).toHaveBeenCalledWith(403);
  expect(res.json).toHaveBeenCalledWith({ error: 'Compte désactivé' });
  expect(pool.query).not.toHaveBeenCalled();
  expect(next).not.toHaveBeenCalled();
});

test('requireParent refuse un JWT sans établissement', async () => {
  const req = { user: { id: 1, role: 'parent' } };
  const res = creerResponse();
  const next = jest.fn();

  await requireParent(req, res, next);

  expect(res.status).toHaveBeenCalledWith(403);
  expect(pool.query).not.toHaveBeenCalled();
  expect(next).not.toHaveBeenCalled();
});

test('requireParent autorise un parent actif avec un profil existant', async () => {
  const profil = {
    id: 7,
    utilisateur_id: 1,
    etablissement_id: 2,
    nom: 'Haddad',
    prenom: 'Karim',
    telephone: '0550 00 00 01',
  };

  pool.query.mockResolvedValue({ rows: [profil] });

  const req = {
    user: { id: 1, role: 'parent', etablissement_id: 2 },
  };
  const res = creerResponse();
  const next = jest.fn();

  await requireParent(req, res, next);

  expect(pool.query).toHaveBeenCalledWith(
    expect.stringContaining('u.actif = TRUE'),
    [1, 2]
  );
  expect(req.parent).toEqual(profil);
  expect(next).toHaveBeenCalledTimes(1);
  expect(res.status).not.toHaveBeenCalled();
});

test('requireParent refuse un parent sans profil correspondant', async () => {
  pool.query.mockResolvedValue({ rows: [] });

  const req = {
    user: { id: 1, role: 'parent', etablissement_id: 2 },
  };
  const res = creerResponse();
  const next = jest.fn();

  await requireParent(req, res, next);

  expect(res.status).toHaveBeenCalledWith(403);
  expect(next).not.toHaveBeenCalled();
});

test('requireParent renvoie 503 si la base de données est indisponible', async () => {
  const erreur = new Error('Base indisponible');
  erreur.code = 'ECONNREFUSED';

  pool.query.mockRejectedValue(erreur);

  const req = {
    user: { id: 1, role: 'parent', etablissement_id: 2 },
    originalUrl: '/api/parent/eleves',
    method: 'GET',
  };
  const res = creerResponse();
  const next = jest.fn();

  await requireParent(req, res, next);

  expect(res.status).toHaveBeenCalledWith(503);
  expect(res.json).toHaveBeenCalledWith({
    error: 'Service temporairement indisponible',
  });
  expect(next).not.toHaveBeenCalled();
});

test('verifierAccesEleve refuse une requête sans req.parent', async () => {
  const req = { params: { eleveId: '4' } };
  const res = creerResponse();
  const next = jest.fn();

  await verifierAccesEleve(req, res, next);

  expect(res.status).toHaveBeenCalledWith(403);
  expect(pool.query).not.toHaveBeenCalled();
  expect(next).not.toHaveBeenCalled();
});

test('verifierAccesEleve refuse un identifiant élève invalide', async () => {
  const req = {
    parent: { id: 7, etablissement_id: 2 },
    params: { eleveId: 'abc' },
  };
  const res = creerResponse();
  const next = jest.fn();

  await verifierAccesEleve(req, res, next);

  expect(res.status).toHaveBeenCalledWith(400);
  expect(pool.query).not.toHaveBeenCalled();
  expect(next).not.toHaveBeenCalled();
});

test('verifierAccesEleve refuse un élève non lié ou sans droit_acces', async () => {
  pool.query.mockResolvedValue({ rows: [] });

  const req = {
    parent: { id: 7, etablissement_id: 2 },
    params: { eleveId: '99' },
  };
  const res = creerResponse();
  const next = jest.fn();

  await verifierAccesEleve(req, res, next);

  expect(pool.query).toHaveBeenCalledWith(
    expect.stringContaining('pe.droit_acces = TRUE'),
    [7, 99, 2]
  );
  expect(res.status).toHaveBeenCalledWith(403);
  expect(next).not.toHaveBeenCalled();
});

test('verifierAccesEleve attache req.eleveAccess pour un enfant autorisé', async () => {
  const acces = {
    parent_id: 7,
    eleve_id: 4,
    lien_parente: 'père',
    droit_acces: true,
    droit_justification: true,
    droit_signature: true,
    droit_messages: true,
  };

  pool.query.mockResolvedValue({ rows: [acces] });

  const req = {
    parent: { id: 7, etablissement_id: 2 },
    params: { eleveId: '4' },
  };
  const res = creerResponse();
  const next = jest.fn();

  await verifierAccesEleve(req, res, next);

  expect(req.eleveAccess).toEqual(acces);
  expect(next).toHaveBeenCalledTimes(1);
  expect(res.status).not.toHaveBeenCalled();
});

test('verifierAccesEleve renvoie 503 si la base est indisponible', async () => {
  const erreur = new Error('Base indisponible');
  erreur.code = 'ECONNREFUSED';

  pool.query.mockRejectedValue(erreur);

  const req = {
    parent: { id: 7, etablissement_id: 2 },
    params: { eleveId: '4' },
    originalUrl: '/api/parent/eleves/4/notes',
    method: 'GET',
  };
  const res = creerResponse();
  const next = jest.fn();

  await verifierAccesEleve(req, res, next);

  expect(res.status).toHaveBeenCalledWith(503);
  expect(next).not.toHaveBeenCalled();
});