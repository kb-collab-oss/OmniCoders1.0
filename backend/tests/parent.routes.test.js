jest.mock('../src/middleware/audit', () => ({
  auditAccess: jest.fn((options) => {
    function auditMiddleware(req, res, next) {
      next();
    }
    auditMiddleware._auditOptions = options;
    return auditMiddleware;
  }),
  persistAudit: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('../src/config/db', () => {
  const mockClient = {
    query: jest.fn(),
    release: jest.fn(),
  };

  return {
    query: jest.fn(),
    connect: jest.fn().mockResolvedValue(mockClient),
    __mockClient: mockClient,
  };
});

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
const client = pool.__mockClient;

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
  pool.connect.mockResolvedValue(client);
});

afterEach(() => {
  jest.clearAllMocks();
  pool.query.mockReset();
  pool.connect.mockReset();
  client.query.mockReset();
  client.release.mockReset();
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

test('GET /api/parent/eleves/:eleveId/devoirs retourne les devoirs non supprimés', async () => {
  const devoirs = [
    {
      id: 12,
      intitule: 'Exercices chapitre 3',
      contenu: 'Faire les exercices 1 à 5',
      echeance: '2026-11-10',
      cree_le: '2026-11-01T10:00:00.000Z',
      matiere: 'Mathématiques',
      enseignant_nom: 'Meziane',
      enseignant_prenom: 'Samira',
    },
  ];

  pool.query
    .mockResolvedValueOnce({ rows: [profilParent] })
    .mockResolvedValueOnce({ rows: [accesComplet] })
    .mockResolvedValueOnce({ rows: devoirs });

  const res = await request(app).get('/api/parent/eleves/11/devoirs');

  expect(res.status).toBe(200);
  expect(res.body).toEqual(devoirs);
  expect(pool.query).toHaveBeenNthCalledWith(
    3,
    expect.stringContaining('d.supprime_le IS NULL'),
    [11, 1]
  );
});

test('GET /api/parent/eleves/:eleveId/devoirs retourne 503 si la base est indisponible', async () => {
  const erreur = new Error('Base indisponible');
  erreur.code = 'ECONNREFUSED';

  pool.query
    .mockResolvedValueOnce({ rows: [profilParent] })
    .mockResolvedValueOnce({ rows: [accesComplet] })
    .mockRejectedValueOnce(erreur);

  const res = await request(app).get('/api/parent/eleves/11/devoirs');

  expect(res.status).toBe(503);
});

test('GET /api/parent/eleves/:eleveId/emploi-du-temps retourne l’emploi du temps', async () => {
  const edt = [
    {
      id: 7,
      jour: 'lundi',
      heure_debut: '08:00:00',
      heure_fin: '09:00:00',
      salle: 'B12',
      recurrence: 'hebdomadaire',
      matiere: 'Physique',
      enseignant_nom: 'Mansouri',
      enseignant_prenom: 'Ali',
    },
  ];

  pool.query
    .mockResolvedValueOnce({ rows: [profilParent] })
    .mockResolvedValueOnce({ rows: [accesComplet] })
    .mockResolvedValueOnce({ rows: edt });

  const res = await request(app).get('/api/parent/eleves/11/emploi-du-temps');

  expect(res.status).toBe(200);
  expect(res.body).toEqual(edt);
  expect(pool.query).toHaveBeenNthCalledWith(
    3,
    expect.stringContaining('CASE edt.jour'),
    [11, 1]
  );
});

test('GET /api/parent/eleves/:eleveId/autorisations retourne les autorisations de l’élève', async () => {
  const autorisations = [
    {
      id: 4,
      titre: 'Sortie musée',
      description: 'Visite encadrée',
      date_limite: '2026-12-01',
      eleve_id: 11,
      parent_id: null,
      reponse: 'en_attente',
      date_signature: null,
      createur: 'Samira Meziane',
    },
  ];

  pool.query
    .mockResolvedValueOnce({ rows: [profilParent] })
    .mockResolvedValueOnce({ rows: [accesComplet] })
    .mockResolvedValueOnce({ rows: autorisations });

  const res = await request(app).get('/api/parent/eleves/11/autorisations');

  expect(res.status).toBe(200);
  expect(res.body).toEqual(autorisations);
  expect(pool.query).toHaveBeenNthCalledWith(
    3,
    expect.stringContaining('u.etablissement_id = $2'),
    [11, 1]
  );
});

test('POST /api/parent/eleves/:eleveId/autorisations/:autorisationId/repondre enregistre la signature', async () => {
  const signature = {
    autorisation_id: 4,
    eleve_id: 11,
    parent_id: 5,
    reponse: 'accord',
    date_signature: '2026-11-20T10:00:00.000Z',
  };

  pool.query
    .mockResolvedValueOnce({ rows: [profilParent] })
    .mockResolvedValueOnce({ rows: [accesComplet] })
    .mockResolvedValueOnce({ rows: [signature] });

  const res = await request(app)
    .post('/api/parent/eleves/11/autorisations/4/repondre')
    .send({ reponse: 'accord' });

  expect(res.status).toBe(200);
  expect(res.body).toEqual(signature);
  expect(pool.query).toHaveBeenNthCalledWith(
    3,
    expect.stringContaining("ar.reponse = 'en_attente'"),
    ['accord', 5, 4, 11, 1]
  );
});

test('POST repondre refuse si le parent n’a pas droit_signature', async () => {
  pool.query
    .mockResolvedValueOnce({ rows: [profilParent] })
    .mockResolvedValueOnce({
      rows: [{ ...accesComplet, droit_signature: false }],
    });

  const res = await request(app)
    .post('/api/parent/eleves/11/autorisations/4/repondre')
    .send({ reponse: 'accord' });

  expect(res.status).toBe(403);
  expect(pool.query).toHaveBeenCalledTimes(2);
});

test('POST repondre refuse un identifiant d’autorisation invalide', async () => {
  pool.query
    .mockResolvedValueOnce({ rows: [profilParent] })
    .mockResolvedValueOnce({ rows: [accesComplet] });

  const res = await request(app)
    .post('/api/parent/eleves/11/autorisations/abc/repondre')
    .send({ reponse: 'accord' });

  expect(res.status).toBe(400);
  expect(pool.query).toHaveBeenCalledTimes(2);
});

test('POST repondre refuse une réponse invalide', async () => {
  pool.query
    .mockResolvedValueOnce({ rows: [profilParent] })
    .mockResolvedValueOnce({ rows: [accesComplet] });

  const res = await request(app)
    .post('/api/parent/eleves/11/autorisations/4/repondre')
    .send({ reponse: 'peut_etre' });

  expect(res.status).toBe(400);
  expect(pool.query).toHaveBeenCalledTimes(2);
});

test('POST repondre retourne 404 si l’autorisation est introuvable, expirée ou déjà signée', async () => {
  pool.query
    .mockResolvedValueOnce({ rows: [profilParent] })
    .mockResolvedValueOnce({ rows: [accesComplet] })
    .mockResolvedValueOnce({ rows: [] });

  const res = await request(app)
    .post('/api/parent/eleves/11/autorisations/4/repondre')
    .send({ reponse: 'refus' });

  expect(res.status).toBe(404);
});

test('GET /api/parent/eleves/:eleveId/incidents retourne uniquement les incidents visibles aux familles', async () => {
  const incidents = [
    {
      id: 9,
      type: 'recompense',
      date_incident: '2026-11-12',
      description: 'Participation exemplaire',
      gravite: null,
      declarant: 'Samira Meziane',
    },
  ];

  pool.query
    .mockResolvedValueOnce({ rows: [profilParent] })
    .mockResolvedValueOnce({ rows: [accesComplet] })
    .mockResolvedValueOnce({ rows: incidents });

  const res = await request(app).get('/api/parent/eleves/11/incidents');

  expect(res.status).toBe(200);
  expect(res.body).toEqual(incidents);
  expect(pool.query).toHaveBeenNthCalledWith(
    3,
    expect.stringContaining('i.visible_familles = TRUE'),
    [11, 1]
  );
  expect(pool.query).toHaveBeenNthCalledWith(
    3,
    expect.stringContaining('i.supprime_le IS NULL'),
    [11, 1]
  );
});

test('GET /api/parent/messages/recus retourne les messages reçus', async () => {
  const recus = [
    {
      id: 50,
      objet: 'Réunion',
      contenu: 'Rendez-vous jeudi',
      date_envoi: '2026-11-15T08:00:00.000Z',
      circulaire: false,
      lu: false,
      date_lecture: null,
      expediteur_id: 30,
      expediteur_role: 'enseignant',
      expediteur_email: 'prof@ecole.test',
      expediteur_nom: 'Samira Meziane',
    },
  ];

  pool.query
    .mockResolvedValueOnce({ rows: [profilParent] })
    .mockResolvedValueOnce({ rows: recus });

  const res = await request(app).get('/api/parent/messages/recus');

  expect(res.status).toBe(200);
  expect(res.body).toEqual(recus);
  expect(pool.query).toHaveBeenNthCalledWith(
    2,
    expect.stringContaining('md.utilisateur_id = $1'),
    [20, 1]
  );
});

test('GET /api/parent/messages/recus filtre par paramètre circulaire', async () => {
  pool.query
    .mockResolvedValueOnce({ rows: [profilParent] })
    .mockResolvedValueOnce({ rows: [] });

  const res = await request(app).get('/api/parent/messages/recus?circulaire=false');

  expect(res.status).toBe(200);
  expect(pool.query).toHaveBeenNthCalledWith(
    2,
    expect.stringContaining('AND m.circulaire = $3'),
    [20, 1, false]
  );
});

test('GET /api/parent/messages/recus refuse un paramètre circulaire invalide', async () => {
  pool.query.mockResolvedValueOnce({ rows: [profilParent] });

  const res = await request(app).get('/api/parent/messages/recus?circulaire=oui');

  expect(res.status).toBe(400);
  expect(pool.query).toHaveBeenCalledTimes(1);
});

test('GET /api/parent/circulaires retourne uniquement les circulaires reçues', async () => {
  const circulaires = [
    {
      id: 51,
      objet: 'Vacances scolaires',
      contenu: 'Calendrier des congés',
      date_envoi: '2026-11-16T09:00:00.000Z',
      circulaire: true,
      lu: false,
      date_lecture: null,
      expediteur_id: 2,
      expediteur_role: 'administration',
      expediteur_email: 'admin@ecole.test',
      expediteur_nom: 'admin@ecole.test',
    },
  ];

  pool.query
    .mockResolvedValueOnce({ rows: [profilParent] })
    .mockResolvedValueOnce({ rows: circulaires });

  const res = await request(app).get('/api/parent/circulaires');

  expect(res.status).toBe(200);
  expect(res.body).toEqual(circulaires);
  expect(pool.query).toHaveBeenNthCalledWith(
    2,
    expect.stringContaining('AND m.circulaire = $3'),
    [20, 1, true]
  );
});

test('GET /api/parent/messages/envoyes retourne les messages envoyés', async () => {
  const envoyes = [
    {
      id: 60,
      objet: 'Question',
      contenu: 'Bonjour',
      date_envoi: '2026-11-17T10:00:00.000Z',
      circulaire: false,
      destinataire_id: 30,
      lu: true,
      date_lecture: '2026-11-17T11:00:00.000Z',
      destinataire_role: 'enseignant',
      destinataire_email: 'prof@ecole.test',
      destinataire_nom: 'Samira Meziane',
    },
  ];

  pool.query
    .mockResolvedValueOnce({ rows: [profilParent] })
    .mockResolvedValueOnce({ rows: envoyes });

  const res = await request(app).get('/api/parent/messages/envoyes');

  expect(res.status).toBe(200);
  expect(res.body).toEqual(envoyes);
  expect(pool.query).toHaveBeenNthCalledWith(
    2,
    expect.stringContaining('m.expediteur_id = $1'),
    [20, 1]
  );
});

test('PATCH /api/parent/messages/:messageId/lu marque un message reçu comme lu', async () => {
  const maj = {
    message_id: 50,
    lu: true,
    date_lecture: '2026-11-18T08:30:00.000Z',
  };

  pool.query
    .mockResolvedValueOnce({ rows: [profilParent] })
    .mockResolvedValueOnce({ rows: [maj] });

  const res = await request(app).patch('/api/parent/messages/50/lu');

  expect(res.status).toBe(200);
  expect(res.body).toEqual(maj);
  expect(pool.query).toHaveBeenNthCalledWith(
    2,
    expect.stringContaining('COALESCE(md.date_lecture, now())'),
    [50, 20, 1]
  );
});

test('PATCH /api/parent/messages/:messageId/lu refuse un identifiant invalide', async () => {
  pool.query.mockResolvedValueOnce({ rows: [profilParent] });

  const res = await request(app).patch('/api/parent/messages/abc/lu');

  expect(res.status).toBe(400);
  expect(pool.query).toHaveBeenCalledTimes(1);
});

test('PATCH /api/parent/messages/:messageId/lu retourne 404 si le message est introuvable', async () => {
  pool.query
    .mockResolvedValueOnce({ rows: [profilParent] })
    .mockResolvedValueOnce({ rows: [] });

  const res = await request(app).patch('/api/parent/messages/999/lu');

  expect(res.status).toBe(404);
});

test('POST /api/parent/messages envoie un message à un destinataire autorisé', async () => {
  const msgCree = {
    id: 90,
    expediteur_id: 20,
    objet: 'Question devoir',
    contenu: 'Bonjour, pouvez-vous préciser la consigne ?',
    date_envoi: '2026-11-18T09:00:00.000Z',
    circulaire: false,
  };

  pool.query
    .mockResolvedValueOnce({ rows: [profilParent] })
    .mockResolvedValueOnce({ rows: [{ id: 30 }] });

  client.query
    .mockResolvedValueOnce({})
    .mockResolvedValueOnce({ rows: [msgCree] })
    .mockResolvedValueOnce({})
    .mockResolvedValueOnce({});

  const res = await request(app)
    .post('/api/parent/messages')
    .send({
      destinataire_id: 30,
      objet: '  Question devoir  ',
      contenu: '  Bonjour, pouvez-vous préciser la consigne ?  ',
    });

  expect(res.status).toBe(201);
  expect(res.body).toEqual({ ...msgCree, destinataire_id: 30 });
  expect(client.query).toHaveBeenNthCalledWith(1, 'BEGIN');
  expect(client.query).toHaveBeenNthCalledWith(
    2,
    expect.stringContaining('INSERT INTO message'),
    [20, 'Question devoir', 'Bonjour, pouvez-vous préciser la consigne ?']
  );
  expect(client.query).toHaveBeenNthCalledWith(
    3,
    expect.stringContaining('INSERT INTO message_destinataire'),
    [90, 30]
  );
  expect(client.query).toHaveBeenNthCalledWith(4, 'COMMIT');
  expect(client.release).toHaveBeenCalledTimes(1);
});

test('POST /api/parent/messages refuse de s’envoyer un message à soi-même', async () => {
  pool.query.mockResolvedValueOnce({ rows: [profilParent] });

  const res = await request(app)
    .post('/api/parent/messages')
    .send({ destinataire_id: 20, contenu: 'Test' });

  expect(res.status).toBe(400);
  expect(pool.query).toHaveBeenCalledTimes(1);
});

test('POST /api/parent/messages refuse un contenu vide', async () => {
  pool.query.mockResolvedValueOnce({ rows: [profilParent] });

  const res = await request(app)
    .post('/api/parent/messages')
    .send({ destinataire_id: 30, contenu: '   ' });

  expect(res.status).toBe(400);
  expect(pool.query).toHaveBeenCalledTimes(1);
});

test('POST /api/parent/messages refuse un contenu supérieur à 5000 caractères', async () => {
  pool.query.mockResolvedValueOnce({ rows: [profilParent] });

  const res = await request(app)
    .post('/api/parent/messages')
    .send({ destinataire_id: 30, contenu: 'a'.repeat(5001) });

  expect(res.status).toBe(400);
  expect(pool.query).toHaveBeenCalledTimes(1);
});

test('POST /api/parent/messages refuse un destinataire non autorisé ou sans droit_messages', async () => {
  pool.query
    .mockResolvedValueOnce({ rows: [profilParent] })
    .mockResolvedValueOnce({ rows: [] });

  const res = await request(app)
    .post('/api/parent/messages')
    .send({ destinataire_id: 99, contenu: 'Bonjour' });

  expect(res.status).toBe(403);
  expect(pool.connect).not.toHaveBeenCalled();
});

test('POST /api/parent/messages annule la transaction si une insertion échoue', async () => {
  const msgCree = {
    id: 91,
    expediteur_id: 20,
    objet: null,
    contenu: 'Bonjour',
    date_envoi: '2026-11-18T09:05:00.000Z',
    circulaire: false,
  };

  pool.query
    .mockResolvedValueOnce({ rows: [profilParent] })
    .mockResolvedValueOnce({ rows: [{ id: 30 }] });

  client.query
    .mockResolvedValueOnce({})
    .mockResolvedValueOnce({ rows: [msgCree] })
    .mockRejectedValueOnce(new Error('Erreur SQL'))
    .mockResolvedValueOnce({});

  const res = await request(app)
    .post('/api/parent/messages')
    .send({ destinataire_id: 30, contenu: 'Bonjour' });

  expect(res.status).toBe(500);
  expect(client.query).toHaveBeenCalledWith('ROLLBACK');
  expect(client.release).toHaveBeenCalledTimes(1);
});

test('POST /api/parent/messages retourne 503 si la base est indisponible', async () => {
  const erreur = new Error('Base indisponible');
  erreur.code = 'ECONNREFUSED';

  pool.query
    .mockResolvedValueOnce({ rows: [profilParent] })
    .mockRejectedValueOnce(erreur);

  const res = await request(app)
    .post('/api/parent/messages')
    .send({ destinataire_id: 30, contenu: 'Bonjour' });

  expect(res.status).toBe(503);
});

describe('Upload et consultation des pièces justificatives (multer)', () => {
  const { Buffer } = require('buffer');
  const fs = require('fs');
  const os = require('os');
  const nodePath = require('path');

  let tempDir;
  let previousJustificatifsDir;

  beforeEach(() => {
    previousJustificatifsDir = process.env.JUSTIFICATIFS_DIR;
    tempDir = fs.mkdtempSync(nodePath.join(os.tmpdir(), 'carnet-justif-test-'));
    process.env.JUSTIFICATIFS_DIR = tempDir;
  });

  afterEach(() => {
    if (previousJustificatifsDir === undefined) {
      delete process.env.JUSTIFICATIFS_DIR;
    } else {
      process.env.JUSTIFICATIFS_DIR = previousJustificatifsDir;
    }
    if (tempDir && fs.existsSync(tempDir)) {
      fs.rmSync(tempDir, { recursive: true, force: true });
    }
  });

  function listJustificatifs() {
    if (!fs.existsSync(tempDir)) return [];
    return fs.readdirSync(tempDir);
  }

  test('POST justifier accepte un PDF multipart, enregistre piece_jointe et écrit le fichier dans le dossier isolé', async () => {
    pool.query
      .mockResolvedValueOnce({ rows: [profilParent] })
      .mockResolvedValueOnce({ rows: [accesComplet] })
      .mockImplementationOnce((_sql, params) =>
        Promise.resolve({
          rows: [
            {
              id: 40,
              statut_justification: 'en_attente',
              motif_justification: params[1],
              piece_jointe: params[2],
              old_piece_jointe: null,
            },
          ],
        })
      );

    const res = await request(app)
      .post('/api/parent/eleves/11/absences/40/justifier')
      .field('motif_justification', '  Certificat médical  ')
      .attach('justificatif', Buffer.from('%PDF-1.4 certificat'), {
        filename: 'certificat.pdf',
        contentType: 'application/pdf',
      });

    expect(res.status).toBe(200);
    expect(res.body.motif_justification).toBe('Certificat médical');
    expect(res.body.piece_jointe).toMatch(/^justificatifs\/[0-9a-f-]+\.pdf$/);
    expect(res.body).not.toHaveProperty('old_piece_jointe');

    const savedPath = nodePath.join(
      tempDir,
      nodePath.basename(res.body.piece_jointe)
    );
    expect(fs.existsSync(savedPath)).toBe(true);
  });

  test('POST justifier supprime l’ancien justificatif du disque lors d’une re-justification', async () => {
    const oldFileName = 'ancien-justificatif.pdf';
    const oldFullPath = nodePath.join(tempDir, oldFileName);
    fs.writeFileSync(oldFullPath, '%PDF-1.4 ancien');

    pool.query
      .mockResolvedValueOnce({ rows: [profilParent] })
      .mockResolvedValueOnce({ rows: [accesComplet] })
      .mockImplementationOnce((_sql, params) =>
        Promise.resolve({
          rows: [
            {
              id: 40,
              statut_justification: 'en_attente',
              motif_justification: params[1],
              piece_jointe: params[2],
              old_piece_jointe: `justificatifs/${oldFileName}`,
            },
          ],
        })
      );

    const res = await request(app)
      .post('/api/parent/eleves/11/absences/40/justifier')
      .field('motif_justification', 'Nouveau certificat')
      .attach('justificatif', Buffer.from('%PDF-1.4 nouveau'), {
        filename: 'nouveau.pdf',
        contentType: 'application/pdf',
      });

    expect(res.status).toBe(200);
    expect(res.body).not.toHaveProperty('old_piece_jointe');
    expect(fs.existsSync(oldFullPath)).toBe(false);

    const newFullPath = nodePath.join(
      tempDir,
      nodePath.basename(res.body.piece_jointe)
    );
    expect(fs.existsSync(newFullPath)).toBe(true);
  });

  test('POST justifier refuse un type MIME non supporté sans toucher la base', async () => {
    pool.query
      .mockResolvedValueOnce({ rows: [profilParent] })
      .mockResolvedValueOnce({ rows: [accesComplet] });

    const res = await request(app)
      .post('/api/parent/eleves/11/absences/40/justifier')
      .field('motif_justification', 'Certificat')
      .attach('justificatif', Buffer.from('hello'), {
        filename: 'note.txt',
        contentType: 'text/plain',
      });

    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/Format de fichier non supporté/i);
    expect(pool.query).toHaveBeenCalledTimes(2);
    expect(listJustificatifs()).toEqual([]);
  });

  test('POST justifier refuse un fichier HTML/SVG déguisé en PDF (magic bytes)', async () => {
    pool.query
      .mockResolvedValueOnce({ rows: [profilParent] })
      .mockResolvedValueOnce({ rows: [accesComplet] });

    const res = await request(app)
      .post('/api/parent/eleves/11/absences/40/justifier')
      .field('motif_justification', 'Faux PDF')
      .attach('justificatif', Buffer.from('<svg onload="alert(1)"></svg>'), {
        filename: 'fake.pdf',
        contentType: 'application/pdf',
      });

    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/signature/i);
    expect(pool.query).toHaveBeenCalledTimes(2);
    expect(listJustificatifs()).toEqual([]);
  });

  test('POST justifier refuse une image PNG déclarée comme PDF', async () => {
    pool.query
      .mockResolvedValueOnce({ rows: [profilParent] })
      .mockResolvedValueOnce({ rows: [accesComplet] });

    const pngHeader = Buffer.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
    ]);

    const res = await request(app)
      .post('/api/parent/eleves/11/absences/40/justifier')
      .field('motif_justification', 'MIME inversé')
      .attach('justificatif', pngHeader, {
        filename: 'image.pdf',
        contentType: 'application/pdf',
      });

    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/ne correspond pas/i);
    expect(pool.query).toHaveBeenCalledTimes(2);
    expect(listJustificatifs()).toEqual([]);
  });

  test('POST justifier refuse un fichier supérieur à 5 Mo', async () => {
    pool.query
      .mockResolvedValueOnce({ rows: [profilParent] })
      .mockResolvedValueOnce({ rows: [accesComplet] });

    const oversized = Buffer.alloc(5 * 1024 * 1024 + 16, 0x41);

    const res = await request(app)
      .post('/api/parent/eleves/11/absences/40/justifier')
      .field('motif_justification', 'Certificat volumineux')
      .attach('justificatif', oversized, {
        filename: 'gros.pdf',
        contentType: 'application/pdf',
      });

    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/5 Mo/);
    expect(listJustificatifs()).toEqual([]);
  });

  test('POST justifier renvoie 400 si plusieurs fichiers sont envoyés', async () => {
    pool.query
      .mockResolvedValueOnce({ rows: [profilParent] })
      .mockResolvedValueOnce({ rows: [accesComplet] });

    const res = await request(app)
      .post('/api/parent/eleves/11/absences/40/justifier')
      .field('motif_justification', 'Deux fichiers')
      .attach('justificatif', Buffer.from('%PDF-1.4 un'), {
        filename: 'un.pdf',
        contentType: 'application/pdf',
      })
      .attach('justificatif', Buffer.from('%PDF-1.4 deux'), {
        filename: 'deux.pdf',
        contentType: 'application/pdf',
      });

    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/Un seul fichier|Champ de fichier invalide/i);
    expect(pool.query).toHaveBeenCalledTimes(2);
    expect(listJustificatifs()).toEqual([]);
  });

  test('POST justifier supprime le fichier uploadé si le motif est manquant ou l’absence introuvable', async () => {
    pool.query
      .mockResolvedValueOnce({ rows: [profilParent] })
      .mockResolvedValueOnce({ rows: [accesComplet] });

    const resEmpty = await request(app)
      .post('/api/parent/eleves/11/absences/40/justifier')
      .field('motif_justification', '   ')
      .attach('justificatif', Buffer.from('%PDF-1.4'), {
        filename: 'cert.pdf',
        contentType: 'application/pdf',
      });

    expect(resEmpty.status).toBe(400);
    expect(listJustificatifs()).toEqual([]);

    pool.query
      .mockResolvedValueOnce({ rows: [profilParent] })
      .mockResolvedValueOnce({ rows: [accesComplet] })
      .mockResolvedValueOnce({ rows: [] });

    const resNotFound = await request(app)
      .post('/api/parent/eleves/11/absences/999/justifier')
      .field('motif_justification', 'Absence introuvable')
      .attach('justificatif', Buffer.from('%PDF-1.4'), {
        filename: 'cert.pdf',
        contentType: 'application/pdf',
      });

    expect(resNotFound.status).toBe(404);
    expect(listJustificatifs()).toEqual([]);
  });

  test('POST justifier refuse un upload multipart si droit_justification est false', async () => {
    pool.query
      .mockResolvedValueOnce({ rows: [profilParent] })
      .mockResolvedValueOnce({
        rows: [{ ...accesComplet, droit_justification: false }],
      });

    const res = await request(app)
      .post('/api/parent/eleves/11/absences/40/justifier')
      .field('motif_justification', 'Certificat')
      .attach('justificatif', Buffer.from('%PDF-1.4'), {
        filename: 'cert.pdf',
        contentType: 'application/pdf',
      });

    expect(res.status).toBe(403);
    expect(listJustificatifs()).toEqual([]);
  });

  test('GET /api/parent/eleves/:eleveId/absences/:absenceId/justificatif renvoie le fichier avec en-têtes sécurisés', async () => {
    const fileName = 'sample-justificatif.pdf';
    const fullPath = nodePath.join(tempDir, fileName);
    fs.writeFileSync(fullPath, '%PDF-1.4 sample');

    pool.query
      .mockResolvedValueOnce({ rows: [profilParent] })
      .mockResolvedValueOnce({ rows: [accesComplet] })
      .mockResolvedValueOnce({
        rows: [{ piece_jointe: `justificatifs/${fileName}` }],
      });

    const res = await request(app).get(
      '/api/parent/eleves/11/absences/40/justificatif'
    );

    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/application\/pdf/);
    expect(res.headers['cache-control']).toMatch(/private/);
    expect(res.headers['cache-control']).toMatch(/no-store/);
    expect(res.headers['pragma']).toBe('no-cache');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['content-disposition']).toMatch(
      /^attachment; filename="sample-justificatif\.pdf"$/
    );

    const { persistAudit } = require('../src/middleware/audit');
    expect(persistAudit).toHaveBeenCalledWith(
      expect.anything(),
      200,
      'READ_JUSTIFICATIF_ABSENCE',
      'absence',
      40,
      { piece_jointe: fileName }
    );
  });

  test('GET justificatif retourne 400 pour un identifiant invalide et 404 si absent en base ou sur disque', async () => {
    pool.query
      .mockResolvedValueOnce({ rows: [profilParent] })
      .mockResolvedValueOnce({ rows: [accesComplet] });

    const resBadId = await request(app).get(
      '/api/parent/eleves/11/absences/abc/justificatif'
    );
    expect(resBadId.status).toBe(400);

    pool.query
      .mockResolvedValueOnce({ rows: [profilParent] })
      .mockResolvedValueOnce({ rows: [accesComplet] })
      .mockResolvedValueOnce({ rows: [{ piece_jointe: null }] });

    const resNoFile = await request(app).get(
      '/api/parent/eleves/11/absences/40/justificatif'
    );
    expect(resNoFile.status).toBe(404);

    pool.query
      .mockResolvedValueOnce({ rows: [profilParent] })
      .mockResolvedValueOnce({ rows: [accesComplet] })
      .mockResolvedValueOnce({
        rows: [{ piece_jointe: 'justificatifs/manquant.pdf' }],
      });

    const resMissingDisk = await request(app).get(
      '/api/parent/eleves/11/absences/40/justificatif'
    );
    expect(resMissingDisk.status).toBe(404);
    expect(resMissingDisk.headers['content-disposition']).toBeUndefined();
  });
});

