const { calculerMoyennes, moyenneAnnuelle } = require('../src/services/moyennes');

const note = (over) => ({
  matiere_id: 1,
  matiere_libelle: 'Mathématiques',
  matiere_coefficient: 4,
  valeur: 10,
  bareme: 20,
  coefficient: 1,
  statut: 'normale',
  ...over,
});

const trois = (e, d, c, over = {}) => [
  note({ type: 'evaluation', valeur: e, ...over }),
  note({ type: 'devoir', valeur: d, ...over }),
  note({ type: 'composition', valeur: c, ...over }),
];

test('moyenne de matière : ((évaluation + devoir) / 2 + composition x 2) / 3', () => {
  expect(calculerMoyennes(trois(12, 16, 11)).matieres[0].moyenne).toBe(12);
});

test('une note manquante compte 0', () => {
  const { matieres, generale } = calculerMoyennes(trois(12, 16, 11).slice(0, 2));
  expect(matieres[0].composition).toBe(0);
  expect(matieres[0].moyenne).toBe(4.67);
  expect(generale).toBe(4.67);
});

test('une matière sans note figure au bulletin avec 0 et compte dans la moyenne', () => {
  const toutes = [
    { matiere_id: 1, matiere_libelle: 'A', matiere_coefficient: 1 },
    { matiere_id: 99, matiere_libelle: 'Z', matiere_coefficient: 1 },
  ];
  const { matieres } = calculerMoyennes([], toutes);
  expect(matieres.map((m) => m.moyenne)).toEqual([0, 0]);
});

test('moyenne générale pondérée par le coefficient des matières', () => {
  const autres = trois(10, 10, 10, { matiere_id: 2, matiere_coefficient: 2 });
  expect(calculerMoyennes([...trois(16, 16, 16), ...autres]).generale).toBe(14);
});

test('matière entièrement dispensée : ignorée', () => {
  const dispense = note({ matiere_id: 2, statut: 'dispense', valeur: null });
  expect(calculerMoyennes([...trois(14, 14, 14), dispense]).generale).toBe(14);
});

test('moyenne annuelle : seulement avec les trois trimestres', () => {
  expect(moyenneAnnuelle([10, 12, 14])).toBe(12);
  expect(moyenneAnnuelle([10, 12, null])).toBeNull();
  expect(moyenneAnnuelle([10, 12])).toBeNull();
});
