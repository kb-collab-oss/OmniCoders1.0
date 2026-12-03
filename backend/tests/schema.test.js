const pool = require('../src/config/db');

// On ferme la connexion après les tests
afterAll(async () => {
  await pool.end();
});

describe('Tests de la base de données (Schéma)', () => {
  let etabId;

  // On crée un établissement une seule fois avant tous les tests
  // car le nouveau schéma exige un etablissement_id pour les utilisateurs
  beforeAll(async () => {
    const client = await pool.connect();
    try {
      const res = await client.query(
        "INSERT INTO etablissement (nom, code, annee_active) VALUES ('Test Etab', 'TEST01', '2026') RETURNING id"
      );
      etabId = res.rows[0].id;
    } finally {
      client.release();
    }
  });

  it('Un parent avec deux élèves : accepté', async () => {
    const client = await pool.connect();
    try {
      // 1. Créer le compte utilisateur du parent
      const userParent = await client.query(
        "INSERT INTO utilisateur (etablissement_id, email, mot_de_passe_hash, role) VALUES ($1, 'p@test.dz', 'hash', 'parent') RETURNING id",
        [etabId]
      );
      
      // 2. Créer le profil parent
      const parent = await client.query(
        "INSERT INTO parent (etablissement_id, utilisateur_id, nom, prenom, telephone) VALUES ($1, $2, 'P', 'Parent', '0555') RETURNING id",
        [etabId, userParent.rows[0].id]
      );

      // 3. Créer Élève 1
      const userEleve1 = await client.query(
        "INSERT INTO utilisateur (etablissement_id, email, mot_de_passe_hash, role) VALUES ($1, 'e1@test.dz', 'hash', 'eleve') RETURNING id",
        [etabId]
      );
      const eleve1 = await client.query(
        "INSERT INTO eleve (etablissement_id, utilisateur_id, nom, prenom, matricule, date_naissance) VALUES ($1, $2, 'E1', 'Eleve1', 'MAT1', '2010-01-01') RETURNING id",
        [etabId, userEleve1.rows[0].id]
      );

      // 4. Créer Élève 2
      const userEleve2 = await client.query(
        "INSERT INTO utilisateur (etablissement_id, email, mot_de_passe_hash, role) VALUES ($1, 'e2@test.dz', 'hash', 'eleve') RETURNING id",
        [etabId]
      );
      const eleve2 = await client.query(
        "INSERT INTO eleve (etablissement_id, utilisateur_id, nom, prenom, matricule, date_naissance) VALUES ($1, $2, 'E2', 'Eleve2', 'MAT2', '2010-01-01') RETURNING id",
        [etabId, userEleve2.rows[0].id]
      );

      // 5. Lier le parent aux deux élèves (via la table parent_eleve)
      await client.query(
        "INSERT INTO parent_eleve (id_parent, id_eleve, lien_parente) VALUES ($1, $2, 'Père'), ($1, $3, 'Père')",
        [parent.rows[0].id, eleve1.rows[0].id, eleve2.rows[0].id]
      );

      // 6. Vérification
      const res = await client.query('SELECT * FROM parent_eleve WHERE id_parent = $1', [parent.rows[0].id]);
      expect(res.rowCount).toBe(2);
    } finally {
      client.release();
    }
  });

  it('Un élève sans parent : accepté', async () => {
    const client = await pool.connect();
    try {
      const userEleve = await client.query(
        "INSERT INTO utilisateur (etablissement_id, email, mot_de_passe_hash, role) VALUES ($1, 'e3@test.dz', 'hash', 'eleve') RETURNING id",
        [etabId]
      );
      const res = await client.query(
        "INSERT INTO eleve (etablissement_id, utilisateur_id, nom, prenom, matricule, date_naissance) VALUES ($1, $2, 'E3', 'Eleve3', 'MAT3', '2011-01-01') RETURNING id",
        [etabId, userEleve.rows[0].id]
      );
      expect(res.rows.length).toBe(1);
    } finally {
      client.release();
    }
  });

  it('Élève avec parent_id = 999999 refusé (erreur 23503)', async () => {
    const client = await pool.connect();
    try {
      const userEleve = await client.query(
        "INSERT INTO utilisateur (etablissement_id, email, mot_de_passe_hash, role) VALUES ($1, 'e4@test.dz', 'hash', 'eleve') RETURNING id",
        [etabId]
      );
      const eleve = await client.query(
        "INSERT INTO eleve (etablissement_id, utilisateur_id, nom, prenom, matricule, date_naissance) VALUES ($1, $2, 'E4', 'Eleve4', 'MAT4', '2012-01-01') RETURNING id",
        [etabId, userEleve.rows[0].id]
      );

      let errorCode = null;
      try {
        // On tente d'insérer une liaison avec un parent inexistant (id 999999)
        await client.query("INSERT INTO parent_eleve (id_parent, id_eleve, lien_parente) VALUES (999999, $1, 'Tuteur')", [eleve.rows[0].id]);
      } catch (err) {
        errorCode = err.code;
      }
      
      // 23503 est le code d'erreur PostgreSQL pour "foreign_key_violation"
      expect(errorCode).toBe('23503');
    } finally {
      client.release();
    }
  });
});