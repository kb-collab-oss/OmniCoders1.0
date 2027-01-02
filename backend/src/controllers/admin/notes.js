const { pool, exiger, identifiant, route, appartient } = require('./outils');
const { calculerMoyennes, moyenneAnnuelle } = require('../../services/moyennes');
const { ecrireBulletin, completerBulletin, lireMatieres } = require('../../services/bulletin');
const { persistAudit } = require('../../middleware/audit');

async function lirePeriodes(etab) {
  const { rows } = await pool.query(
    `SELECT id, nom, (debut <= CURRENT_DATE) AS commencee
       FROM periode WHERE etablissement_id = $1 ORDER BY debut`,
    [etab]
  );
  return rows;
}

// Période demandée, sinon la dernière commencée, sinon la première.
function choisirPeriode(periodes, demandee) {
  if (demandee !== undefined) {
    const periode = periodes.find((p) => p.id === identifiant(demandee));
    exiger(periode, 'Période introuvable.', 404);
    return periode;
  }
  return [...periodes].reverse().find((p) => p.commencee) || periodes[0];
}

// Notes publiées d'une période pour les élèves donnés (mêmes règles que l'espace élève).
async function lireNotes(eleveIds, periodeId) {
  const { rows } = await pool.query(
    `SELECT n.id, n.eleve_id, n.intitule, n.valeur, n.bareme, n.coefficient, n.statut, n.type, n.appreciation,
            n.date_evaluation::text AS date_evaluation,
            m.id AS matiere_id, m.libelle AS matiere_libelle, m.coefficient AS matiere_coefficient
       FROM note n
       JOIN matiere m ON m.id = n.matiere_id
      WHERE n.eleve_id = ANY($1) AND n.periode_id = $2
        AND n.publiee = TRUE
        AND (n.date_publication IS NULL OR n.date_publication <= CURRENT_DATE)
        AND n.supprime_le IS NULL
      ORDER BY m.libelle, n.date_evaluation, n.id`,
    [eleveIds, periodeId]
  );
  return rows;
}

// Moyenne annuelle de chaque élève, calculée sur les trois trimestres.
async function lireAnnuelles(eleveIds, periodes, matieres) {
  const parPeriode = [];
  for (const p of periodes.slice(0, 3)) parPeriode.push(await lireNotes(eleveIds, p.id));
  return new Map(
    eleveIds.map((id) => [
      id,
      moyenneAnnuelle(parPeriode.map((notes) => {
        const siennes = notes.filter((n) => n.eleve_id === id);
        // Un trimestre sans aucune note n'entre pas encore dans la moyenne annuelle.
        return siennes.length ? calculerMoyennes(siennes, matieres).generale : null;
      })),
    ])
  );
}

// Élèves d'une classe (ordre alphabétique) avec leurs notes publiées et leurs moyennes.
const listNotes = route(async (req, res) => {
  const etab = req.user.etablissement_id;
  const classeId = identifiant(req.query.classeId);
  await appartient('classe', classeId, etab, 'Classe introuvable.');

  const periodes = await lirePeriodes(etab);
  const liste = periodes.map(({ id, nom }) => ({ id, nom }));
  if (periodes.length === 0) return res.json({ periodes: liste, periodeId: null, bulletinsPublies: false, eleves: [] });
  const periode = choisirPeriode(periodes, req.query.periodeId);

  const { rows: eleves } = await pool.query(
    `SELECT id, nom, prenom, matricule FROM eleve
      WHERE classe_id = $1 AND etablissement_id = $2 AND statut = 'actif'
      ORDER BY nom, prenom`,
    [classeId, etab]
  );
  const notes = await lireNotes(eleves.map((e) => e.id), periode.id);
  const matieres = await lireMatieres(pool, classeId);
  const annuelles = await lireAnnuelles(eleves.map((e) => e.id), periodes, matieres);

  const { rows: publication } = await pool.query(
    'SELECT 1 FROM bulletin_publication WHERE classe_id = $1 AND periode_id = $2',
    [classeId, periode.id]
  );

  return res.json({
    periodes: liste,
    periodeId: periode.id,
    bulletinsPublies: publication.length > 0,
    eleves: eleves.map((e) => {
      const siennes = notes.filter((n) => n.eleve_id === e.id);
      return {
        ...e,
        notes: siennes.map((n) => ({
          id: n.id,
          matiere_id: n.matiere_id,
          intitule: n.intitule,
          valeur: n.valeur === null ? null : Number(n.valeur),
          bareme: Number(n.bareme),
          statut: n.statut,
        })),
        moyennes: calculerMoyennes(siennes, matieres),
        annuelle: annuelles.get(e.id),
      };
    }),
  });
});

// Bulletin PDF d'un élève, pour l'administration de son établissement.
const bulletinEleve = route(async (req, res) => {
  const etab = req.user.etablissement_id;
  const eleveId = identifiant(req.params.id);
  const eleve = await appartient('eleve', eleveId, etab, 'Élève introuvable.');

  const periodes = await lirePeriodes(etab);
  exiger(periodes.length, 'Aucune période définie.', 404);
  const periode = choisirPeriode(periodes, req.query.periodeId);
  const lignes = await lireNotes([eleveId], periode.id);

  const etablissement = (await pool.query('SELECT nom, adresse FROM etablissement WHERE id = $1', [etab])).rows[0];
  const classe = (
    await pool.query('SELECT nom, annee_scolaire FROM classe WHERE id = $1 AND etablissement_id = $2', [eleve.classe_id, etab])
  ).rows[0];

  const matieres = await lireMatieres(pool, eleve.classe_id);
  const annuelle =
    periodes[2]?.id === periode.id ? (await lireAnnuelles([eleveId], periodes, matieres)).get(eleveId) : null;

  const details = await completerBulletin(pool, {
    eleveId,
    classeId: eleve.classe_id,
    periodeId: periode.id,
    notes: lignes,
    moyennes: calculerMoyennes(lignes, matieres),
  });

  // Pas de res.json en cas de succès (flux PDF) : l'audit est écrit explicitement.
  await persistAudit(req, 200, 'TELECHARGEMENT_BULLETIN', 'bulletin', eleveId, { periode_id: periode.id });

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="bulletin-${eleveId}-${periode.id}.pdf"`);
  ecrireBulletin(res, {
    etablissement,
    eleve,
    classe: classe || null,
    periode,
    details,
    annuelle,
  });
});

// Rend les bulletins d'une classe visibles par les élèves, pour une période.
const publierBulletins = route(async (req, res) => {
  const etab = req.user.etablissement_id;
  const classeId = identifiant(req.body?.classeId);
  await appartient('classe', classeId, etab, 'Classe introuvable.');
  const periodes = await lirePeriodes(etab);
  const periodeId = identifiant(req.body?.periodeId);
  exiger(periodes.some((p) => p.id === periodeId), 'Période introuvable.', 404);

  await pool.query(
    `INSERT INTO bulletin_publication (classe_id, periode_id, publie_par)
     VALUES ($1, $2, $3) ON CONFLICT (classe_id, periode_id) DO NOTHING`,
    [classeId, periodeId, req.user.id]
  );
  res.status(201).json({ bulletinsPublies: true });
});

module.exports = { listNotes, bulletinEleve, publierBulletins };
