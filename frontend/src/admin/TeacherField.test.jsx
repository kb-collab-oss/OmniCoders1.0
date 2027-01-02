import { describe, expect, it } from 'vitest';
import { filtrerEnseignants } from './TeacherField';

const T = [
  { id: 1, nom: 'Meziane', prenom: 'Samira', specialites: 'Mathématiques' },
  { id: 2, nom: 'Benali', prenom: 'Amel', specialites: 'Français' },
  { id: 3, nom: 'Mansouri', prenom: 'Reda', specialites: null },
];

describe('filtrerEnseignants', () => {
  it('filtre par matière', () => expect(filtrerEnseignants(T, 'mathematiques').map((t) => t.id)).toEqual([1]));
  it('filtre par première lettre', () => expect(filtrerEnseignants(T, '', 'm').map((t) => t.id)).toEqual([1, 3]));
});