describe('Ordre des jours de l’emploi du temps', () => {
  test('GET emploi-du-temps trie dimanche en premier (semaine dimanche-jeudi)', async () => {
    pool.query
      .mockResolvedValueOnce({ rows: [profilParent] })
      .mockResolvedValueOnce({ rows: [accesComplet] })
      .mockResolvedValueOnce({ rows: [] });

    const res = await request(app).get('/api/parent/eleves/11/emploi-du-temps');
    expect(res.status).toBe(200);

    const edtSql = pool.query.mock.calls[2][0];
    expect(edtSql).toMatch(/WHEN\s+'dimanche'\s+THEN\s+1/i);
    expect(edtSql).toMatch(/WHEN\s+'lundi'\s+THEN\s+2/i);
    expect(edtSql).toMatch(/WHEN\s+'jeudi'\s+THEN\s+5/i);
    expect(edtSql).toMatch(/WHEN\s+'samedi'\s+THEN\s+7/i);
  });
});
describe('GET /api/parent/destinataires', () => {
  test('retourne la liste des destinataires autorisés (administration + enseignants)', async () => {
    const destinataires = [
      {
        id: 1,
        role: 'administration',
        email: 'admin@ecole.test',
        nom: 'Administration',
        details: 'Administration / Vie scolaire',
        eleve_ids: [],
      },
      {
        id: 30,
        role: 'enseignant',
        email: 'prof@ecole.test',
        nom: 'Samir Benali',
        details: 'Mathématiques',
        eleve_ids: [11],
      },
    ];

    pool.query
      .mockResolvedValueOnce({ rows: [profilParent] })
      .mockResolvedValueOnce({ rows: destinataires });

    const res = await request(app).get('/api/parent/destinataires');

    expect(res.status).toBe(200);
    expect(res.body).toEqual(destinataires);
    expect(pool.query).toHaveBeenLastCalledWith(expect.any(String), [5, 1]);
  });

  test('retourne 503 si la base est indisponible', async () => {
    const erreur = new Error('Base indisponible');
    erreur.code = 'ECONNREFUSED';

    pool.query
      .mockResolvedValueOnce({ rows: [profilParent] })
      .mockRejectedValueOnce(erreur);

    const res = await request(app).get('/api/parent/destinataires');
    expect(res.status).toBe(503);
  });
});

