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

function calculerMoyennes(notes) {
  const parMatiere = new Map();

  for (const n of notes) {
    if (!parMatiere.has(n.matiere_id)) {
      parMatiere.set(n.matiere_id, {
        matiere_id: n.matiere_id,
        libelle: n.matiere_libelle,
        coefficient: Number(n.matiere_coefficient),
        dispense: true,
        evaluation: [],
        devoir: [],
        composition: [],
      });
    }
    const m = parMatiere.get(n.matiere_id);
    if (n.statut !== 'dispense') m.dispense = false;
    if (n.statut !== 'normale' || n.valeur === null || n.valeur === undefined) continue;
    m[categorie(n.type)].push((Number(n.valeur) / Number(n.bareme)) * 20);
  }

  let somme = 0;
  let poids = 0;
  let incomplete = false;

  const matieres = [...parMatiere.values()].map((m) => {
    const evaluation = moyenne(m.evaluation);
    const devoir = moyenne(m.devoir);
    const composition = moyenne(m.composition);
    const complete = evaluation !== null && devoir !== null && composition !== null;
    const resultat = complete ? arrondir(((evaluation + devoir) / 2 + composition * 2) / 3) : null;
    if (complete) {
      somme += resultat * m.coefficient;
      poids += m.coefficient;
    } else if (!m.dispense) {
      incomplete = true;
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

  return { matieres, generale: !incomplete && poids > 0 ? arrondir(somme / poids) : null };
}

// Moyenne annuelle : seulement quand les trois trimestres ont une moyenne.
function moyenneAnnuelle(generales) {
  if (generales.length !== 3 || generales.some((g) => g === null)) return null;
  return arrondir(moyenne(generales));
}

module.exports = { calculerMoyennes, moyenneAnnuelle };
