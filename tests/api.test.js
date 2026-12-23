const API = process.env.API_URL || "http://localhost:4000/api";
const ORIGIN = new URL(API).origin;
const { Client } = require('pg'); // Pour chercher l'ID par matricule

// 1. CORRECTION REVIEW : Mot de passe avec le "!"
const PASSWORD = "Test1234!"; 
const EMAIL_PARENT_A = "parent.a@ecole.test";
const EMAIL_PARENT_B = "parent.b@ecole.test";

// Variable globale pour stocker l'ID trouvé dynamiquement
let ID_ELEVE_YACINE = null;

// On récupère l'ID de l'élève Yacine (matricule M-0001) AVANT de lancer les tests
beforeAll(async () => {
  const client = new Client({
    host: process.env.DB_HOST || 'localhost',
    port: process.env.DB_PORT || 5432,
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME || 'carnet_scolaire',
  });
  
  try {
    await client.connect();
    // 2. CORRECTION REVIEW : Chercher l'élève par matricule au lieu d'un ID en dur
    const res = await client.query("SELECT id FROM eleve WHERE matricule = 'M-0001'");
    if (res.rows.length > 0) {
      ID_ELEVE_YACINE = res.rows[0].id;
    }
  } catch (err) {
    console.error("Erreur de connexion DB dans les tests :", err);
  } finally {
    await client.end();
  }
});

test("le serveur repond sur /health", async () => {
  let status;
  for (const url of [`${API}/health`, `${ORIGIN}/health`]) {
    const res = await fetch(url);
    status = res.status;
    if (status === 200) break;
  }
  expect(status).toBe(200);
});

async function getToken(email) {
  const res = await fetch(`${API}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: email, password: PASSWORD }),
  });

  if (res.status !== 200) {
    const body = await res.text();
    throw new Error(
      `Login échoué pour ${email} : HTTP ${res.status} — réponse : ${body}\n` +
      `→ Vérifier que le hash bcrypt dans database/seed.sql correspond à "${PASSWORD}"`
    );
  }

  const data = await res.json();
  expect(data.token).toBeTruthy();
  return data.token;
}

test("une route protegee sans jeton renvoie 401", async () => {
  const res = await fetch(`${API}/me/notes`);
  expect(res.status).toBe(401);
});

// =====================================================================
// SÉCURITÉ CRITIQUE 
// ⚠️ NOTE POUR LA REVIEW : Ces tests restent en .skip car la route 
// GET /api/parent/eleves/:id/notes n'est pas encore implémentée.
// Une fois implémentée, retirer le .skip pour valider l'isolation.
// =====================================================================

test("SÉCURITÉ : Un parent ne peut PAS lire les notes d'un élève qui n'est pas le sien", async () => {
  // On s'assure que l'ID a bien été trouvé
  expect(ID_ELEVE_YACINE).not.toBeNull();

  // 1. On connecte le Parent B (Nadia Ziani) - l'inconnu
  const tokenParentB = await getToken(EMAIL_PARENT_B);

  // 2. Nadia tente de lire les notes de Yacine (qui est l'enfant du Parent A)
  const res = await fetch(`${API}/parent/eleves/${ID_ELEVE_YACINE}/notes`, {
    method: "GET",
    headers: { "Authorization": `Bearer ${tokenParentB}` },
  });

  // 3. L'API doit refuser l'accès (403 Forbidden)
  expect(res.status).toBe(403); 
});

test("SÉCURITÉ : Un parent PEUT lire les notes de son propre enfant", async () => {
  expect(ID_ELEVE_YACINE).not.toBeNull();

  // 1. On connecte le Parent A (Karim Haddad) - le vrai parent
  const tokenParentA = await getToken(EMAIL_PARENT_A);

  // 2. Karim tente de lire les notes de son fils Yacine
  const res = await fetch(`${API}/parent/eleves/${ID_ELEVE_YACINE}/notes`, {
    method: "GET",
    headers: { "Authorization": `Bearer ${tokenParentA}` },
  });

  // 3. L'API doit autoriser l'accès (200 OK)
  expect(res.status).toBe(200); 
});