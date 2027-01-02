const API = process.env.API_URL || "http://localhost:4000/api";
const fs = require('fs');
const path = require('path');
const { Client } = require('pg');
const PASSWORD = "Test1234";

let db;
let ID_ELEVE_YACINE = null;

beforeAll(async () => {
  db = new Client({
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT) || 5432,
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME || 'carnet_scolaire',
  });
  await db.connect();

  const res = await db.query("SELECT id FROM eleve WHERE matricule = 'M-0001'");
  if (res.rows.length > 0) ID_ELEVE_YACINE = res.rows[0].id;
});

afterAll(async () => {
  await db.end();
});

async function getToken(email) {
  const res = await fetch(`${API}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password: PASSWORD }),
  });
  if (res.status !== 200) {
    const text = await res.text();
    throw new Error(`Login echoue pour ${email} : HTTP ${res.status} - body: ${text}`);
  }
  const data = await res.json();
  return data.token;
}

async function lastAudit(filter) {
  const keys = Object.keys(filter);
  const where = keys.map((k, i) => `${k} = $${i + 1}`).join(' AND ');
  const res = await db.query(
    `SELECT * FROM journal_audit WHERE ${where} ORDER BY id DESC LIMIT 1`,
    Object.values(filter)
  );
  return res.rows[0];
}

describe('Traçabilité (journal_audit)', () => {
  test('Parent B → notes de Yacine : 403 journalisé avec decision=refuse', async () => {
    const token = await getToken('parent.b@ecole.test');
    const res = await fetch(`${API}/parent/eleves/${ID_ELEVE_YACINE}/notes`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(res.status).toBe(403);

    const row = await lastAudit({
      action: 'LECTURE_NOTES',
      decision: 'refuse',
      code_statut: 403,
      ressource_id: String(ID_ELEVE_YACINE),
    });
    expect(row).toBeDefined();
    expect(row.role).toBe('parent');
    expect(row.ressource).toBe('note');
    expect(row.utilisateur_id).not.toBeNull();
  });

  test('Parent A → notes de Yacine : 200 journalisé avec decision=autorise', async () => {
    const token = await getToken('parent.a@ecole.test');
    const res = await fetch(`${API}/parent/eleves/${ID_ELEVE_YACINE}/notes`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(res.status).toBe(200);

    const row = await lastAudit({
      action: 'LECTURE_NOTES',
      decision: 'autorise',
      code_statut: 200,
      ressource_id: String(ID_ELEVE_YACINE),
    });
    expect(row).toBeDefined();
    expect(row.role).toBe('parent');
  });

  test('Sans jeton sur /api/me/notes : 401 journalisé en anonyme', async () => {
    const res = await fetch(`${API}/me/notes`);
    expect(res.status).toBe(401);

    const row = await lastAudit({
      action: 'LECTURE_NOTES',
      decision: 'refuse',
      code_statut: 401,
      role: 'anonyme',
    });
    expect(row).toBeDefined();
    expect(row.utilisateur_id).toBeNull();
  });

  test('Parent A → téléchargement justificatif (200) : journalisé avec READ_JUSTIFICATIF_ABSENCE', async () => {
    const token = await getToken('parent.a@ecole.test');

    const inserted = await db.query(
      `INSERT INTO absence (eleve_id, date_absence, type, statut_justification)
       VALUES ($1, CURRENT_DATE, 'absence', 'non_justifiee')
       RETURNING id`,
      [ID_ELEVE_YACINE]
    );
    const absenceId = inserted.rows[0].id;
    let uploadedPieceJointe = null;

    try {
      const form = new FormData();
      form.append('motif_justification', 'Certificat test audit');
      form.append(
        'justificatif',
        new Blob(['%PDF-1.4 certificat audit'], { type: 'application/pdf' }),
        'certificat-audit.pdf'
      );

      const uploadRes = await fetch(
        `${API}/parent/eleves/${ID_ELEVE_YACINE}/absences/${absenceId}/justifier`,
        {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` },
          body: form,
        }
      );
      expect(uploadRes.status).toBe(200);
      const uploaded = await uploadRes.json();
      uploadedPieceJointe = uploaded.piece_jointe;

      const downloadRes = await fetch(
        `${API}/parent/eleves/${ID_ELEVE_YACINE}/absences/${absenceId}/justificatif`,
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      );
      expect(downloadRes.status).toBe(200);
      expect(downloadRes.headers.get('content-type')).toMatch(/application\/pdf/);
      await downloadRes.arrayBuffer();

      const row = await lastAudit({
        action: 'READ_JUSTIFICATIF_ABSENCE',
        decision: 'autorise',
        code_statut: 200,
        ressource_id: String(absenceId),
      });
      expect(row).toBeDefined();
      expect(row.role).toBe('parent');
      expect(row.ressource).toBe('absence');
      expect(row.utilisateur_id).not.toBeNull();
    } finally {
      await db.query('DELETE FROM absence WHERE id = $1', [absenceId]);
      if (uploadedPieceJointe) {
        const filePath = path.resolve(
          __dirname,
          '../backend/uploads/justificatifs',
          path.basename(uploadedPieceJointe)
        );
        try {
          if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
        } catch {
          // Ignore si le serveur tourne dans un autre conteneur
        }
      }
    }
  });
});