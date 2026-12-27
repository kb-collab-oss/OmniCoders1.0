const pool = require('../config/db');
const jwt = require('jsonwebtoken');
const speakeasy = require('speakeasy');
const QRCode = require('qrcode');

// POST /api/auth/2fa/verify  (public — tempToken requis)
async function verify2FA(req, res) {
  const { tempToken, code } = req.body;
  if (!tempToken || !code) {
    return res.status(400).json({ error: 'tempToken et code requis' });
  }

  let decoded;
  try {
    decoded = jwt.verify(tempToken, process.env.JWT_SECRET);
  } catch {
    return res.status(401).json({ error: 'Token temporaire invalide ou expiré' });
  }
  if (decoded.stage !== '2fa-pending') {
    return res.status(401).json({ error: 'Token non valide pour 2FA' });
  }

  try {
    const { rows } = await pool.query(
  `SELECT u.id, u.email, u.role, u.etablissement_id, u.totp_secret, u.double_auth,
          COALESCE(e.nom, p.nom, ens.nom) AS nom,
          COALESCE(e.prenom, p.prenom, ens.prenom) AS prenom
   FROM utilisateur u
   LEFT JOIN eleve e ON e.utilisateur_id = u.id
   LEFT JOIN parent p ON p.utilisateur_id = u.id
   LEFT JOIN enseignant ens ON ens.utilisateur_id = u.id
   WHERE u.id = $1`,
  [decoded.id]
);
    if (rows.length === 0) return res.status(401).json({ error: 'Utilisateur introuvable' });
    const user = rows[0];

    if (!user.totp_secret) {
      return res.status(401).json({ error: '2FA non configurée pour ce compte' });
    }

    const verified = speakeasy.totp.verify({
      secret: user.totp_secret,
      encoding: 'base32',
      token: String(code).replace(/\s/g, ''),
      window: 1,
    });
    if (!verified) return res.status(401).json({ error: 'Code 2FA invalide' });

    // JWT complet avec twoFactorVerified
    const token = jwt.sign({
      id: user.id, role: user.role, email: user.email,
      nom: user.nom, prenom: user.prenom,
      etablissement_id: user.etablissement_id,
      twoFactorVerified: true,
    }, process.env.JWT_SECRET, { expiresIn: '8h' });

    res.json({
      token,
      role: user.role,
      email: user.email,
      nom: user.nom,
      prenom: user.prenom,
      etablissement_id: user.etablissement_id,
    });
  } catch (err) {
    console.error('verify2FA', err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
}

// POST /api/auth/2fa/setup  (super_admin authentifié, sans 2FA vérifié)
async function setup2FA(req, res) {
  if (req.user.role !== 'super_admin') {
    return res.status(403).json({ error: 'Réservé au super-administrateur' });
  }

  try {
    // Vérifier l'état actuel de la 2FA
    const { rows } = await pool.query(
      'SELECT double_auth FROM utilisateur WHERE id = $1',
      [req.user.id]
    );
    if (rows.length === 0) {
      return res.status(404).json({ error: 'Utilisateur introuvable' });
    }

    // 🔒 Bloque la réinitialisation si 2FA déjà activée
    // ET que la session courante n'a pas vérifié le code
    if (rows[0].double_auth === true && req.user.twoFactorVerified !== true) {
      return res.status(403).json({
        error: 'Réinitialisation 2FA interdite : vérifiez d\'abord votre code 2FA actuel',
      });
    }

    const secret = speakeasy.generateSecret({
      name: `EduConnect (${req.user.email})`,
      issuer: 'EduConnect',
      length: 20,
    });

    await pool.query(
      'UPDATE utilisateur SET totp_secret = $1 WHERE id = $2',
      [secret.base32, req.user.id]
    );

    const qr = await QRCode.toDataURL(secret.otpauth_url);

    res.json({ secret: secret.base32, qrCode: qr });
  } catch (err) {
    console.error('setup2FA', err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
}

// POST /api/auth/2fa/enable  (super_admin authentifié, code requis)
async function enable2FA(req, res) {
  if (req.user.role !== 'super_admin') {
    return res.status(403).json({ error: 'Réservé au super-administrateur' });
  }
  const { code } = req.body;
  if (!code) return res.status(400).json({ error: 'Code requis' });

  try {
    const { rows } = await pool.query(
      'SELECT totp_secret FROM utilisateur WHERE id = $1',
      [req.user.id]
    );
    if (rows.length === 0 || !rows[0].totp_secret) {
      return res.status(400).json({ error: 'Secret non configuré, lancez setup d\'abord' });
    }

    const verified = speakeasy.totp.verify({
      secret: rows[0].totp_secret,
      encoding: 'base32',
      token: String(code).replace(/\s/g, ''),
      window: 1,
    });
    if (!verified) return res.status(401).json({ error: 'Code invalide' });

    await pool.query(
      'UPDATE utilisateur SET double_auth = TRUE WHERE id = $1',
      [req.user.id]
    );

    // Nouveau JWT avec twoFactorVerified: true
    const newToken = jwt.sign({
      id: req.user.id, role: req.user.role, email: req.user.email,
      nom: req.user.nom, prenom: req.user.prenom,
      etablissement_id: req.user.etablissement_id,
      twoFactorVerified: true,
    }, process.env.JWT_SECRET, { expiresIn: '8h' });

    res.json({ token: newToken, message: '2FA activée' });
  } catch (err) {
    console.error('enable2FA', err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
}

// GET /api/auth/2fa/dev-code?email=...  (dev/demo/test uniquement)
async function devCode(req, res) {
  if (process.env.ENABLE_TEST_ENDPOINTS !== 'true') {
    return res.status(404).json({ error: 'Not found' });
  }
  const { email } = req.query;
  if (!email) return res.status(400).json({ error: 'email requis' });

  try {
    const { rows } = await pool.query(
      'SELECT totp_secret FROM utilisateur WHERE email = $1',
      [email]
    );
    if (rows.length === 0 || !rows[0].totp_secret) {
      return res.status(404).json({ error: 'Pas de secret 2FA pour cet utilisateur' });
    }
    const code = speakeasy.totp({
      secret: rows[0].totp_secret,
      encoding: 'base32',
    });
    res.json({ code });
  } catch {
    res.status(500).json({ error: 'Erreur serveur' });
  }
}

module.exports = { verify2FA, setup2FA, enable2FA, devCode };