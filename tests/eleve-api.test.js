const API = process.env.API_URL || "http://localhost:4000/api";
const { Client } = require("pg");
const PASSWORD = "Test1234";

const ELEVE = "eleve.a1@ecole.test";
const ROUTES = ["profil", "notes", "bulletin.pdf", "emploi-du-temps", "devoirs", "absences", "vie-scolaire", "autorisations"];

let db;
let ID_LINA = null;
const tokens = {}; // un seul login par compte (la limite de connexions s'applique hors NODE_ENV=test)

beforeAll(async () => {
  db = new Client({
    host: process.env.DB_HOST || "localhost",
    port: Number(process.env.DB_PORT) || 5432,
    user: process.env.DB_USER || "postgres",
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME || "carnet_scolaire",
  });
  await db.connect();
  const res = await db.query("SELECT id FROM eleve WHERE matricule = 'M-0002'");
  if (res.rows.length > 0) ID_LINA = res.rows[0].id;
});

afterAll(async () => {
  await db.end();
});

async function getToken(email) {
  if (tokens[email]) return tokens[email];
  const res = await fetch(`${API}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password: PASSWORD }),
  });
  if (res.status !== 200) throw new Error(`Login echoue pour ${email} : HTTP ${res.status}`);
  const data = await res.json();
  tokens[email] = data.token;
  return data.token;
}

const get = async (route, email = ELEVE) =>
  fetch(`${API}${route}`, { headers: { Authorization: `Bearer ${await getToken(email)}` } });

async function derniereLigne(filtre) {
  const cles = Object.keys(filtre);
  const where = cles.map((k, i) => `${k} = $${i + 1}`).join(" AND ");
  const res = await db.query(`SELECT * FROM journal_audit WHERE ${where} ORDER BY id DESC LIMIT 1`, Object.values(filtre));
  return res.rows[0];
}

// ---------- Fonctionnel ----------

test("ÉLÈVE : la connexion renvoie un jeton sans 2FA", async () => {
  const res = await fetch(`${API}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: ELEVE, password: PASSWORD }),
  });
  expect(res.status).toBe(200);
  const data = await res.json();
  expect(data.token).toBeTruthy();
  expect(data.role).toBe("eleve");
  expect(data.requires2FA).toBeFalsy();
});

test("ÉLÈVE : profil complet (identité, classe, responsables), sans donnée sensible", async () => {
  const res = await get("/me/profil");
  expect(res.status).toBe(200);
  const p = await res.json();
  expect(p.matricule).toBe("M-0001");
  expect(p.email).toBe(ELEVE);
  expect(p.date_naissance).toBe("2011-04-12");
  expect(p.classe.nom).toBe("3ème A");
  expect(p.responsables.length).toBeGreaterThan(0);
  expect(JSON.stringify(p)).not.toMatch(/mot_de_passe|hash|telephone/i);
});

test("ÉLÈVE : notes publiées sans moyennes, jamais une note non publiée", async () => {
  const res = await get("/me/notes");
  expect(res.status).toBe(200);
  const data = await res.json();
  expect(data.notes.length).toBeGreaterThan(0);
  expect(data.notes.some((n) => n.intitule === "Contrôle 2")).toBe(false); // non publiée
  expect(data.moyennes).toBeUndefined();
});

test("ÉLÈVE : emploi du temps, devoirs et absences", async () => {
  for (const route of ["/me/emploi-du-temps", "/me/devoirs", "/me/absences"]) {
    const res = await get(route);
    expect(res.status).toBe(200);
    expect(Array.isArray(await res.json())).toBe(true);
  }
  const edt = await (await get("/me/emploi-du-temps")).json();
  expect(edt.length).toBeGreaterThan(0);
});

test("ÉLÈVE : vie scolaire = entrées visibles des familles seulement (TS-14)", async () => {
  const liste = await (await get("/me/vie-scolaire")).json();
  expect(liste.map((x) => x.type)).toEqual(expect.arrayContaining(["recompense", "sanction"]));
  expect(JSON.stringify(liste)).not.toMatch(/NOTE INTERNE|declarant|gravite/);
});

