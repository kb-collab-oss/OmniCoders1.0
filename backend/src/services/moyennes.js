// Calcul des moyennes. Fonctions pures : testables sans base de données.
// Matière = ((évaluation + devoir) / 2 + composition x 2) / 3, notes ramenées sur 20.
// Trimestre = somme(moyenne matière x coefficient) / somme des coefficients.
// Année = (T1 + T2 + T3) / 3.

function arrondir(n) {
  return Math.round(n * 100) / 100;
}

const moyenne = (liste) => (liste.length ? liste.reduce((a, b) => a + b, 0) / liste.length : null);

// Les anciens types sont rattachés à l'une des trois catégories.
function categorie(type) {
  if (type === 'composition' || type === 'examen') return 'composition';
  if (type === 'devoir' || type === 'devoir_maison') return 'devoir';
  return 'evaluation';
}

// `matieres` : toutes les matières de la classe. Une matière sans note figure au bulletin,
// et chaque note manquante compte 0 (sauf matière dont l'élève est dispensé).
function calculerMoyennes(notes, matieres = []) {
  const parMatiere = new Map(matieres.map((m) => [m.matiere_id, {
    matiere_id: m.matiere_id,
    libelle: m.matiere_libelle,
    coefficient: Number(m.matiere_coefficient),
    dispense: null,
    evaluation: [],
    devoir: [],
    composition: [],
  }]));

  for (const n of notes) {
    if (!parMatiere.has(n.matiere_id)) {
      parMatiere.set(n.matiere_id, {
        matiere_id: n.matiere_id,
        libelle: n.matiere_libelle,
        coefficient: Number(n.matiere_coefficient),
        dispense: null,
        evaluation: [],
        devoir: [],
        composition: [],
      });
    }
    const m = parMatiere.get(n.matiere_id);
    m.dispense = n.statut === 'dispense' && m.dispense !== false;
    if (n.statut !== 'normale' || n.valeur === null || n.valeur === undefined) continue;
    m[categorie(n.type)].push((Number(n.valeur) / Number(n.bareme)) * 20);
  }

  let somme = 0;
  let poids = 0;

  const lignes = [...parMatiere.values()].map((m) => {
    const note = (liste) => (liste.length ? moyenne(liste) : m.dispense ? null : 0);
    const evaluation = note(m.evaluation);
    const devoir = note(m.devoir);
    const composition = note(m.composition);
    const resultat = m.dispense ? null : arrondir(((evaluation + devoir) / 2 + composition * 2) / 3);
    if (resultat !== null) {
      somme += resultat * m.coefficient;
      poids += m.coefficient;
    }
    return {
      matiere_id: m.matiere_id,
      libelle: m.libelle,
      coefficient: m.coefficient,
      evaluation: evaluation === null ? null : arrondir(evaluation),
      devoir: devoir === null ? null : arrondir(devoir),
      composition: composition === null ? null : arrondir(composition),
      moyenne: resultat,
    };
  });

  return { matieres: lignes, generale: poids > 0 ? arrondir(somme / poids) : null };
}

// Moyenne annuelle : seulement quand les trois trimestres ont une moyenne.
function moyenneAnnuelle(generales) {
  if (generales.length !== 3 || generales.some((g) => g === null)) return null;
  return arrondir(moyenne(generales));
}

module.exports = { calculerMoyennes, moyenneAnnuelle };
