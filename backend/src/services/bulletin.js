const PDFDocument = require('pdfkit');

const nombre = (n) => Number(n).toLocaleString('fr-FR', { maximumFractionDigits: 2 });
const arrondir = (n) => Math.round(n * 100) / 100;

function mention(m) {
  if (m === null) return 'Incomplète';
  if (m >= 16) return 'Très bien';
  if (m >= 14) return 'Bien';
  if (m >= 12) return 'Assez bien';
  if (m >= 10) return 'Passable';
  return 'Insuffisant';
}

// Rassemble ce qui figure sur le bulletin : enseignants, appréciations, totaux, absences.
async function completerBulletin(pool, { eleveId, classeId, periodeId, notes, moyennes }) {
  const { rows: profs } = await pool.query(
    `SELECT a.matiere_id, e.nom, e.prenom
       FROM affectation a
       JOIN enseignant e ON e.id = a.enseignant_id
       JOIN classe c ON c.id = a.classe_id AND c.annee_scolaire = a.annee_scolaire
      WHERE a.classe_id = $1`,
    [classeId]
  );
  const { rows: assiduite } = await pool.query(
    `SELECT a.type, COUNT(*)::int AS total
       FROM absence a
       JOIN periode p ON p.id = $2 AND a.date_absence BETWEEN p.debut AND p.fin
      WHERE a.eleve_id = $1 AND a.supprime_le IS NULL
      GROUP BY a.type`,
    [eleveId, periodeId]
  );
  const { rows: naissance } = await pool.query(
    "SELECT to_char(date_naissance, 'DD/MM/YYYY') AS date_naissance FROM eleve WHERE id = $1",
    [eleveId]
  );

  let totalCoefficients = 0;
  let totalPoints = 0;
  const lignes = moyennes.matieres.map((m) => {
    const prof = profs.find((p) => p.matiere_id === m.matiere_id);
    const avecTexte = notes.filter((n) => n.matiere_id === m.matiere_id && n.appreciation);
    const points = m.moyenne === null ? null : arrondir(m.moyenne * m.coefficient);
    if (points !== null) {
      totalCoefficients += m.coefficient;
      totalPoints += points;
    }
    const continu = m.evaluation === null || m.devoir === null ? null : arrondir((m.evaluation + m.devoir) / 2);
    return {
      ...m,
      enseignant: prof ? `${prof.prenom} ${prof.nom}` : '',
      continu,
      points,
      appreciation: avecTexte.length ? avecTexte[avecTexte.length - 1].appreciation : mention(m.moyenne),
    };
  });
  const compter = (type) => assiduite.find((a) => a.type === type)?.total || 0;

  return {
    matieres: lignes,
    generale: moyennes.generale,
    totalCoefficients,
    totalPoints: arrondir(totalPoints),
    absences: compter('absence'),
    retards: compter('retard'),
    date_naissance: naissance[0]?.date_naissance || '',
  };
}

// Génère le bulletin d'une période et l'écrit dans `sortie` (flux HTTP).
function ecrireBulletin(sortie, { etablissement, eleve, classe, periode, details, annuelle = null }) {
  const doc = new PDFDocument({ size: 'A4', layout: 'landscape', margin: 36, info: { Title: `Bulletin ${periode.nom} - ${eleve.prenom} ${eleve.nom}` } });
  doc.pipe(sortie);
  const gauche = 36;
  const largeur = doc.page.width - 72;

  doc.font('Helvetica-Bold').fontSize(11).text('République Algérienne Démocratique et Populaire', { align: 'center' });
  doc.text("Ministère de l'Éducation Nationale", { align: 'center' });
  doc.moveDown(0.5).fontSize(15).text(`Bulletin de notes - ${periode.nom}`, { align: 'center' });
  doc.moveDown(0.5).font('Helvetica').fontSize(10);
  doc.text(`Établissement : ${etablissement?.nom || ''}      Année scolaire : ${classe?.annee_scolaire || ''}`);
  doc.text(`Nom et prénom : ${eleve.nom} ${eleve.prenom}      Né(e) le : ${details.date_naissance}      Classe : ${classe?.nom || ''}      Matricule : ${eleve.matricule}`);

  const colonnes = [
    ['Matière / Enseignant', 150], ['Évaluation\n/20', 60], ['Devoir\n/20', 55], ['Moy. continue', 60],
    ['Composition\n/20', 70], ['Moyenne\n/20', 60], ['Coef.', 40], ['Moy. x Coef.', 60], ['Appréciation', largeur - 555],
  ];
  let y = doc.y + 10;
  const ligne = (valeurs, hauteur, gras = false) => {
    if (y + hauteur > doc.page.height - 36) {
      doc.addPage();
      y = 36;
    }
    let x = gauche;
    doc.font(gras ? 'Helvetica-Bold' : 'Helvetica').fontSize(8.5);
    colonnes.forEach(([, w], i) => {
      doc.rect(x, y, w, hauteur).stroke();
      doc.text(String(valeurs[i]), x + 3, y + 4, { width: w - 6, height: hauteur - 5, align: i === 0 || i === 8 ? 'left' : 'center', ellipsis: true });
      x += w;
    });
    y += hauteur;
  };

  ligne(colonnes.map(([titre]) => titre), 28, true);
  details.matieres.forEach((m) => ligne([
    `${m.libelle}\n${m.enseignant}`, nombre(m.evaluation), nombre(m.devoir), nombre(m.continu),
    nombre(m.composition), nombre(m.moyenne), nombre(m.coefficient), nombre(m.points), m.appreciation,
  ], 26));
  ligne(['Totaux', '', '', '', '', '', nombre(details.totalCoefficients), nombre(details.totalPoints), ''], 18, true);

  if (y > doc.page.height - 130) {
    doc.addPage();
    y = 36;
  }
  doc.x = gauche;
  doc.y = y + 10;
  doc.font('Helvetica-Bold').fontSize(11);
  doc.text(`Moyenne du trimestre : ${details.generale === null ? 'incomplète' : `${nombre(details.generale)} / 20`}`);
  if (annuelle !== null) doc.text(`Moyenne annuelle : ${nombre(annuelle)} / 20`);
  doc.font('Helvetica').fontSize(10).text(`Absences : ${details.absences}      Retards : ${details.retards}`);
  doc.moveDown(0.8).text('Observations du conseil de classe : ....................................................................................');
  doc.moveDown(0.8).text('Le directeur (signature et cachet) :', { align: 'right' });
  doc.end();
}

// Toutes les matières suivies par la classe (celles de son niveau ou communes à tous).
async function lireMatieres(pool, classeId) {
  const { rows } = await pool.query(
    `SELECT m.id AS matiere_id, m.libelle AS matiere_libelle, m.coefficient AS matiere_coefficient
       FROM matiere m
       JOIN classe c ON c.etablissement_id = m.etablissement_id AND (m.niveau IS NULL OR m.niveau = c.niveau)
      WHERE c.id = $1 ORDER BY m.libelle`,
    [classeId]
  );
  return rows;
}

module.exports = { ecrireBulletin, completerBulletin, lireMatieres };
