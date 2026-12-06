const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");

// Memes variables que docker-compose.yml / .env.example
const pool = new Pool({
  host: process.env.DB_HOST || "localhost",
  port: Number(process.env.DB_PORT || 5432),
  user: process.env.DB_USER || "postgres",
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME || "carnet_scolaire",
});

afterAll(() => pool.end());

// Execute du SQL dans une transaction TOUJOURS annulee : rien ne reste en base.
async function inRollback(fn) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    return await fn(client);
  } finally {
    await client.query("ROLLBACK");
    client.release();
  }
}

// =====================================================================
// Connexion + schema (database/init.sql)
// =====================================================================

test("la base repond", async () => {
  const res = await pool.query("SELECT 1 AS ok");
  expect(res.rows[0].ok).toBe(1);
});

const tables = [
  "etablissement", "utilisateur", "enseignant", "parent", "classe", "eleve",
  "parent_eleve", "matiere", "periode", "affectation", "note", "absence",
  "devoir", "emploi_du_temps", "message", "message_destinataire",
  "autorisation", "autorisation_reponse", "incident", "incident_eleve",
  "demande_compte", "parametre_etablissement",
];

test.each(tables)("la table %s existe", async (table) => {
  const res = await pool.query("SELECT to_regclass($1) AS t", [`public.${table}`]);
  expect(res.rows[0].t).not.toBeNull();
});

test("la base refuse un role inconnu (CHECK sur utilisateur.role)", async () => {
  const code = await inRollback(async (c) => {
    const etab = await c.query(
      "INSERT INTO etablissement (nom, code, annee_active) VALUES ('T', 'TEST-ROLE', '2026-2027') RETURNING id"
    );
    try {
      await c.query(
        "INSERT INTO utilisateur (etablissement_id, email, mot_de_passe_hash, role) VALUES ($1, $2, $3, $4)",
        [etab.rows[0].id, "role@test.invalid", "hash", "pirate"]
      );
      return "INSERT_OK";
    } catch (e) {
      return e.code;
    }
  });
  expect(code).toBe("23514"); // violation de contrainte CHECK
});

test("la base refuse deux comptes avec le meme email", async () => {
  const code = await inRollback(async (c) => {
    const etab = await c.query(
      "INSERT INTO etablissement (nom, code, annee_active) VALUES ('T', 'TEST-EMAIL', '2026-2027') RETURNING id"
    );
    const insert = "INSERT INTO utilisateur (etablissement_id, email, mot_de_passe_hash, role) VALUES ($1, $2, $3, $4)";
    await c.query(insert, [etab.rows[0].id, "doublon@test.invalid", "hash", "eleve"]);
    try {
      await c.query(insert, [etab.rows[0].id, "doublon@test.invalid", "hash", "eleve"]);
      return "INSERT_OK";
    } catch (e) {
      return e.code;
    }
  });
  expect(code).toBe("23505"); // violation d'unicite
});

// =====================================================================
// Lien parent-eleve (relation n-n, table parent_eleve)
// =====================================================================

// Cree un etablissement et des fonctions pour ajouter parents, eleves et liens
async function preparer(c, codeEtab) {
  const etab = (
    await c.query("INSERT INTO etablissement (nom, code, annee_active) VALUES ('T', $1, '2026-2027') RETURNING id", [codeEtab])
  ).rows[0].id;
  const creerParent = async (email) => {
    const u = (
      await c.query(
        "INSERT INTO utilisateur (etablissement_id, email, mot_de_passe_hash, role) VALUES ($1, $2, 'h', 'parent') RETURNING id",
        [etab, email]
      )
    ).rows[0].id;
    return (
      await c.query("INSERT INTO parent (etablissement_id, utilisateur_id, nom, prenom) VALUES ($1, $2, 'P', 'P') RETURNING id", [etab, u])
    ).rows[0].id;
  };
  const creerEleve = async (matricule) =>
    (
      await c.query("INSERT INTO eleve (etablissement_id, nom, prenom, matricule) VALUES ($1, 'E', 'E', $2) RETURNING id", [etab, matricule])
    ).rows[0].id;
  const lier = (parentId, eleveId, lien) =>
    c.query("INSERT INTO parent_eleve (parent_id, eleve_id, lien_parente) VALUES ($1, $2, $3)", [parentId, eleveId, lien]);
  return { creerParent, creerEleve, lier };
}

