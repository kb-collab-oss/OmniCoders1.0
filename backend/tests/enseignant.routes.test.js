jest.mock('../src/middleware/audit', () => ({
  auditAccess: jest.fn(() => (req, res, next) => next())
}));
jest.mock('../src/config/db', () => {
  const mockClient = {
    query: jest.fn(),
    release: jest.fn()
  };

  return {
    query: jest.fn(),
    connect: jest.fn().mockResolvedValue(mockClient),
    __mockClient: mockClient
  };
});

// Utilisateur simulé : modifiable dans chaque test pour vérifier les accès.
let mockAuthenticatedUser = {
  id: 10,
  role: 'enseignant',
  etablissement_id: 3,
  actif: true
};

jest.mock('../src/middleware/auth', () => {
  const actual = jest.requireActual('../src/middleware/auth');

  return {
    ...actual,
    authenticate: (req, res, next) => {
      req.user = mockAuthenticatedUser;
      next();
    }
  };
});

const request = require('supertest');
const app = require('../src/app');
const pool = require('../src/config/db');
const client = pool.__mockClient;

const profilEnseignant = {
  id: 2,
  utilisateur_id: 10,
  etablissement_id: 3,
  nom: 'Meziane',
  prenom: 'Samira',
  specialites: 'Mathématiques'
};

const noteCreee = {
  id: 8,
  eleve_id: 4,
  matiere_id: 2,
  periode_id: 4,
  intitule: 'Contrôle automatisé',
  valeur: '15.00',
  bareme: '20.00',
  coefficient: '1.00',
  publiee: false
};

const corpsNote = {
  eleveId: 4,
  matiereId: 2,
  periodeId: 4,
  intitule: 'Contrôle automatisé',
  valeur: 15,
  bareme: 20,
  coefficient: 1,
  dateEvaluation: '2026-12-20',
  type: 'controle',
  statut: 'normale',
  appreciation: 'Bon travail'
};

const corpsModification = {
  intitule: 'Contrôle automatisé modifié',
  valeur: 17,
  bareme: 20,
  coefficient: 1,
  dateEvaluation: '2026-12-20',
  type: 'controle',
  statut: 'normale',
  appreciation: 'Très bon travail'
};

const devoirCree = {
  id: 1,
  classe_id: 3,
  matiere_id: 2,
  enseignant_id: 2,
  intitule: 'Exercices sur les fonctions',
  contenu: 'Faire les exercices 1 à 5',
  echeance: '2026-12-28'
};

const corpsDevoir = {
  matiereId: 2,
  intitule: 'Exercices sur les fonctions',
  contenu: 'Faire les exercices 1 à 5',
  echeance: '2026-12-28'
};

beforeEach(() => {
  jest.clearAllMocks();

  mockAuthenticatedUser = {
    id: 10,
    role: 'enseignant',
    etablissement_id: 3,
    actif: true
  };

  pool.query.mockReset();
  pool.connect.mockReset();

  client.query.mockReset();
  client.release.mockReset();

  pool.connect.mockResolvedValue(client);

  pool.query.mockResolvedValueOnce({
    rows: [profilEnseignant]
  });
});
afterEach(() => {
  // clearAllMocks seul ne vide pas les réponses mockResolvedValueOnce.
  jest.clearAllMocks();
  pool.query.mockReset();
  pool.connect.mockReset();
  client.query.mockReset();
  client.release.mockReset();
});

// ======================================================
// TESTS NOTES
// ======================================================

test('ajoute une note non publiée pour un élève autorisé', async () => {
  pool.query
    .mockResolvedValueOnce({
      rows: [{ eleve_id: 4, matiere_id: 2, periode_id: 4 }]
    })
    .mockResolvedValueOnce({
      rows: [noteCreee]
    });

  const response = await request(app)
    .post('/api/enseignant/classes/3/notes')
    .send(corpsNote);

  expect(response.status).toBe(201);
  expect(response.body.note.publiee).toBe(false);
  expect(response.body.note.id).toBe(8);

  const insertion = pool.query.mock.calls.find(
    ([sql]) => sql.includes('INSERT INTO note')
  );

  expect(insertion).toBeDefined();
  expect(insertion[1][2]).toBe(2);
});

test('refuse une note supérieure au barème', async () => {
  const response = await request(app)
    .post('/api/enseignant/classes/3/notes')
    .send({
      ...corpsNote,
      valeur: 25
    });

  expect(response.status).toBe(400);
  expect(pool.query).not.toHaveBeenCalledWith(   expect.stringContaining('INSERT INTO note'),   expect.anything() );
});

test('refuse un élève ou une matière non autorisé', async () => {
  pool.query.mockResolvedValueOnce({
    rows: []
  });

  const response = await request(app)
    .post('/api/enseignant/classes/3/notes')
    .send(corpsNote);

  expect(response.status).toBe(403);
  expect(pool.query).not.toHaveBeenCalledWith(
  expect.stringContaining('INSERT INTO note'),
  expect.anything()
);
});

