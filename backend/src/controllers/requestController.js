const pool = require('../config/db');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');

// --- FONCTION EXISTANTE ---
async function login(req, res) {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ error: 'Email et mot de passe requis' });
  }

  try {
    const query = `
      SELECT u.id, u.email, u.mot_de_passe_hash, u.role,
             COALESCE(e.nom, p.nom, ens.nom) AS nom,
             COALESCE(e.prenom, p.prenom, ens.prenom) AS prenom
      FROM utilisateur u
      LEFT JOIN eleve e ON e.utilisateur_id = u.id
      LEFT JOIN parent p ON p.utilisateur_id = u.id
      LEFT JOIN enseignant ens ON ens.utilisateur_id = u.id
      WHERE u.email = $1
    `;
    const result = await pool.query(query, [email]);

    if (result.rows.length === 0) {
      return res.status(401).json({ error: 'Email ou mot de passe incorrect' });
    }

    const user = result.rows[0];
    const valid = await bcrypt.compare(password, user.mot_de_passe_hash);

    if (!valid) {
      return res.status(401).json({ error: 'Email ou mot de passe incorrect' });
    }

    const token = jwt.sign(
      { id: user.id, role: user.role, email: user.email, nom: user.nom, prenom: user.prenom },
      process.env.JWT_SECRET,
      { expiresIn: '24h' }
    );

    res.json({ token, role: user.role, email: user.email, nom: user.nom, prenom: user.prenom });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
}

// --- NOUVELLES FONCTIONS (Pour éviter le crash) ---
// Vous ou un collègue les coderez plus tard.
async function getRequests(req, res) {
  res.status(200).json({ message: "Liste des requêtes admin (à implémenter)" });
}

async function approveRequest(req, res) {
  res.status(200).json({ message: "Requête approuvée (à implémenter)" });
}

async function rejectRequest(req, res) {
  res.status(200).json({ message: "Requête rejetée (à implémenter)" });
}

// --- EXPORTATION ---
module.exports = { 
  login, 
  getRequests, 
  approveRequest, 
  rejectRequest 
};