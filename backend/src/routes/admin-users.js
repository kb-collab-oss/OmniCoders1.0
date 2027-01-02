
const express = require('express');
const pool = require('../config/db');
const {
  authenticate,
  requireSuperAdmin,
} = require('../middleware/auth');
const { auditAccess } = require('../middleware/audit');

const router = express.Router();

// Récupérer tous les utilisateurs depuis la base Neon
router.get(
  '/',
  authenticate,
  requireSuperAdmin,
  auditAccess({
    action: 'READ_ALL_USERS',
    ressource: 'utilisateur',
  }),
  async (req, res) => {
    try {
      const { rows } = await pool.query(`
        SELECT
          u.id,
          u.email,
          u.role,
          u.actif,
          u.cree_le,
          u.etablissement_id
        FROM utilisateur u
        ORDER BY u.cree_le DESC NULLS LAST, u.id DESC
      `);

      return res.status(200).json(rows);
    } catch (err) {
      console.error('Erreur admin-users:', err);

      return res.status(500).json({
        error: 'Impossible de récupérer les utilisateurs.',
      });
    }
  }
);

module.exports = router;