test('modifie une note non publiée appartenant à l’enseignant', async () => {
  pool.query.mockResolvedValueOnce({
    rows: [{
      ...noteCreee,
      intitule: 'Contrôle automatisé modifié',
      valeur: '17.00'
    }]
  });

  const response = await request(app)
    .put('/api/enseignant/classes/3/notes/8')
    .send(corpsModification);

  expect(response.status).toBe(200);
  expect(response.body.note.intitule).toBe('Contrôle automatisé modifié');
  expect(response.body.note.valeur).toBe('17.00');
  expect(pool.query).toHaveBeenCalledTimes(2);

  const modification = pool.query.mock.calls[1];

  expect(modification[0]).toContain('UPDATE note');
  expect(modification[1][8]).toBe(2);
  expect(modification[1][10]).toBe(8);
});

test('refuse de modifier une note publiée ou non autorisée', async () => {
  pool.query.mockResolvedValueOnce({
    rows: []
  });

  const response = await request(app)
    .put('/api/enseignant/classes/3/notes/8')
    .send(corpsModification);

  expect(response.status).toBe(403);
  expect(pool.query).toHaveBeenCalledTimes(2);
});

test('refuse de modifier une note supérieure au barème', async () => {
  const response = await request(app)
    .put('/api/enseignant/classes/3/notes/8')
    .send({
      ...corpsModification,
      valeur: 25
    });

  expect(response.status).toBe(400);
  expect(pool.query).toHaveBeenCalledTimes(1);
});

test('publie une note non publiée appartenant à l’enseignant', async () => {
  pool.query.mockResolvedValueOnce({
    rows: [{
      ...noteCreee,
      publiee: true,
      date_publication: '2026-12-22'
    }]
  });

  const response = await request(app)
    .put('/api/enseignant/classes/3/notes/8/publier');

  expect(response.status).toBe(200);
  expect(response.body.note.publiee).toBe(true);
  expect(response.body.message).toBe('Note publiée avec succès.');
  expect(pool.query).toHaveBeenCalledTimes(2);

  const publication = pool.query.mock.calls[1];

  expect(publication[0]).toContain('UPDATE note');
  expect(publication[0]).toContain('date_publication = CURRENT_DATE');
  expect(publication[1]).toEqual([2, 8, 3, 3]);
});

test('refuse de publier une note déjà publiée ou non autorisée', async () => {
  pool.query.mockResolvedValueOnce({
    rows: []
  });

  const response = await request(app)
    .put('/api/enseignant/classes/3/notes/8/publier');

  expect(response.status).toBe(403);
  expect(pool.query).toHaveBeenCalledTimes(2);
});

test('refuse un identifiant invalide pour la publication', async () => {
  const response = await request(app)
    .put('/api/enseignant/classes/abc/notes/8/publier');

  expect(response.status).toBe(400);
  expect(pool.query).toHaveBeenCalledTimes(1);
});

// ======================================================
// TESTS APPRECIATIONS
// ======================================================

test('refuse une appréciation qui n’est pas un texte lors de la création', async () => {
  const response = await request(app)
    .post('/api/enseignant/classes/3/notes')
    .send({
      ...corpsNote,
      appreciation: { texte: 'Bon travail' }
    });

  expect(response.status).toBe(400);
  expect(pool.query).toHaveBeenCalledTimes(1);
});

test('refuse une appréciation de plus de 1000 caractères lors de la création', async () => {
  const response = await request(app)
    .post('/api/enseignant/classes/3/notes')
    .send({
      ...corpsNote,
      appreciation: 'A'.repeat(1001)
    });

  expect(response.status).toBe(400);
  expect(pool.query).toHaveBeenCalledTimes(1);
});

test('enregistre une appréciation nettoyée lors de la création', async () => {
  pool.query
    .mockResolvedValueOnce({
      rows: [{ eleve_id: 4, matiere_id: 2, periode_id: 4 }]
    })
    .mockResolvedValueOnce({
      rows: [{ ...noteCreee, appreciation: 'Bon travail' }]
    });

  const response = await request(app)
    .post('/api/enseignant/classes/3/notes')
    .send({
      ...corpsNote,
      appreciation: '  Bon travail  '
    });

  expect(response.status).toBe(201);

  const insertion = pool.query.mock.calls[2];
  expect(insertion[1][11]).toBe('Bon travail');
});

test('transforme une appréciation vide en null lors de la création', async () => {
  pool.query
    .mockResolvedValueOnce({
      rows: [{ eleve_id: 4, matiere_id: 2, periode_id: 4 }]
    })
    .mockResolvedValueOnce({
      rows: [{ ...noteCreee, appreciation: null }]
    });

  const response = await request(app)
    .post('/api/enseignant/classes/3/notes')
    .send({
      ...corpsNote,
      appreciation: '   '
    });

  expect(response.status).toBe(201);

  const insertion = pool.query.mock.calls[2];
  expect(insertion[1][11]).toBe(null);
});

