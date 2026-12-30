const PDFDocument = require('pdfkit');

const nombre = (n) => Number(n).toLocaleString('fr-FR', { maximumFractionDigits: 2 });

// Génère le relevé de notes d'une période et l'écrit dans `sortie` (flux HTTP).
// `donnees` : { etablissement, eleve, classe, periode, notes, moyennes }
function ecrireBulletin(sortie, donnees) {
  const { etablissement, eleve, classe, periode, notes, moyennes } = donnees;
  const doc = new PDFDocument({ size: 'A4', margin: 50, info: { Title: `Bulletin ${periode.nom} - ${eleve.prenom} ${eleve.nom}` } });
  doc.pipe(sortie);

  const gauche = doc.page.margins.left;
  const largeur = doc.page.width - gauche - doc.page.margins.right;

  doc.fillColor('#1b2f6b').fontSize(18).font('Helvetica-Bold').text(etablissement?.nom || 'Établissement');
  if (etablissement?.adresse) doc.fontSize(9).font('Helvetica').fillColor('#5a6679').text(etablissement.adresse);

  doc.moveDown(1).fontSize(16).font('Helvetica-Bold').fillColor('#1b2f6b').text(`Bulletin de notes - ${periode.nom}`);
  doc.moveDown(0.5).fontSize(11).font('Helvetica').fillColor('#1c2433');
  doc.text(`Élève : ${eleve.prenom} ${eleve.nom}   (matricule ${eleve.matricule})`);
  if (classe) doc.text(`Classe : ${classe.nom}   -   Année scolaire ${classe.annee_scolaire}`);

  // Tableau des matières
  doc.moveDown(1.2);
  const colonnes = [
    { titre: 'Matière', x: gauche, w: largeur - 170 },
    { titre: 'Coefficient', x: gauche + largeur - 170, w: 80 },
    { titre: 'Moyenne /20', x: gauche + largeur - 90, w: 90 },
  ];
  let y = doc.y;
  doc.rect(gauche, y, largeur, 22).fill('#1b2f6b');
  doc.fillColor('#ffffff').font('Helvetica-Bold').fontSize(10);
  colonnes.forEach((c) => doc.text(c.titre, c.x + 8, y + 6, { width: c.w - 8 }));
  y += 22;

  doc.font('Helvetica').fontSize(11).fillColor('#1c2433');
  moyennes.matieres.forEach((m, i) => {
    if (i % 2 === 0) doc.rect(gauche, y, largeur, 22).fill('#f4f7fb');
    doc.fillColor('#1c2433');
    doc.text(m.libelle, colonnes[0].x + 8, y + 6, { width: colonnes[0].w - 8 });
    doc.text(nombre(m.coefficient), colonnes[1].x + 8, y + 6, { width: colonnes[1].w - 8 });
    doc.text(m.moyenne === null ? '-' : nombre(m.moyenne), colonnes[2].x + 8, y + 6, { width: colonnes[2].w - 8 });
    y += 22;
  });

  doc.rect(gauche, y, largeur, 26).fill('#e8f0fb');
  doc.fillColor('#1b2f6b').font('Helvetica-Bold').fontSize(12);
  doc.text('Moyenne générale', colonnes[0].x + 8, y + 7, { width: colonnes[0].w });
  doc.text(moyennes.generale === null ? '-' : `${nombre(moyennes.generale)} / 20`, colonnes[2].x + 8, y + 7, { width: colonnes[2].w - 8 });
  y += 26;

  // Appréciations des enseignants
  const avecAppreciation = notes.filter((n) => n.appreciation);
  if (avecAppreciation.length > 0) {
    doc.y = y + 20;
    doc.x = gauche;
    doc.fillColor('#1b2f6b').font('Helvetica-Bold').fontSize(13).text('Appréciations');
    doc.moveDown(0.4).font('Helvetica').fontSize(10.5).fillColor('#1c2433');
    avecAppreciation.forEach((n) => {
      doc.font('Helvetica-Bold').text(`${n.matiere} - ${n.intitule || 'Évaluation'} : `, { continued: true });
      doc.font('Helvetica').text(n.appreciation);
      doc.moveDown(0.3);
    });
  }

  doc.fontSize(8.5).fillColor('#5a6679').text(
    'Document généré automatiquement à partir des notes publiées. Il ne remplace pas le bulletin officiel validé par la direction.',
    gauche,
    doc.page.height - 70,
    { width: largeur }
  );

  doc.end();
}

module.exports = { ecrireBulletin };
