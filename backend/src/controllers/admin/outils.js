const pool = require('../../config/db');

class Refus extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
const exiger = (ok, message, status = 400) => { if (!ok) throw new Refus(status, message); };
const texte = (v, max = 100) => (typeof v === 'string' && v.trim().length <= max ? v.trim() : '');
function identifiant(v) {
  const n = Number(v);
  exiger(Number.isInteger(n) && n > 0 && n <= 2147483647, 'Identifiant invalide.');
  return n;
}
function date(v, message = 'Date invalide.') {
  const ok = typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)
    && !Number.isNaN(Date.parse(v)) && new Date(v).toISOString().startsWith(v);
  exiger(ok, message);
  return v;
}

// Gère les erreurs des contrôleurs asynchrones.
const route = (fn) => async (req, res, next) => {
  try {
    await fn(req, res);
  } catch (err) {
    if (err instanceof Refus) return res.status(err.status).json({ error: err.message });
    if (err.code === '23505') return res.status(409).json({ error: 'Cet élément existe déjà.' });
    return next(err);
  }
  return undefined;
};

async function transaction(fn) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const out = await fn(client);
    await client.query('COMMIT');
    return out;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

const TABLES = new Set(['eleve', 'parent', 'enseignant', 'classe', 'matiere']);

// Vérifie qu'une ligne appartient à l'établissement. « table » est toujours une constante du code.
async function appartient(table, id, etab, message, db = pool) {
  if (!TABLES.has(table)) throw new Error(`Table non autorisée : ${table}`);
  const { rows } = await db.query(`SELECT * FROM ${table} WHERE id = $1 AND etablissement_id = $2`, [id, etab]);
  exiger(rows.length, message, 404);
  return rows[0];
}

module.exports = { pool, exiger, texte, identifiant, date, route, transaction, appartient };