test("parent_eleve : un parent inexistant est refuse (cle etrangere)", async () => {
  const code = await inRollback(async (c) => {
    const { creerEleve, lier } = await preparer(c, "TEST-PE-FK");
    const eleve = await creerEleve("M-PE-1");
    try {
      await lier(999999, eleve, "père");
      return "INSERT_OK";
    } catch (e) {
      return e.code;
    }
  });
  expect(code).toBe("23503"); // violation de cle etrangere
});

test("parent_eleve : un parent peut avoir plusieurs enfants et un enfant plusieurs parents", async () => {
  const res = await inRollback(async (c) => {
    const { creerParent, creerEleve, lier } = await preparer(c, "TEST-PE-NN");
    const pere = await creerParent("pere@test.invalid");
    const mere = await creerParent("mere@test.invalid");
    const e1 = await creerEleve("M-NN-1");
    const e2 = await creerEleve("M-NN-2");
    await lier(pere, e1, "père");
    await lier(pere, e2, "père");
    await lier(mere, e1, "mère");
    const enfantsDuPere = (await c.query("SELECT count(*) FROM parent_eleve WHERE parent_id = $1", [pere])).rows[0].count;
    const parentsDeE1 = (await c.query("SELECT count(*) FROM parent_eleve WHERE eleve_id = $1", [e1])).rows[0].count;
    return [Number(enfantsDuPere), Number(parentsDeE1)];
  });
  expect(res).toEqual([2, 2]);
});

test("parent_eleve : le meme lien ne peut pas etre cree deux fois", async () => {
  const code = await inRollback(async (c) => {
    const { creerParent, creerEleve, lier } = await preparer(c, "TEST-PE-DUP");
    const parent = await creerParent("dup@test.invalid");
    const eleve = await creerEleve("M-DUP-1");
    await lier(parent, eleve, "père");
    try {
      await lier(parent, eleve, "père");
      return "INSERT_OK";
    } catch (e) {
      return e.code;
    }
  });
  expect(code).toBe("23505"); // violation d'unicite
});

test("parent_eleve : droit_acces, droit_justification, droit_signature et droit_messages valent true par defaut", async () => {
  const row = await inRollback(async (c) => {
    const { creerParent, creerEleve } = await preparer(c, "TEST-PE-DROITS");
    const parent = await creerParent("droits@test.invalid");
    const eleve = await creerEleve("M-DROITS-1");
    return (
      await c.query(
        `INSERT INTO parent_eleve (parent_id, eleve_id, lien_parente) VALUES ($1, $2, 'tuteur')
         RETURNING droit_acces, droit_justification, droit_signature, droit_messages`,
        [parent, eleve]
      )
    ).rows[0];
  });
  expect(row).toEqual({ droit_acces: true, droit_justification: true, droit_signature: true, droit_messages: true });
});

test("parent_eleve : supprimer un eleve supprime ses liens avec les parents (ON DELETE CASCADE)", async () => {
  const count = await inRollback(async (c) => {
    const { creerParent, creerEleve, lier } = await preparer(c, "TEST-PE-CASC");
    const parent = await creerParent("casc@test.invalid");
    const eleve = await creerEleve("M-CASC-1");
    await lier(parent, eleve, "mère");
    await c.query("DELETE FROM eleve WHERE id = $1", [eleve]);
    return Number((await c.query("SELECT count(*) FROM parent_eleve WHERE parent_id = $1", [parent])).rows[0].count);
  });
  expect(count).toBe(0);
});

// =====================================================================
// Securite des mots de passe dans le seed
// =====================================================================

test("aucun mot de passe en clair dans le seed (hash bcrypt ou argon2)", async () => {
  const seedPath = path.resolve(__dirname, "../database/seed.sql");
  if (!fs.existsSync(seedPath)) return;

  const res = await pool.query("SELECT mot_de_passe_hash FROM utilisateur");
  // Le seed contient des comptes de recette : il doit y en avoir au moins un
  expect(res.rows.length).toBeGreaterThan(0);

  for (const row of res.rows) {
    expect(row.mot_de_passe_hash).toMatch(/^\$(2[aby]|argon2)/);
  }
});
