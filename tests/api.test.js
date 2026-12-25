const API = process.env.API_URL || "http://localhost:4000/api";
const ORIGIN = new URL(API).origin;
const { Client } = require('pg');  

 
const PASSWORD = "Test1234!"; 
const EMAIL_PARENT_A = "parent.a@ecole.test";
const EMAIL_PARENT_B = "parent.b@ecole.test";

 
let ID_ELEVE_YACINE = null;

 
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
  
   
  expect(res.status).toBe(200); 
  
  const data = await res.json();
  expect(data.token).toBeTruthy();  
  return data.token;
}

test.skip("une route protegee sans jeton renvoie 401", async () => {
  const res = await fetch(`${API}/me/notes`);
  expect(res.status).toBe(401);
});

 
 
 
 
 
 

test.skip("SÉCURITÉ : Un parent ne peut PAS lire les notes d'un élève qui n'est pas le sien", async () => {
   
  expect(ID_ELEVE_YACINE).not.toBeNull();

   
  const tokenParentB = await getToken(EMAIL_PARENT_B);

   
  const res = await fetch(`${API}/parent/eleves/${ID_ELEVE_YACINE}/notes`, {
    method: "GET",
    headers: { "Authorization": `Bearer ${tokenParentB}` },
  });

   
  expect(res.status).toBe(403); 
});

test.skip("SÉCURITÉ : Un parent PEUT lire les notes de son propre enfant", async () => {
  expect(ID_ELEVE_YACINE).not.toBeNull();

   
  const tokenParentA = await getToken(EMAIL_PARENT_A);

   
  const res = await fetch(`${API}/parent/eleves/${ID_ELEVE_YACINE}/notes`, {
    method: "GET",
    headers: { "Authorization": `Bearer ${tokenParentA}` },
  });

   
  expect(res.status).toBe(200); 
});