test('refuse une appréciation qui n’est pas un texte lors de la modification', async () => {
  const response = await request(app)
    .put('/api/enseignant/classes/3/notes/8')
    .send({
      ...corpsModification,
      appreciation: 123
    });

  expect(response.status).toBe(400);
  expect(pool.query).toHaveBeenCalledTimes(1);
});

test('refuse une appréciation de plus de 1000 caractères lors de la modification', async () => {
  const response = await request(app)
    .put('/api/enseignant/classes/3/notes/8')
    .send({
      ...corpsModification,
      appreciation: 'A'.repeat(1001)
    });

  expect(response.status).toBe(400);
  expect(pool.query).toHaveBeenCalledTimes(1);
});

test('enregistre une appréciation nettoyée lors de la modification', async () => {
  pool.query.mockResolvedValueOnce({
    rows: [{
      ...noteCreee,
      appreciation: 'Très bon travail'
    }]
  });

  const response = await request(app)
    .put('/api/enseignant/classes/3/notes/8')
    .send({
      ...corpsModification,
      appreciation: '  Très bon travail  '
    });

  expect(response.status).toBe(200);

  const modification = pool.query.mock.calls[1];
  expect(modification[1][7]).toBe('Très bon travail');
});

// ======================================================
// TESTS ABSENCES
// ======================================================

test('récupère les absences des élèves de la classe autorisée', async () => {
  pool.query.mockResolvedValueOnce({
    rows: [{
      absence_id: 3,
      eleve_id: 4,
      nom_eleve: 'Haddad',
      prenom_eleve: 'Yacine',
      type: 'absence',
      statut_justification: 'non_justifiee'
    }]
  });

  const response = await request(app)
    .get('/api/enseignant/classes/3/absences');

  expect(response.status).toBe(200);
  expect(response.body.absences).toHaveLength(1);
  expect(response.body.absences[0].eleve_id).toBe(4);
  expect(pool.query).toHaveBeenCalledTimes(2);
});

test('enregistre une absence pour un élève autorisé', async () => {
  pool.query
    .mockResolvedValueOnce({
      rows: [{ id: 4 }]
    })
    .mockResolvedValueOnce({
      rows: [{
        id: 9,
        eleve_id: 4,
        enseignant_id: 2,
        type: 'absence',
        statut_justification: 'non_justifiee'
      }]
    });

  const response = await request(app)
    .post('/api/enseignant/classes/3/absences')
    .send({
      eleveId: 4,
      dateAbsence: '2026-12-19',
      creneau: '08:00-09:00',
      type: 'absence',
      motif: 'Test automatisé'
    });

  expect(response.status).toBe(201);
  expect(response.body.absence.eleve_id).toBe(4);
  expect(response.body.absence.enseignant_id).toBe(2);
  expect(pool.query).toHaveBeenCalledTimes(3);

  const insertion = pool.query.mock.calls[2];

  expect(insertion[0]).toContain('INSERT INTO absence');
  expect(insertion[1][0]).toBe(4);
  expect(insertion[1][1]).toBe(2);
});

test('refuse une absence pour un élève non autorisé', async () => {
  pool.query.mockResolvedValueOnce({
    rows: []
  });

  const response = await request(app)
    .post('/api/enseignant/classes/4/absences')
    .send({
      eleveId: 6,
      dateAbsence: '2026-12-19',
      type: 'absence'
    });

  expect(response.status).toBe(403);
  expect(pool.query).toHaveBeenCalledTimes(2);
});

test('refuse un type d’absence invalide', async () => {
  const response = await request(app)
    .post('/api/enseignant/classes/3/absences')
    .send({
      eleveId: 4,
      dateAbsence: '2026-12-19',
      type: 'conge'
    });

  expect(response.status).toBe(400);
  expect(pool.query).toHaveBeenCalledTimes(1);
});

// ======================================================
// TESTS DEVOIRS
// ======================================================

test('consulte les devoirs de sa classe', async () => {
  pool.query
    .mockResolvedValueOnce({
      rows: [{ id: 3 }]
    })
    .mockResolvedValueOnce({
      rows: [devoirCree]
    });

  const response = await request(app)
    .get('/api/enseignant/classes/3/devoirs');

  expect(response.status).toBe(200);
  expect(response.body.devoirs).toHaveLength(1);
  expect(response.body.devoirs[0].intitule)
    .toBe('Exercices sur les fonctions');

  expect(pool.query).toHaveBeenCalledTimes(3);

  expect(pool.query.mock.calls[1][1]).toEqual([2, 3, 3]);
  expect(pool.query.mock.calls[2][1]).toEqual([3, 2, 3]);
});

