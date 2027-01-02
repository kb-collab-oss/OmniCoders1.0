const pool = require('../config/db');
const logger = require('../config/logger');
const { parsePositiveInt, handleDbError } = require('./parentAccess');

const PG_INT_MAX = 2147483647;
const MAX_OBJET_LENGTH = 200;
const MAX_MESSAGE_LENGTH = 5000;

function parseBodyPositiveInt(raw) {
  if (typeof raw === 'number') {
    if (!Number.isInteger(raw) || raw < 1 || raw > PG_INT_MAX) {
      return null;
    }
    return raw;
  }
  return parsePositiveInt(raw);
}

async function fetchReceivedMessages(req, res, circulaireFilter, eventName) {
  try {
    const params = [req.parent.utilisateur_id, req.parent.etablissement_id];
    let circulaireClause = '';

    if (circulaireFilter !== null) {
      params.push(circulaireFilter);
      circulaireClause = 'AND m.circulaire = $3';
    }

    const result = await pool.query(
      `SELECT m.id, m.objet, m.contenu, m.date_envoi, m.circulaire,
              md.lu, md.date_lecture,
              m.expediteur_id,
              u.role AS expediteur_role,
              u.email AS expediteur_email,
              COALESCE(
                ens.prenom || ' ' || ens.nom,
                par.prenom || ' ' || par.nom,
                u.email
              ) AS expediteur_nom
       FROM message_destinataire md
       JOIN message m ON m.id = md.message_id
       JOIN utilisateur u ON u.id = m.expediteur_id
       LEFT JOIN enseignant ens ON ens.utilisateur_id = u.id
       LEFT JOIN parent par ON par.utilisateur_id = u.id
       WHERE md.utilisateur_id = $1
         AND u.etablissement_id = $2
         ${circulaireClause}
       ORDER BY m.date_envoi DESC, m.id DESC`,
      params
    );

    return res.json(result.rows);
  } catch (err) {
    return handleDbError(err, res, req, eventName, 'Erreur serveur');
  }
}

async function getMessagesRecus(req, res) {
  const { circulaire } = req.query;
  let circulaireFilter = null;

  if (circulaire !== undefined) {
    if (circulaire === 'true') {
      circulaireFilter = true;
    } else if (circulaire === 'false') {
      circulaireFilter = false;
    } else {
      return res.status(400).json({
        error: 'Paramètre circulaire invalide (true ou false attendu)',
      });
    }
  }

  return fetchReceivedMessages(req, res, circulaireFilter, 'parent_get_messages_recus_error');
}

async function getCirculaires(req, res) {
  return fetchReceivedMessages(req, res, true, 'parent_get_circulaires_error');
}

async function getMessagesEnvoyes(req, res) {
  try {
    const result = await pool.query(
      `SELECT m.id, m.objet, m.contenu, m.date_envoi, m.circulaire,
              md.utilisateur_id AS destinataire_id,
              md.lu, md.date_lecture,
              u.role AS destinataire_role,
              u.email AS destinataire_email,
              COALESCE(
                ens.prenom || ' ' || ens.nom,
                par.prenom || ' ' || par.nom,
                u.email
              ) AS destinataire_nom
       FROM message m
       JOIN message_destinataire md ON md.message_id = m.id
       JOIN utilisateur u ON u.id = md.utilisateur_id
       LEFT JOIN enseignant ens ON ens.utilisateur_id = u.id
       LEFT JOIN parent par ON par.utilisateur_id = u.id
       WHERE m.expediteur_id = $1
         AND u.etablissement_id = $2
       ORDER BY m.date_envoi DESC, m.id DESC`,
      [req.parent.utilisateur_id, req.parent.etablissement_id]
    );
    return res.json(result.rows);
  } catch (err) {
    return handleDbError(err, res, req, 'parent_get_messages_envoyes_error', 'Erreur serveur');
  }
}

