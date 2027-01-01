const pool = require('../config/db');

async function getAuditLogs(req, res) {
  try {
    const etabId = req.user.etablissement_id;
    const { action, decision, limit = 50, offset = 0 } = req.query;

    const params = [etabId];
    let where = 'etablissement_id = $1';
    let i = 2;

    if (action)    { where += ` AND action = $${i++}`;   params.push(action); }
    if (decision)  { where += ` AND decision = $${i++}`; params.push(decision); }

    const lim = Math.min(Number(limit) || 50, 200);
    const off = Number(offset) || 0;
    params.push(lim, off);

    const { rows } = await pool.query(
      `SELECT id, utilisateur_id, etablissement_id, role, action, ressource,
              ressource_id, methode, chemin, code_statut, decision, ip, cree_le
       FROM journal_audit
       WHERE ${where}
       ORDER BY id DESC
       LIMIT $${i++} OFFSET $${i++}`,
      params
    );

    res.json({ logs: rows, count: rows.length });
  } catch (err) {
    console.error('getAuditLogs', err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
}

module.exports = { getAuditLogs };