test('refuse de consulter les devoirs d’une classe non affectée', async () => {
  pool.query.mockResolvedValueOnce({
    rows: []
  });

  const response = await request(app)
    .get('/api/enseignant/classes/4/devoirs');

  expect(response.status).toBe(403);
  expect(pool.query).toHaveBeenCalledTimes(2);
});

test('refuse un identifiant de classe invalide pour les devoirs', async () => {
  const response = await request(app)
    .get('/api/enseignant/classes/abc/devoirs');

  expect(response.status).toBe(400);
  expect(pool.query).toHaveBeenCalledTimes(1);
});

test('crée un devoir pour une matière autorisée', async () => {
  pool.query
    .mockResolvedValueOnce({
      rows: [{ id: 3 }]
    })
    .mockResolvedValueOnce({
      rows: [devoirCree]
    });

  const response = await request(app)
    .post('/api/enseignant/classes/3/devoirs')
    .send(corpsDevoir);

  expect(response.status).toBe(201);
  expect(response.body.devoir.id).toBe(1);
  expect(response.body.devoir.enseignant_id).toBe(2);
  expect(pool.query).toHaveBeenCalledTimes(3);

  const insertion = pool.query.mock.calls[2];

  expect(insertion[0]).toContain('INSERT INTO devoir');
  expect(insertion[1][0]).toBe(3);
  expect(insertion[1][1]).toBe(2);
  expect(insertion[1][2]).toBe(2);
});

test('refuse de créer un devoir dans une classe ou matière non autorisée', async () => {
  pool.query.mockResolvedValueOnce({
    rows: []
  });

  const response = await request(app)
    .post('/api/enseignant/classes/4/devoirs')
    .send(corpsDevoir);

  expect(response.status).toBe(403);
  expect(pool.query).toHaveBeenCalledTimes(2);
});

test('refuse un devoir avec une date invalide', async () => {
  const response = await request(app)
    .post('/api/enseignant/classes/3/devoirs')
    .send({
      ...corpsDevoir,
      echeance: '2026-02-30'
    });

  expect(response.status).toBe(400);
  expect(pool.query).toHaveBeenCalledTimes(1);
});

test('modifie un devoir appartenant à l’enseignant', async () => {
  const devoirModifie = {
    ...devoirCree,
    intitule: 'Exercices modifiés'
  };

  pool.query.mockResolvedValueOnce({
    rows: [devoirModifie]
  });

  const response = await request(app)
    .put('/api/enseignant/classes/3/devoirs/1')
    .send({
      ...corpsDevoir,
      intitule: 'Exercices modifiés'
    });

  expect(response.status).toBe(200);
  expect(response.body.devoir.intitule).toBe('Exercices modifiés');
  expect(pool.query).toHaveBeenCalledTimes(2);

  const modification = pool.query.mock.calls[1];

  expect(modification[0]).toContain('UPDATE devoir');
  expect(modification[1][4]).toBe(2);
  expect(modification[1][5]).toBe(3);
  expect(modification[1][6]).toBe(1);
  expect(modification[1][7]).toBe(3);
});

test('refuse de modifier un devoir qui ne lui appartient pas', async () => {
  pool.query.mockResolvedValueOnce({
    rows: []
  });

  const response = await request(app)
    .put('/api/enseignant/classes/3/devoirs/99')
    .send(corpsDevoir);

  expect(response.status).toBe(403);
  expect(pool.query).toHaveBeenCalledTimes(2);
});

// ======================================================
// TESTS EMPLOI DU TEMPS
// ======================================================

test('consulte son emploi du temps', async () => {
  const creneau = {
    id: 1,
    classe_id: 3,
    classe: '3ème A',
    matiere_id: 2,
    matiere: 'Mathématiques',
    jour: 'lundi',
    heure_debut: '08:00:00',
    heure_fin: '09:00:00',
    salle: 'Salle 2',
    recurrence: 'hebdomadaire'
  };

  pool.query.mockResolvedValueOnce({
    rows: [creneau]
  });

  const response = await request(app)
    .get('/api/enseignant/emploi-du-temps');

  expect(response.status).toBe(200);
  expect(response.body.emploiDuTemps).toHaveLength(1);
  expect(response.body.emploiDuTemps[0].matiere).toBe('Mathématiques');

  const consultation = pool.query.mock.calls[1];

  expect(consultation[0]).toContain('FROM emploi_du_temps e');
  expect(consultation[1]).toEqual([2, 3]);
});

// ======================================================
// TESTS MESSAGERIE ENSEIGNANT
// ======================================================