async function getDestinataires(req, res) {
  try {
    const result = await pool.query(
      `SELECT u.id,
              u.role,
              u.email,
              CASE
                WHEN u.role = 'enseignant'
                  THEN COALESCE(NULLIF(TRIM(COALESCE(ens.prenom, '') || ' ' || COALESCE(ens.nom, '')), ''), u.email)
                ELSE 'Administration'
              END AS nom,
              COALESCE(
                STRING_AGG(DISTINCT m.libelle, ', ' ORDER BY m.libelle),
                CASE WHEN u.role = 'administration' THEN 'Administration / Vie scolaire' ELSE NULL END
              ) AS details,
              COALESCE(
                ARRAY_AGG(DISTINCT e.id) FILTER (WHERE e.id IS NOT NULL),
                ARRAY[]::INT[]
              ) AS eleve_ids
       FROM utilisateur u
       LEFT JOIN enseignant ens
         ON ens.utilisateur_id = u.id
        AND ens.etablissement_id = $2
       LEFT JOIN affectation aff
         ON u.role = 'enseignant'
        AND aff.enseignant_id = ens.id
       LEFT JOIN matiere m
         ON m.id = aff.matiere_id
       LEFT JOIN eleve e
         ON u.role = 'enseignant'
        AND e.classe_id = aff.classe_id
        AND e.etablissement_id = $2
       LEFT JOIN parent_eleve pe
         ON u.role = 'enseignant'
        AND pe.eleve_id = e.id
        AND pe.parent_id = $1
        AND pe.droit_acces = TRUE
        AND pe.droit_messages = TRUE
       WHERE u.etablissement_id = $2
         AND u.actif = TRUE
         AND (
           (
             u.role = 'administration'
             AND EXISTS (
               SELECT 1
               FROM parent_eleve pe_adm
               JOIN eleve e_adm ON e_adm.id = pe_adm.eleve_id
               WHERE pe_adm.parent_id = $1
                 AND e_adm.etablissement_id = $2
                 AND pe_adm.droit_acces = TRUE
                 AND pe_adm.droit_messages = TRUE
             )
           )
           OR (
             u.role = 'enseignant'
             AND pe.eleve_id IS NOT NULL
           )
         )
       GROUP BY u.id, u.role, u.email, ens.prenom, ens.nom
       ORDER BY CASE u.role WHEN 'administration' THEN 0 ELSE 1 END, nom ASC, u.id ASC`,
      [req.parent.id, req.parent.etablissement_id]
    );
    return res.json(result.rows);
  } catch (err) {
    return handleDbError(err, res, req, 'parent_get_destinataires_error', 'Erreur serveur');
  }
}

async function marquerMessageLu(req, res) {
  const messageId = parsePositiveInt(req.params.messageId);
  if (messageId === null) {
    return res.status(400).json({
      error: 'Identifiant de message invalide',
    });
  }

  try {
    const result = await pool.query(
      `UPDATE message_destinataire md
       SET lu = TRUE,
           date_lecture = COALESCE(md.date_lecture, now())
       FROM message m
       JOIN utilisateur u ON u.id = m.expediteur_id
       WHERE md.message_id = m.id
         AND md.message_id = $1
         AND md.utilisateur_id = $2
         AND u.etablissement_id = $3
       RETURNING md.message_id, md.lu, md.date_lecture`,
      [messageId, req.parent.utilisateur_id, req.parent.etablissement_id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        error: 'Message introuvable',
      });
    }

    return res.json(result.rows[0]);
  } catch (err) {
    return handleDbError(err, res, req, 'parent_marquer_message_lu_error', 'Erreur serveur');
  }
}

