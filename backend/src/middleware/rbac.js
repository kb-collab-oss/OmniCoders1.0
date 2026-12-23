const db = require('../config/db');

async function requireParentEleveAccess(req, res, next) {
  const eleveId = Number(req.params.eleveId);
  if (!Number.isInteger(eleveId) || eleveId <= 0) {
    return res.status(400).json({ error: 'Identifiant élève invalide' });
  }

  const { id: utilisateurId, role, etablissement_id } = req.user;

  try {
    // L'élève doit exister dans le même établissement que l'utilisateur.
    const { rows: eleveRows } = await db.query(
      'SELECT id, etablissement_id FROM eleve WHERE id = $1',
      [eleveId]
    );
    if (
      eleveRows.length === 0 ||
      eleveRows[0].etablissement_id !== etablissement_id
    ) {
      return res.status(404).json({ error: 'Élève introuvable' });
    }

    // Seuls parent, administration et super_admin passent par cette route.
    if (role === 'administration' || role === 'super_admin') return next();

    if (role === 'parent') {
      const { rows } = await db.query(
        `SELECT 1
         FROM parent_eleve pe
         JOIN parent p ON p.id = pe.parent_id
         WHERE p.utilisateur_id = $1
           AND pe.eleve_id = $2
           AND pe.droit_acces = TRUE`,
        [utilisateurId, eleveId]
      );
      if (rows.length > 0) return next();
    }

    return res.status(403).json({
      error: 'Accès refusé : vous n’êtes pas autorisé à consulter les notes de cet élève.',
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = { requireParentEleveAccess };