test('consulte les messages reçus', async () => {
  pool.query.mockResolvedValueOnce({
    rows: [{
      id: 1,
      objet: 'Réunion',
      contenu: 'Réunion pédagogique',
      expediteur_id: 9,
      email_expediteur: 'admin@ecole.test',
      lu: false
    }]
  });

  const response = await request(app)
    .get('/api/enseignant/messages/recus');

  expect(response.status).toBe(200);
  expect(response.body.messages).toHaveLength(1);
  expect(pool.query.mock.calls[1][1]).toEqual([10]);
});

test('consulte les messages envoyés', async () => {
  pool.query.mockResolvedValueOnce({
    rows: [{
      id: 2,
      objet: 'Information',
      contenu: 'Bonjour',
      destinataire_id: 11,
      email_destinataire: 'parent.a@ecole.test',
      lu: false
    }]
  });

  const response = await request(app)
    .get('/api/enseignant/messages/envoyes');

  expect(response.status).toBe(200);
  expect(response.body.messages).toHaveLength(1);
  expect(pool.query.mock.calls[1][1]).toEqual([10]);
});

test('envoie un message à un destinataire autorisé', async () => {
  pool.query.mockResolvedValueOnce({
    rows: [{
      id: 3,
      objet: 'Information',
      contenu: 'Bonjour',
      destinataire_id: 11,
      lu: false
    }]
  });

  const response = await request(app)
    .post('/api/enseignant/messages')
    .send({
      destinataireId: 11,
      objet: 'Information',
      contenu: 'Bonjour'
    });

  expect(response.status).toBe(201);
  expect(response.body.messageEnvoye.destinataire_id).toBe(11);

  const insertion = pool.query.mock.calls[1];

  expect(insertion[0]).toContain('INSERT INTO message');
  expect(insertion[0]).toContain('droit_messages = TRUE');
  expect(insertion[1]).toEqual([
    10,
    2,
    11,
    3,
    'Information',
    'Bonjour'
  ]);
});

test('refuse un destinataire non autorisé', async () => {
  pool.query.mockResolvedValueOnce({
    rows: []
  });

  const response = await request(app)
    .post('/api/enseignant/messages')
    .send({
      destinataireId: 99,
      objet: 'Information',
      contenu: 'Bonjour'
    });

  expect(response.status).toBe(403);
});

test('refuse un contenu de message vide', async () => {
  const response = await request(app)
    .post('/api/enseignant/messages')
    .send({
      destinataireId: 11,
      contenu: '   '
    });

  expect(response.status).toBe(400);
  expect(pool.query).toHaveBeenCalledTimes(1);
});

test('refuse un contenu supérieur à 5000 caractères', async () => {
  const response = await request(app)
    .post('/api/enseignant/messages')
    .send({
      destinataireId: 11,
      contenu: 'A'.repeat(5001)
    });

  expect(response.status).toBe(400);
});

test('marque comme lu un message reçu', async () => {
  pool.query.mockResolvedValueOnce({
    rows: [{
      message_id: 5,
      utilisateur_id: 10,
      lu: true
    }]
  });

  const response = await request(app)
    .put('/api/enseignant/messages/5/lire');

  expect(response.status).toBe(200);
  expect(response.body.lecture.lu).toBe(true);
  expect(pool.query.mock.calls[1][1]).toEqual([5, 10]);
});

test('refuse de lire un message qui ne lui appartient pas', async () => {
  pool.query.mockResolvedValueOnce({
    rows: []
  });

  const response = await request(app)
    .put('/api/enseignant/messages/99/lire');

  expect(response.status).toBe(404);
});

// ======================================================
// TESTS AUTORISATIONS ENSEIGNANT
// ======================================================

const corpsAutorisation = {
  classeId: 3,
  eleveIds: [4, 5],
  titre: 'Autorisation de sortie',
  description: 'Sortie pédagogique',
  dateLimite: '2027-01-15'
};

test('crée une autorisation pour les élèves autorisés', async () => {
  client.query
    .mockResolvedValueOnce({ rows: [] }) // BEGIN
    .mockResolvedValueOnce({
      rows: [{ id: 4 }, { id: 5 }]
    }) // Vérification des élèves
    .mockResolvedValueOnce({
      rows: [{
        id: 1,
        createur_id: 10,
        titre: 'Autorisation de sortie',
        description: 'Sortie pédagogique',
        date_limite: '2027-01-15'
      }]
    }) // INSERT autorisation
    .mockResolvedValueOnce({ rows: [] }) // INSERT réponses
    .mockResolvedValueOnce({ rows: [] }); // COMMIT

  const response = await request(app)
    .post('/api/enseignant/autorisations')
    .send(corpsAutorisation);

  expect(response.status).toBe(201);
  expect(response.body.autorisation.createur_id).toBe(10);
  expect(response.body.eleves).toHaveLength(2);

  expect(client.query.mock.calls[0][0]).toBe('BEGIN');
  expect(client.query.mock.calls[3][0]).toContain(
    'INSERT INTO autorisation_reponse'
  );
  expect(client.query.mock.calls[4][0]).toBe('COMMIT');
  expect(client.release).toHaveBeenCalledTimes(1);
});