describe('Audit logging (ordre des middlewares et configuration)', () => {
  const parentRouter = require('../src/parent/parent');
  const { authenticate } = require('../src/middleware/auth');
  const { requireParent } = require('../src/parent/parentAccess');

  const expectedAuditRoutes = [
    ['get', '/eleves', 'READ_ENFANTS', 'eleve', null],
    ['get', '/eleves/:eleveId/notes', 'LECTURE_NOTES', 'note', 'eleveId'],
    ['get', '/eleves/:eleveId/absences', 'LECTURE_ABSENCES', 'absence', 'eleveId'],
    [
      'post',
      '/eleves/:eleveId/absences/:absenceId/justifier',
      'JUSTIFIER_ABSENCE',
      'absence',
      'absenceId',
    ],
    [
      'get',
      '/eleves/:eleveId/absences/:absenceId/justificatif',
      'READ_JUSTIFICATIF_ABSENCE',
      'absence',
      'absenceId',
    ],
    ['get', '/eleves/:eleveId/devoirs', 'LECTURE_DEVOIRS', 'devoir', 'eleveId'],
    [
      'get',
      '/eleves/:eleveId/emploi-du-temps',
      'LECTURE_EMPLOI_DU_TEMPS',
      'emploi_du_temps',
      'eleveId',
    ],
    ['get', '/eleves/:eleveId/autorisations', 'LECTURE_AUTORISATIONS', 'autorisation', 'eleveId'],
    [
      'post',
      '/eleves/:eleveId/autorisations/:autorisationId/repondre',
      'SIGNER_AUTORISATION',
      'autorisation',
      'autorisationId',
    ],
    ['get', '/eleves/:eleveId/incidents', 'LECTURE_INCIDENTS', 'incident', 'eleveId'],
    ['get', '/destinataires', 'READ_DESTINATAIRES', 'utilisateur', null],
    ['get', '/messages/recus', 'READ_MESSAGES_RECUS', 'message', null],
    ['get', '/messages/envoyes', 'READ_MESSAGES_ENVOYES', 'message', null],
    ['get', '/circulaires', 'READ_CIRCULAIRES', 'message', null],
    ['patch', '/messages/:messageId/lu', 'MARK_READ', 'message', 'messageId'],
    ['post', '/messages', 'SEND_MESSAGE', 'message', null],
  ];

  test('aucun middleware global router.use(authenticate, requireParent) ne reste actif', () => {
    const routes = parentRouter.stack.filter((layer) => layer.route);
    expect(routes).toHaveLength(16);
    expect(parentRouter.stack).toHaveLength(16);
  });

  test.each(expectedAuditRoutes)(
    '%s %s place auditAccess avant authenticate avec la bonne config (%s)',
    (method, path, action, ressource, idParam) => {
      const layer = parentRouter.stack.find(
        (l) => l.route && l.route.path === path && l.route.methods[method]
      );
      expect(layer).toBeDefined();

      const handlers = layer.route.stack.map((s) => s.handle);
      expect(handlers[0].name).toBe('auditMiddleware');
      expect(handlers[1]).toBe(authenticate);
      expect(handlers[2]).toBe(requireParent);

      const opts = handlers[0]._auditOptions;
      expect(opts).toMatchObject({ action, ressource });

      if (idParam) {
        expect(typeof opts.getResourceId).toBe('function');
        expect(opts.getResourceId({ params: { [idParam]: '42' } })).toBe('42');
      }
    }
  );
});
