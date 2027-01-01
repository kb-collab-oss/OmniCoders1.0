jest.mock('../src/middleware/audit', () => ({
  auditAccess: jest.fn((options) => {
    function auditMiddleware(req, res, next) {
      next();
    }
    auditMiddleware._auditOptions = options;
    return auditMiddleware;
  }),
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
    ['get', '/messages/recus', 'READ_MESSAGES_RECUS', 'message', null],
    ['get', '/messages/envoyes', 'READ_MESSAGES_ENVOYES', 'message', null],
    ['get', '/circulaires', 'READ_CIRCULAIRES', 'message', null],
    ['patch', '/messages/:messageId/lu', 'MARK_READ', 'message', 'messageId'],
    ['post', '/messages', 'SEND_MESSAGE', 'message', null],
  ];

  test('aucun middleware global router.use(authenticate, requireParent) ne reste actif', () => {
    const routes = parentRouter.stack.filter((layer) => layer.route);
    expect(routes).toHaveLength(14);
    expect(parentRouter.stack).toHaveLength(14);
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