test('refuse un élève qui ne fait pas partie de la classe autorisée', async () => {
  client.query
    .mockResolvedValueOnce({ rows: [] }) // BEGIN
    .mockResolvedValueOnce({
      rows: [{ id: 4 }]
    }) // Un seul élève autorisé
    .mockResolvedValueOnce({ rows: [] }); // ROLLBACK

  const response = await request(app)
    .post('/api/enseignant/autorisations')
    .send(corpsAutorisation);

  expect(response.status).toBe(403);
  expect(client.query.mock.calls[2][0]).toBe('ROLLBACK');
  expect(client.release).toHaveBeenCalledTimes(1);
});

test('refuse une classe invalide pour une autorisation', async () => {
  const response = await request(app)
    .post('/api/enseignant/autorisations')
    .send({
      ...corpsAutorisation,
      classeId: -1
    });

  expect(response.status).toBe(400);
  expect(pool.connect).not.toHaveBeenCalled();
});

test('refuse une liste d’élèves vide', async () => {
  const response = await request(app)
    .post('/api/enseignant/autorisations')
    .send({
      ...corpsAutorisation,
      eleveIds: []
    });

  expect(response.status).toBe(400);
  expect(pool.connect).not.toHaveBeenCalled();
});

test('refuse un titre vide', async () => {
  const response = await request(app)
    .post('/api/enseignant/autorisations')
    .send({
      ...corpsAutorisation,
      titre: '   '
    });

  expect(response.status).toBe(400);
});

test('refuse des identifiants d’élèves dupliqués', async () => {
  const response = await request(app)
    .post('/api/enseignant/autorisations')
    .send({
      ...corpsAutorisation,
      eleveIds: [4, 4]
    });

  expect(response.status).toBe(400);
});

test('annule la transaction si une insertion échoue', async () => {
  client.query
    .mockResolvedValueOnce({ rows: [] }) // BEGIN
    .mockResolvedValueOnce({
      rows: [{ id: 4 }, { id: 5 }]
    }) // Vérification
    .mockRejectedValueOnce(new Error('Erreur SQL'))
    .mockResolvedValueOnce({ rows: [] }); // ROLLBACK

  const response = await request(app)
    .post('/api/enseignant/autorisations')
    .send(corpsAutorisation);

  expect(response.status).toBe(500);
  expect(client.query.mock.calls[3][0]).toBe('ROLLBACK');
  expect(client.release).toHaveBeenCalledTimes(1);
});

test('consulte les autorisations créées par l’enseignant', async () => {
  const autorisations = [{
    id: 1,
    titre: 'Autorisation de sortie',
    createur_id: 10,
    eleves: [
      { eleve_id: 4, nom: 'Haddad', prenom: 'Yacine' }
    ]
  }];

  pool.query.mockResolvedValueOnce({
    rows: autorisations
  });

  const response = await request(app)
    .get('/api/enseignant/autorisations');

  expect(response.status).toBe(200);
  expect(response.body.autorisations).toHaveLength(1);
  expect(pool.query.mock.calls[1][0]).toContain(
    'a.createur_id = $1'
  );
  expect(pool.query.mock.calls[1][1]).toEqual([10, 3, 2]);
});

 // ======================================================
// TESTS INCIDENTS ENSEIGNANT
// ======================================================

const corpsIncident = {
  eleveIds: [4, 5],
  dateIncident: '2026-12-24',
  description: 'Incident signalé pendant un cours.',
  gravite: 'moyenne'
};

test('signale un incident pour des élèves autorisés', async () => {
  client.query
    .mockResolvedValueOnce({ rows: [] }) // BEGIN
    .mockResolvedValueOnce({
      rows: [{ id: 4 }, { id: 5 }]
    }) // Vérification
    .mockResolvedValueOnce({
      rows: [{
        id: 1,
        declarant_id: 10,
        type: 'incident',
        date_incident: '2026-12-24',
        description: corpsIncident.description,
        gravite: 'moyenne'
      }]
    }) // INSERT incident
    .mockResolvedValueOnce({ rows: [] }) // INSERT incident_eleve
    .mockResolvedValueOnce({ rows: [] }); // COMMIT

  const response = await request(app)
    .post('/api/enseignant/incidents')
    .send(corpsIncident);

  expect(response.status).toBe(201);
  expect(response.body.incident.type).toBe('incident');
  expect(response.body.eleves).toHaveLength(2);
  expect(client.query.mock.calls[2][0]).toContain(
    "VALUES ($1, 'incident'"
  );
  expect(client.query.mock.calls[3][0]).toContain(
    'INSERT INTO incident_eleve'
  );
  expect(client.query.mock.calls[4][0]).toBe('COMMIT');
  expect(client.release).toHaveBeenCalledTimes(1);
});