async function envoyerMessage(req, res) {
  const body = req.body || {};
  const destinataireId = parseBodyPositiveInt(body.destinataire_id);

  if (destinataireId === null) {
    return res.status(400).json({
      error: 'Identifiant de destinataire invalide',
    });
  }

  if (destinataireId === req.parent.utilisateur_id) {
    return res.status(400).json({
      error: 'Vous ne pouvez pas vous envoyer un message à vous-même',
    });
  }

  let objet = null;
  if (body.objet !== undefined && body.objet !== null) {
    if (typeof body.objet !== 'string') {
      return res.status(400).json({
        error: "L'objet doit être un texte",
      });
    }
    const objetNettoye = body.objet.trim();
    if (objetNettoye.length > MAX_OBJET_LENGTH) {
      return res.status(400).json({
        error: `L'objet ne doit pas dépasser ${MAX_OBJET_LENGTH} caractères`,
      });
    }
    objet = objetNettoye.length > 0 ? objetNettoye : null;
  }

  if (typeof body.contenu !== 'string' || !body.contenu.trim()) {
    return res.status(400).json({
      error: 'Le contenu du message est requis',
    });
  }

  const contenu = body.contenu.trim();
  if (contenu.length > MAX_MESSAGE_LENGTH) {
    return res.status(400).json({
      error: `Le contenu ne doit pas dépasser ${MAX_MESSAGE_LENGTH} caractères`,
    });
  }

  try {
    const authRes = await pool.query(
      `SELECT u.id
       FROM utilisateur u
       WHERE u.id = $1
         AND u.etablissement_id = $2
         AND u.actif = TRUE
         AND (
           (
             u.role = 'administration'
             AND EXISTS (
               SELECT 1
               FROM parent_eleve pe
               JOIN eleve e ON e.id = pe.eleve_id
               WHERE pe.parent_id = $3
                 AND e.etablissement_id = $2
                 AND pe.droit_acces = TRUE
                 AND pe.droit_messages = TRUE
             )
           )
           OR (
             u.role = 'enseignant'
             AND EXISTS (
               SELECT 1
               FROM enseignant ens
               JOIN affectation aff ON aff.enseignant_id = ens.id
               JOIN eleve e ON e.classe_id = aff.classe_id
               JOIN parent_eleve pe ON pe.eleve_id = e.id
               WHERE ens.utilisateur_id = u.id
                 AND ens.etablissement_id = $2
                 AND e.etablissement_id = $2
                 AND pe.parent_id = $3
                 AND pe.droit_acces = TRUE
                 AND pe.droit_messages = TRUE
             )
           )
         )`,
      [destinataireId, req.parent.etablissement_id, req.parent.id]
    );

    if (authRes.rows.length === 0) {
      return res.status(403).json({
        error: 'Destinataire non autorisé ou droit de messagerie désactivé',
      });
    }
  } catch (err) {
    return handleDbError(err, res, req, 'parent_check_destinataire_error', 'Erreur serveur');
  }

  let client;
  try {
    client = await pool.connect();
    await client.query('BEGIN');

    const msgRes = await client.query(
      `INSERT INTO message (expediteur_id, objet, contenu, circulaire)
       VALUES ($1, $2, $3, FALSE)
       RETURNING id, expediteur_id, objet, contenu, date_envoi, circulaire`,
      [req.parent.utilisateur_id, objet, contenu]
    );

    const message = msgRes.rows[0];

    await client.query(
      `INSERT INTO message_destinataire (message_id, utilisateur_id)
       VALUES ($1, $2)`,
      [message.id, destinataireId]
    );

    await client.query('COMMIT');

    return res.status(201).json({
      ...message,
      destinataire_id: destinataireId,
    });
  } catch (err) {
    if (client) {
      try {
        await client.query('ROLLBACK');
      } catch (rollbackErr) {
        logger.error('parent_send_message_rollback_error', {
          error: rollbackErr.message,
        });
      }
    }
    return handleDbError(err, res, req, 'parent_envoyer_message_error', 'Erreur serveur');
  } finally {
    if (client) {
      client.release();
    }
  }
}

module.exports = {
  getMessagesRecus,
  getMessagesEnvoyes,
  getCirculaires,
  getDestinataires,
  marquerMessageLu,
  envoyerMessage,
};