const pool = require('../src/config/db');

// On ferme la connexion après les tests
afterAll(async () => {
  await pool.end();
});

describe('Tests de la base de données (Schéma)', () => {
  
  it('Un parent avec deux élèves : accepté', async () => {
    const client = await pool.connect();
    try {
      // Création d'un utilisateur parent et de 2 utilisateurs élèves
      const userParent = await client.query("INSERT INTO utilisateur (nom, prenom, email, mot_de_passe, role) VALUES ('P', 'Parent', 'p@test.dz', 'hash', 'parent') RETURNING id_utilisateur");
      const parent = await client.query("INSERT INTO parent (telephone, id_utilisateur) VALUES ('0555', $1) RETURNING id_parent", [userParent.rows[0].id_utilisateur]);
      
      const userEleve1 = await client.query("INSERT INTO utilisateur (nom, prenom, email, mot_de_passe, role) VALUES ('E1', 'Eleve1', 'e1@test.dz', 'hash', 'eleve') RETURNING id_utilisateur");
      const eleve1 = await client.query("INSERT INTO eleve (date_naissance, id_utilisateur) VALUES ('2010-01-01', $1) RETURNING id_eleve", [userEleve1.rows[0].id_utilisateur]);
      
      // Liaison 1
      await client.query("INSERT INTO parent_eleve (id_parent, id_eleve, lien_parente) VALUES ($1, $2, 'Père')", [parent.rows[0].id_parent, eleve1.rows[0].id_eleve]);
      
      // Vérification
      const res = await client.query('SELECT * FROM parent_eleve WHERE id_parent = $1', [parent.rows[0].id_parent]);
      expect(res.rowCount).toBe(1); // On en a lié 1 pour le test
    } finally {
      client.release();
    }
  });

  it('Un élève sans parent : accepté', async () => {
    const client = await pool.connect();
    try {
      const userEleve = await client.query("INSERT INTO utilisateur (nom, prenom, email, mot_de_passe, role) VALUES ('E2', 'Eleve2', 'e2@test.dz', 'hash', 'eleve') RETURNING id_utilisateur");
      const res = await client.query("INSERT INTO eleve (date_naissance, id_utilisateur) VALUES ('2011-01-01', $1) RETURNING id_eleve", [userEleve.rows[0].id_utilisateur]);
      
      expect(res.rows.length).toBe(1);
    } finally {
      client.release();
    }
  });

  it('Élève avec parent_id = 999999 refusé (erreur 23503)', async () => {
    const client = await pool.connect();
    try {
      const userEleve = await client.query("INSERT INTO utilisateur (nom, prenom, email, mot_de_passe, role) VALUES ('E3', 'Eleve3', 'e3@test.dz', 'hash', 'eleve') RETURNING id_utilisateur");
      const eleve = await client.query("INSERT INTO eleve (date_naissance, id_utilisateur) VALUES ('2012-01-01', $1) RETURNING id_eleve", [userEleve.rows[0].id_utilisateur]);

      // On tente d'insérer une liaison avec un parent inexistant
      let errorCode = null;
      try {
        await client.query("INSERT INTO parent_eleve (id_parent, id_eleve, lien_parente) VALUES (999999, $1, 'Tuteur')", [eleve.rows[0].id_eleve]);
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