test('refuse un élève qui ne fait pas partie des classes affectées', async () => {
  client.query
    .mockResolvedValueOnce({ rows: [] }) // BEGIN
    .mockResolvedValueOnce({
      rows: [{ id: 4 }]
    }) // Un seul élève autorisé
    .mockResolvedValueOnce({ rows: [] }); // ROLLBACK

  const response = await request(app)
    .post('/api/enseignant/incidents')
    .send(corpsIncident);

  expect(response.status).toBe(403);
  expect(client.query.mock.calls[2][0]).toBe('ROLLBACK');
  expect(client.release).toHaveBeenCalledTimes(1);
});

test('refuse une gravité invalide', async () => {
  const response = await request(app)
    .post('/api/enseignant/incidents')
    .send({
      ...corpsIncident,
      gravite: 'tres grave'
    });

  expect(response.status).toBe(400);
  expect(pool.connect).not.toHaveBeenCalled();
});

test('refuse une description vide', async () => {
  const response = await request(app)
    .post('/api/enseignant/incidents')
    .send({
      ...corpsIncident,
      description: '   '
    });

  expect(response.status).toBe(400);
  expect(pool.connect).not.toHaveBeenCalled();
});

test('refuse une date invalide', async () => {
  const response = await request(app)
    .post('/api/enseignant/incidents')
    .send({
      ...corpsIncident,
      dateIncident: '2026-02-30'
    });

  expect(response.status).toBe(400);
  expect(pool.connect).not.toHaveBeenCalled();
});

test('annule la transaction si la création de l’incident échoue', async () => {
  client.query
    .mockResolvedValueOnce({ rows: [] }) // BEGIN
    .mockResolvedValueOnce({
      rows: [{ id: 4 }, { id: 5 }]
    }) // Vérification
    .mockRejectedValueOnce(new Error('Erreur SQL'))
    .mockResolvedValueOnce({ rows: [] }); // ROLLBACK

  const response = await request(app)
    .post('/api/enseignant/incidents')
    .send(corpsIncident);

  expect(response.status).toBe(500);
  expect(client.query.mock.calls[3][0]).toBe('ROLLBACK');
  expect(client.release).toHaveBeenCalledTimes(1);
});

test('consulte les incidents de ses classes', async () => {
  pool.query.mockResolvedValueOnce({
    rows: [{
      id: 1,
      description: corpsIncident.description,
      gravite: 'moyenne',
      eleves: [
        { eleve_id: 4, nom: 'Haddad', prenom: 'Yacine' }
      ]
    }]
  });

  const response = await request(app)
    .get('/api/enseignant/incidents');

  expect(response.status).toBe(200);
  expect(response.body.incidents).toHaveLength(1);
  expect(pool.query.mock.calls[1][0]).toContain(
    "i.type = 'incident'"
  );
  expect(pool.query.mock.calls[1][1]).toEqual([3, 2]);
});

 // ======================================================
 // TESTS TABLEAU DE BORD ENSEIGNANT
 // ======================================================

test('consulte les indicateurs de son tableau de bord', async () => {
  pool.query.mockResolvedValueOnce({
    rows: [{
      absencesAujourdHui: 0,
      devoirsActifs: 0,
      evaluationsNonPubliees: 0,
      messagesNonLus: 0,
      incidentsActifs: 1
    }]
  });

  const response = await request(app)
    .get('/api/enseignant/dashboard');

  expect(response.status).toBe(200);

  expect(response.body.dashboard).toEqual({
    absencesAujourdHui: 0,
    devoirsActifs: 0,
    evaluationsNonPubliees: 0,
    messagesNonLus: 0,
    incidentsActifs: 1
  });

  expect(pool.query.mock.calls[1][1]).toEqual([2, 3, 10]);
});

test('retourne une erreur si le tableau de bord ne peut pas être récupéré', async () => {
  pool.query.mockRejectedValueOnce(
    new Error('Erreur SQL simulée')
  );

  const response = await request(app)
    .get('/api/enseignant/dashboard');

  expect(response.status).toBe(500);

  expect(response.body.error).toBe(
    'Erreur lors de la récupération du tableau de bord'
  );
});

 // ======================================================
 // TESTS STATISTIQUES ENSEIGNANT
 // ======================================================

