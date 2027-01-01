// Calcul des moyennes. Fonctions pures : testables sans base de données.
// Chaque note est ramenée sur 20, puis pondérée par son coefficient.
// Les notes « absent » ou « dispense » (ou sans valeur) ne sont pas comptabilisées.

function arrondir(n) {
  return Math.round(n * 100) / 100;
}

function calculerMoyennes(notes) {
  const parMatiere = new Map();

  for (const n of notes) {
    if (!parMatiere.has(n.matiere_id)) {
      parMatiere.set(n.matiere_id, {
        matiere_id: n.matiere_id,
        libelle: n.matiere_libelle,
        coefficient: Number(n.matiere_coefficient),
        somme: 0,
        poids: 0,
      });
    }
    if (n.statut !== 'normale' || n.valeur === null || n.valeur === undefined) continue;

    const m = parMatiere.get(n.matiere_id);
    const coef = Number(n.coefficient);
    m.somme += (Number(n.valeur) / Number(n.bareme)) * 20 * coef;
    m.poids += coef;
  }

  const matieres = [...parMatiere.values()].map((m) => ({
    matiere_id: m.matiere_id,
    libelle: m.libelle,
    coefficient: m.coefficient,
    moyenne: m.poids > 0 ? arrondir(m.somme / m.poids) : null,
  }));

  // Moyenne générale : moyennes de matières pondérées par le coefficient de la matière.
  let somme = 0;
  let poids = 0;
  for (const m of matieres) {
    if (m.moyenne === null) continue;
    somme += m.moyenne * m.coefficient;
    poids += m.coefficient;
  }

  return { matieres, generale: poids > 0 ? arrondir(somme / poids) : null };
}

module.exports = { calculerMoyennes };