test("ÉLÈVE : ses autorisations, jamais celles d'un autre élève", async () => {
  const titres = (await (await get("/me/autorisations")).json()).map((a) => a.titre);
  expect(titres.some((t) => t.includes("Droit"))).toBe(true);
  expect(titres.some((t) => t.includes("piscine"))).toBe(false); // autorisation destinée à Lina
});

test("ÉLÈVE : bulletin publié consultable à l'écran", async () => {
  const res = await get("/me/bulletin");
  expect(res.status).toBe(200);
  expect((await res.json()).matieres.length).toBeGreaterThan(0);
});

test("ÉLÈVE : bulletin en PDF", async () => {
  const res = await get("/me/bulletin.pdf");
  expect(res.status).toBe(200);
  expect(res.headers.get("content-type")).toContain("application/pdf");
  expect(Buffer.from(await res.arrayBuffer()).subarray(0, 5).toString()).toBe("%PDF-");
});

// ---------- RBAC ----------

test.each(["parent.a@ecole.test", "prof.maths@ecole.test"])(
  "RBAC : %s ne peut lire aucune route de l'espace élève (403)",
  async (email) => {
    for (const route of ROUTES) {
      const res = await get(`/me/${route}`, email);
      expect(res.status).toBe(403);
    }
  }
);

test("RBAC : sans jeton ou avec un faux jeton -> 401", async () => {
  expect((await fetch(`${API}/me/notes`)).status).toBe(401);
  const faux = await fetch(`${API}/me/notes`, { headers: { Authorization: "Bearer jeton.invalide.xyz" } });
  expect(faux.status).toBe(401);
});

test("SÉCURITÉ : un élève ne peut PAS lire les notes d'un autre élève (IDOR)", async () => {
  expect(ID_LINA).not.toBeNull();
  const res = await get(`/eleves/${ID_LINA}/notes`);
  expect(res.status).toBe(403);
});

// ---------- Journal d'audit (TS-15 : chaque refus et chaque accès sensible laisse une trace) ----------

test("AUDIT : le refus IDOR est tracé (role eleve, ressource_id = élève visé, 403, refuse)", async () => {
  await get(`/eleves/${ID_LINA}/notes`);
  const ligne = await derniereLigne({ action: "LECTURE_NOTES", decision: "refuse", ressource_id: String(ID_LINA) });
  expect(ligne).toBeTruthy();
  expect(ligne.role).toBe("eleve");
  expect(ligne.code_statut).toBe(403);
  expect(ligne.utilisateur_id).not.toBeNull();
});

test("AUDIT : un parent refusé sur l'espace élève est tracé avec son rôle", async () => {
  await get("/me/notes", "parent.a@ecole.test");
  const ligne = await derniereLigne({ action: "LECTURE_NOTES", decision: "refuse", role: "parent" });
  expect(ligne).toBeTruthy();
  expect(ligne.code_statut).toBe(403);
});

test("AUDIT : un accès sans jeton est tracé en « anonyme »", async () => {
  await fetch(`${API}/me/notes`);
  const ligne = await derniereLigne({ action: "LECTURE_NOTES", decision: "refuse", role: "anonyme" });
  expect(ligne).toBeTruthy();
  expect(ligne.code_statut).toBe(401);
  expect(ligne.utilisateur_id).toBeNull();
});

test("AUDIT : consultation des notes et téléchargement du bulletin sont tracés (autorise)", async () => {
  await get("/me/notes");
  const notes = await derniereLigne({ action: "LECTURE_NOTES", decision: "autorise", role: "eleve" });
  expect(notes).toBeTruthy();
  expect(notes.code_statut).toBe(200);

  await (await get("/me/bulletin.pdf")).arrayBuffer();
  const bulletin = await derniereLigne({ action: "TELECHARGEMENT_BULLETIN", decision: "autorise", role: "eleve" });
  expect(bulletin).toBeTruthy();
});
