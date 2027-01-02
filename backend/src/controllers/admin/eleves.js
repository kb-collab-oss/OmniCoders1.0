const { pool, exiger, texte, identifiant, date, route, appartient } = require('./outils');

const DROITS = ['droit_acces', 'droit_justification', 'droit_signature', 'droit_messages'];
const LIENS = ['père', 'mère', 'tuteur'];
const STATUTS_ELEVE = ['actif', 'sorti', 'archive'];

function lireLien(body) {
  exiger(LIENS.includes(body.lien_parente), 'Choisissez le lien de parenté : père, mère ou tuteur.');
  exiger(DROITS.every((d) => body[d] === undefined || typeof body[d] === 'boolean'), 'Droits invalides.');
  return [body.lien_parente, ...DROITS.map((d) => body[d] ?? true)];
}

const SELECT_ELEVE = `
  SELECT e.id, e.matricule, e.prenom, e.nom, e.statut, e.classe_id AS "classeId", COALESCE(c.nom, '') AS classe,
         COALESCE((SELECT json_agg(json_build_object('id', p.id, 'nom', p.prenom || ' ' || p.nom,
                     'lien_parente', pe.lien_parente, 'droit_acces', pe.droit_acces,
                     'droit_justification', pe.droit_justification, 'droit_signature', pe.droit_signature,
                     'droit_messages', pe.droit_messages) ORDER BY p.nom)
                   FROM parent_eleve pe JOIN parent p ON p.id = pe.parent_id WHERE pe.eleve_id = e.id), '[]') AS parents
    FROM eleve e LEFT JOIN classe c ON c.id = e.classe_id
   WHERE e.etablissement_id = $1`;

const unEleve = async (id, etab) => (await pool.query(`${SELECT_ELEVE} AND e.id = $2`, [etab, id])).rows[0];

const listEleves = route(async (req, res) => {
  const params = [req.user.etablissement_id];
  let sql = SELECT_ELEVE;
  const q = texte(req.query.q);
  if (q) {
    params.push(q);
    sql += ` AND strpos(lower(e.prenom || ' ' || e.nom), lower($${params.length})) > 0`;
  }
  if (req.query.classeId) {
    params.push(identifiant(req.query.classeId));
    sql += ` AND e.classe_id = $${params.length}`;
  }
  const { rows } = await pool.query(`${sql} ORDER BY e.nom, e.prenom`, params);
  res.json({ items: rows });
});

const createEleve = route(async (req, res) => {
  const etab = req.user.etablissement_id;
  const b = req.body || {};
  const [matricule, prenom, nom] = [texte(b.matricule, 50), texte(b.prenom), texte(b.nom)];
  exiger(matricule && prenom && nom, 'Le matricule, le prénom et le nom sont obligatoires.');
  const naissance = b.date_naissance ? date(b.date_naissance) : null;
  if (naissance) {
    const age = (Date.now() - Date.parse(naissance)) / (365.25 * 24 * 3600 * 1000);
    exiger(age >= 3 && age <= 25, 'La date de naissance doit correspondre à un âge entre 3 et 25 ans.');
  }
  const classeId = identifiant(b.classeId);
  await appartient('classe', classeId, etab, 'Classe introuvable.');
  const pris = await pool.query('SELECT 1 FROM eleve WHERE etablissement_id = $1 AND matricule = $2', [etab, matricule]);
  exiger(!pris.rows.length, 'Ce matricule est déjà utilisé.', 409);
  const { rows } = await pool.query(
    `INSERT INTO eleve (etablissement_id, classe_id, nom, prenom, date_naissance, matricule)
     VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
    [etab, classeId, nom, prenom, naissance, matricule]
  );
  res.status(201).json(await unEleve(rows[0].id, etab));
});

// Change la classe et/ou le statut (un élève n'est jamais supprimé : il est « sorti » ou « archivé »).
const affectEleve = route(async (req, res) => {
  const etab = req.user.etablissement_id;
  const id = identifiant(req.params.id);
  const { classeId, statut } = req.body || {};
  exiger(classeId !== undefined || statut !== undefined, 'Rien à modifier.');
  exiger(statut === undefined || STATUTS_ELEVE.includes(statut), 'Statut invalide.');
  const classe = classeId === undefined ? null : identifiant(classeId);
  await appartient('eleve', id, etab, 'Élève introuvable.');
  if (classe) await appartient('classe', classe, etab, 'Classe introuvable.');
  await pool.query(
    'UPDATE eleve SET classe_id = COALESCE($1, classe_id), statut = COALESCE($2, statut) WHERE id = $3',
    [classe, statut ?? null, id]
  );
  res.json(await unEleve(id, etab));
});

const linkParent = route(async (req, res) => {
  const etab = req.user.etablissement_id;
  const id = identifiant(req.params.id);
  const parentId = identifiant(req.body?.parentId);
  const lien = lireLien(req.body);
  await appartient('eleve', id, etab, 'Élève introuvable.');
  await appartient('parent', parentId, etab, 'Parent introuvable.');
  const deja = await pool.query('SELECT 1 FROM parent_eleve WHERE parent_id = $1 AND eleve_id = $2', [parentId, id]);
  exiger(!deja.rows.length, 'Ce parent est déjà lié à cet élève.', 409);
  await pool.query(
    `INSERT INTO parent_eleve (parent_id, eleve_id, lien_parente, ${DROITS.join(', ')})
     VALUES ($1, $2, $3, $4, $5, $6, $7)`,
    [parentId, id, ...lien]
  );
  res.status(201).json(await unEleve(id, etab));
});

const updateLink = route(async (req, res) => {
  const etab = req.user.etablissement_id;
  const id = identifiant(req.params.id);
  const parentId = identifiant(req.params.parentId);
  const lien = lireLien(req.body || {});
  await appartient('eleve', id, etab, 'Élève introuvable.');
  const { rowCount } = await pool.query(
    `UPDATE parent_eleve SET lien_parente = $3, droit_acces = $4, droit_justification = $5,
            droit_signature = $6, droit_messages = $7
      WHERE parent_id = $1 AND eleve_id = $2`,
    [parentId, id, ...lien]
  );
  exiger(rowCount, 'Ce parent n’est pas lié à cet élève.', 404);
  res.json(await unEleve(id, etab));
});

const listParents = route(async (req, res) => {
  const { rows } = await pool.query(
    `SELECT p.id, p.prenom, p.nom, u.email,
            COALESCE((SELECT json_agg(json_build_object('id', e.id, 'nom', e.prenom || ' ' || e.nom))
                        FROM parent_eleve pe JOIN eleve e ON e.id = pe.eleve_id WHERE pe.parent_id = p.id), '[]') AS enfants
       FROM parent p JOIN utilisateur u ON u.id = p.utilisateur_id
      WHERE p.etablissement_id = $1 ORDER BY p.nom, p.prenom`,
    [req.user.etablissement_id]
  );
  res.json({ items: rows });
});

const listEnseignants = route(async (req, res) => {
  const { rows } = await pool.query(
    'SELECT id, prenom, nom, specialites FROM enseignant WHERE etablissement_id = $1 ORDER BY nom, prenom',
    [req.user.etablissement_id]
  );
  res.json({ items: rows });
});

module.exports = { listEleves, createEleve, affectEleve, linkParent, updateLink, listParents, listEnseignants };