test('consulte les statistiques de ses classes', async () => {
  pool.query.mockResolvedValueOnce({
    rows: [
      {
        matiere: 'Mathématiques',
        periode: 'Trimestre 1',
        moyenne: 14.25,
        nombreNotes: 4
      }
    ]
  }).mockResolvedValueOnce({
    rows: [
      {
        eleve_id: 4,
        nom: 'Haddad',
        prenom: 'Yacine',
        matiere: 'Mathématiques',
        periode: 'Trimestre 1',
        moyenne: 15.75,
        nombreNotes: 2
      }
    ]
  }).mockResolvedValueOnce({
    rows: [
      {
        eleve_id: 4,
        nom: 'Haddad',
        prenom: 'Yacine',
        absences: 2,
        retards: 0
      }
    ]
  });

  const response = await request(app)
    .get('/api/enseignant/statistiques');

  expect(response.status).toBe(200);

  expect(response.body.statistiques).toEqual({
    moyennesParPeriode: [
      {
        matiere: 'Mathématiques',
        periode: 'Trimestre 1',
        moyenne: 14.25,
        nombreNotes: 4
      }
    ],
    moyennesParEleve: [
      {
        eleve_id: 4,
        nom: 'Haddad',
        prenom: 'Yacine',
        matiere: 'Mathématiques',
        periode: 'Trimestre 1',
        moyenne: 15.75,
        nombreNotes: 2
      }
    ],
    assiduiteParEleve: [
      {
        eleve_id: 4,
        nom: 'Haddad',
        prenom: 'Yacine',
        absences: 2,
        retards: 0
      }
    ]
  });

  expect(pool.query).toHaveBeenCalledTimes(4);
});

test('retourne une erreur si les statistiques ne peuvent pas être récupérées', async () => {
  pool.query.mockRejectedValueOnce(
    new Error('Erreur SQL simulée')
  );

  const response = await request(app)
    .get('/api/enseignant/statistiques');

  expect(response.status).toBe(500);

  expect(response.body.error).toBe(
    'Erreur lors de la récupération des statistiques'
  );
});


// ======================================================
// TESTS ACCÈS AU PROFIL ENSEIGNANT
// ======================================================
test('refuse un utilisateur dont le compte est désactivé', async () => {
  mockAuthenticatedUser.actif = false;

  pool.query.mockReset();

  const response = await request(app)
    .get('/api/enseignant/dashboard');

  expect(response.status).toBe(403);
  expect(response.body.error).toBe('Compte désactivé');
  expect(pool.query).not.toHaveBeenCalled();
});

test('refuse une requête lorsque req.user est undefined', async () => {
  mockAuthenticatedUser = undefined;
  pool.query.mockReset();

  const response = await request(app)
    .get('/api/enseignant/dashboard');

  expect(response.status).toBe(403);
  expect(response.body.error).toBe('Accès réservé aux enseignants');
  expect(pool.query).not.toHaveBeenCalled();
});
// ======================================================
// TESTS COMPLÉMENTAIRES
// ======================================================
test('consulte son profil', async () => {
  const response = await request(app).get('/api/enseignant/profil');

  expect(response.status).toBe(200);
  expect(response.body.enseignant.id).toBe(2);
});

test('consulte ses classes', async () => {
  pool.query.mockResolvedValueOnce({ rows: [{ classe_id: 3 }] });

  const response = await request(app).get('/api/enseignant/classes');

  expect(response.status).toBe(200);
  expect(response.body.classes).toHaveLength(1);
});

test('refuse une note avec un corps vide', async () => {
  const response = await request(app)
    .post('/api/enseignant/classes/3/notes')
    .send({});

  expect(response.status).toBe(400);
});

test('accepte un message de 300 caractères', async () => {
  pool.query.mockResolvedValueOnce({
    rows: [{ id: 3, destinataire_id: 11 }]
  });

  const response = await request(app)
    .post('/api/enseignant/messages')
    .send({ destinataireId: 11, contenu: 'A'.repeat(300) });

  expect(response.status).toBe(201);
});

test.each(['autorisations', 'incidents'])(
  'refuse un élève inexistant (%s)',
  async (ressource) => {
    client.query.mockResolvedValue({ rows: [] });
    const corps = ressource === 'autorisations'
      ? corpsAutorisation
      : corpsIncident;

    const response = await request(app)
      .post(`/api/enseignant/${ressource}`)
      .send({ ...corps, eleveIds: [999999] });

    expect(response.status).toBe(403);
  }
);

test.each([
  'classes',
  'emploi-du-temps',
  'messages/recus',
  'messages/envoyes',
  'autorisations',
  'incidents'
])('retourne 503 si la base est indisponible (%s)', async (chemin) => {
  pool.query.mockRejectedValueOnce(
    Object.assign(new Error('Base indisponible'), { code: 'ECONNREFUSED' })
  );

  const response = await request(app).get(`/api/enseignant/${chemin}`);

  expect(response.status).toBe(503);
});
test('refuse les élèves d’une classe non affectée', async () => {
  pool.query.mockResolvedValueOnce({ rows: [] });

  const response = await request(app)
    .get('/api/enseignant/classes/4/eleves');

  expect(response.status).toBe(403);
});
test('refuse l’emploi du temps d’une classe non affectée', async () => {
  pool.query.mockResolvedValueOnce({ rows: [] });

  const response = await request(app)
    .get('/api/enseignant/classes/4/emploi-du-temps');

  expect(response.status).toBe(403);
});
