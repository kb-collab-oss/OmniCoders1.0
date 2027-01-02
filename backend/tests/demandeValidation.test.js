const { validerDemande } = require('../src/utils/demandeValidation');

const AUJOURDHUI = new Date('2027-01-02T12:00:00Z');
const adulte = { date_naissance: '1980-05-01', telephone: '0550112233' };
const erreur = (d) => validerDemande(d, AUJOURDHUI).error;

describe('Règles des demandes de compte', () => {
  test('élève : téléphone facultatif, âge de 5 à 20 ans', () => {
    expect(erreur({ role_demande: 'eleve', date_naissance: '2016-05-01' })).toBeUndefined();
    expect(erreur({ role_demande: 'eleve', date_naissance: '2022-05-01' })).toMatch(/Âge invalide/);
    expect(erreur({ role_demande: 'eleve', date_naissance: '2005-05-01' })).toMatch(/Âge invalide/);
  });

  test.each(['parent', 'enseignant', 'administration'])('%s : majeur, date et téléphone obligatoires', (role) => {
    expect(erreur({ role_demande: role, ...adulte })).toBeUndefined();
    expect(erreur({ role_demande: role, ...adulte, date_naissance: '2009-05-01' })).toMatch(/au moins 18 ans/);
    expect(erreur({ role_demande: role, telephone: '0550112233' })).toMatch(/Date de naissance obligatoire/);
    expect(erreur({ role_demande: role, date_naissance: '1980-05-01' })).toMatch(/Téléphone obligatoire/);
  });

  test('âge maximum : 65 ans pour enseignant et administration, 100 pour parent', () => {
    const ne = { date_naissance: '1957-05-01', telephone: '0550112233' }; // 69 ans
    expect(erreur({ role_demande: 'enseignant', ...ne })).toMatch(/65 ans/);
    expect(erreur({ role_demande: 'administration', ...ne })).toMatch(/65 ans/);
    expect(erreur({ role_demande: 'parent', ...ne })).toBeUndefined();
  });

  test("les spécialités sont réservées à l'enseignant", () => {
    expect(erreur({ role_demande: 'parent', ...adulte, specialites: 'Maths' })).toMatch(/enseignants/);
    expect(erreur({ role_demande: 'enseignant', ...adulte, specialites: 'Maths' })).toBeUndefined();
  });
});