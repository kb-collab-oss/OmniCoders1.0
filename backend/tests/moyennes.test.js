const { calculerMoyennes } = require('../src/services/moyennes');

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

test('moyenne de matière pondérée par les coefficients des évaluations', () => {
  const { matieres } = calculerMoyennes([note({ valeur: 14, coefficient: 1 }), note({ valeur: 8, coefficient: 2 })]);
  // (14*1 + 8*2) / 3 = 10
  expect(matieres[0].moyenne).toBe(10);
});

test('une note est ramenée sur 20 selon son barème', () => {
  const { matieres } = calculerMoyennes([note({ valeur: 8, bareme: 10 })]);
  expect(matieres[0].moyenne).toBe(16);
});

test('les notes « absent » et « dispense » ne comptent pas', () => {
  const { matieres } = calculerMoyennes([
    note({ valeur: 12 }),
    note({ valeur: null, statut: 'absent' }),
    note({ valeur: null, statut: 'dispense' }),
  ]);
  expect(matieres[0].moyenne).toBe(12);
});

test('matière sans note comptabilisée : moyenne nulle, exclue de la générale', () => {
  const { matieres, generale } = calculerMoyennes([
    note({ matiere_id: 1, valeur: 14 }),
    note({ matiere_id: 2, matiere_libelle: 'Français', matiere_coefficient: 3, valeur: null, statut: 'absent' }),
  ]);
  expect(matieres.find((m) => m.matiere_id === 2).moyenne).toBeNull();
  expect(generale).toBe(14);
});

test('moyenne générale pondérée par le coefficient des matières', () => {
  const { generale } = calculerMoyennes([
    note({ matiere_id: 1, matiere_coefficient: 4, valeur: 16 }),
    note({ matiere_id: 2, matiere_libelle: 'Français', matiere_coefficient: 2, valeur: 10 }),
  ]);
  // (16*4 + 10*2) / 6 = 14
  expect(generale).toBe(14);
});

test('aucune note : pas de moyenne', () => {
  expect(calculerMoyennes([])).toEqual({ matieres: [], generale: null });
});

test('les valeurs numériques renvoyées sous forme de texte par PostgreSQL sont acceptées', () => {
  const { matieres } = calculerMoyennes([note({ valeur: '14.50', bareme: '20.00', coefficient: '1.00', matiere_coefficient: '4.00' })]);
  expect(matieres[0].moyenne).toBe(14.5);
});
