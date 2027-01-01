const { pool, exiger, texte, identifiant, date, route, transaction, appartient } = require('./outils');

const listCirculaires = route(async (req, res) => {
  const { rows } = await pool.query(
    `SELECT m.id, m.objet AS titre, m.date_envoi AS date, count(d.utilisateur_id)::int AS destinataires,
            count(*) FILTER (WHERE d.lu)::int AS lus
       FROM message m
       JOIN utilisateur u ON u.id = m.expediteur_id
       LEFT JOIN message_destinataire d ON d.message_id = m.id
      WHERE m.circulaire AND u.etablissement_id = $1
      GROUP BY m.id ORDER BY m.date_envoi DESC`,
    [req.user.etablissement_id]
  );
  res.json({ items: rows });
});

const getCirculaire = route(async (req, res) => {
  const id = identifiant(req.params.id);
  const circulaire = await pool.query(
    `SELECT m.id, m.objet AS titre, m.contenu AS message, m.date_envoi AS date
       FROM message m JOIN utilisateur u ON u.id = m.expediteur_id
      WHERE m.id = $1 AND m.circulaire AND u.etablissement_id = $2`,
    [id, req.user.etablissement_id]
  );
  exiger(circulaire.rows.length, 'Circulaire introuvable.', 404);
  const { rows } = await pool.query(
    `SELECT u.id, COALESCE(p.prenom || ' ' || p.nom, t.prenom || ' ' || t.nom, u.email) AS nom,
            u.role, d.lu, d.date_lecture AS "luLe"
       FROM message_destinataire d
       JOIN utilisateur u ON u.id = d.utilisateur_id
       LEFT JOIN parent p ON p.utilisateur_id = u.id
       LEFT JOIN enseignant t ON t.utilisateur_id = u.id
      WHERE d.message_id = $1 ORDER BY d.lu, nom`,
    [id]
  );
  res.json({ ...circulaire.rows[0], lecteurs: rows });
});

const createCirculaire = route(async (req, res) => {
  const etab = req.user.etablissement_id;
  const b = req.body || {};
  const [titre, message] = [texte(b.titre, 200), texte(b.message, 5000)];
  exiger(titre && message, 'Le titre et le message sont obligatoires.');
  exiger(['tous', 'classe'].includes(b.cible?.type), 'Choisissez les destinataires.');
  const classeId = b.cible.type === 'classe' ? identifiant(b.cible.classeId) : null;
  if (classeId) await appartient('classe', classeId, etab, 'Classe introuvable.');

  const out = await transaction(async (db) => {
    const { rows } = await db.query(
      'INSERT INTO message (expediteur_id, objet, contenu, circulaire) VALUES ($1, $2, $3, TRUE) RETURNING id',
      [req.user.id, titre, message]
    );
    const qui = classeId
      ? `u.id IN (SELECT p.utilisateur_id FROM parent p
                    JOIN parent_eleve pe ON pe.parent_id = p.id AND pe.droit_messages
                    JOIN eleve e ON e.id = pe.eleve_id AND e.statut = 'actif'
                   WHERE e.classe_id = $3)`
      : "u.role IN ('parent', 'enseignant', 'eleve')";
    const { rowCount } = await db.query(
      `INSERT INTO message_destinataire (message_id, utilisateur_id)
       SELECT $1, u.id FROM utilisateur u WHERE u.etablissement_id = $2 AND u.actif AND ${qui}`,
      classeId ? [rows[0].id, etab, classeId] : [rows[0].id, etab]
    );
    exiger(rowCount, 'Aucun destinataire pour cette circulaire.');
    return { id: rows[0].id, destinataires: rowCount };
  });
  res.status(201).json(out);
});

// Aucun service d'envoi (mail, notification) n'existe : ne pas annoncer une relance qui ne part pas.
const remindCirculaire = (req, res) =>
  res.status(501).json({ error: 'La relance n’est pas disponible : aucun service d’envoi n’est configuré.' });

const SELECT_AUTORISATION = `
  SELECT a.id, a.titre, COALESCE(a.description, '') AS description, to_char(a.date_limite, 'YYYY-MM-DD') AS date_limite,
         count(r.eleve_id)::int AS total,
         count(*) FILTER (WHERE r.reponse = 'accord')::int AS signees,
         count(*) FILTER (WHERE r.reponse = 'refus')::int AS refusees
    FROM autorisation a
    JOIN utilisateur u ON u.id = a.createur_id
    LEFT JOIN autorisation_reponse r ON r.autorisation_id = a.id
   WHERE u.etablissement_id = $1`;

const listAutorisations = route(async (req, res) => {
  const { rows } = await pool.query(`${SELECT_AUTORISATION} GROUP BY a.id ORDER BY a.id DESC`, [req.user.etablissement_id]);
  res.json({ items: rows });
});

const getAutorisation = route(async (req, res) => {
  const id = identifiant(req.params.id);
  const found = await pool.query(`${SELECT_AUTORISATION} AND a.id = $2 GROUP BY a.id`, [req.user.etablissement_id, id]);
  exiger(found.rows.length, 'Autorisation introuvable.', 404);
  const { rows } = await pool.query(
    `SELECT e.id, e.prenom || ' ' || e.nom AS nom,
            CASE r.reponse WHEN 'accord' THEN 'signee' WHEN 'refus' THEN 'refusee' ELSE 'en_attente' END AS statut
       FROM autorisation_reponse r JOIN eleve e ON e.id = r.eleve_id
      WHERE r.autorisation_id = $1 ORDER BY e.nom, e.prenom`,
    [id]
  );
  res.json({ ...found.rows[0], eleves: rows });
});

const createAutorisation = route(async (req, res) => {
  const etab = req.user.etablissement_id;
  const b = req.body || {};
  const titre = texte(b.titre, 200);
  exiger(titre, 'Le titre est obligatoire.');
  const limite = date(b.date_limite, 'La date limite est obligatoire.');
  exiger(limite >= new Date().toISOString().slice(0, 10), 'La date limite ne peut pas être passée.');
  const classeId = identifiant(b.classeId);
  await appartient('classe', classeId, etab, 'Classe introuvable.');

  const id = await transaction(async (db) => {
    const { rows } = await db.query(
      'INSERT INTO autorisation (createur_id, titre, description, date_limite) VALUES ($1, $2, $3, $4) RETURNING id',
      [req.user.id, titre, texte(b.description, 2000) || null, limite]
    );
    const { rowCount } = await db.query(
      `INSERT INTO autorisation_reponse (autorisation_id, eleve_id)
       SELECT $1, id FROM eleve WHERE classe_id = $2 AND statut = 'actif'`,
      [rows[0].id, classeId]
    );
    exiger(rowCount, 'Cette classe n’a aucun élève actif.');
    return rows[0].id;
  });
  res.status(201).json({ id });
});

module.exports = { listCirculaires, getCirculaire, createCirculaire, remindCirculaire, listAutorisations, getAutorisation, createAutorisation };
