const pool = require('../config/db');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');

async function login(req, res) {
  const { email, password } = req.body;

  try {
    const result = await pool.query(
      'SELECT id_utilisateur, nom, prenom, email, mot_de_passe, role FROM utilisateur WHERE email = $1',
      [email]
    );

    if (result.rows.length === 0) {
      return res.status(401).json({ error: 'Email ou mot de passe incorrect' });
    }

    const user = result.rows[0];
    const valid = await bcrypt.compare(password, user.mot_de_passe);

    if (!valid) {
      return res.status(401).json({ error: 'Email ou mot de passe incorrect' });
    }

    const token = jwt.sign(
      { id: user.id_utilisateur, role: user.role, email: user.email },
      process.env.JWT_SECRET || 'secret_dev',
      { expiresIn: '24h' }
    );

    res.json({ token, role: user.role, nom: user.nom, prenom: user.prenom });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
}

module.exports = { login };