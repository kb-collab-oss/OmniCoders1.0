import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';

vi.mock('../services/authService', async (importOriginal) => {
  const actual = await importOriginal();
  return { ...actual, login: vi.fn(), register: vi.fn(), fetchMe: vi.fn() };
});
vi.mock('../services/adminService');

import * as authService from '../services/authService';
import * as admin from '../services/adminService';
import { ApiError } from '../services/authService';
import { AuthProvider } from '../auth/AuthContext';
import App from '../test/AdminTestApp';

const CLASSES = { items: [{ id: 1, nom: '6A', niveau: '6e', effectif: 28, professeurPrincipal: '' }, { id: 2, nom: '6B', niveau: '6e', effectif: 27, professeurPrincipal: '' }] };
const STUDENTS = {
  items: [
    { id: 1, prenom: 'Karim', nom: 'Benali', classeId: 1, classe: '6A', parents: [{ id: 1, nom: 'Amina Benali' }] },
    { id: 2, prenom: 'Lina', nom: 'Bouzid', classeId: 2, classe: '6B', parents: [] },
  ],
};
const PARENTS = {
  items: [
    { id: 1, prenom: 'Amina', nom: 'Benali', email: 'a@x.dz', enfants: [{ id: 1, nom: 'Karim Benali' }] },
    { id: 4, prenom: 'Mourad', nom: 'Bouzid', email: 'm@x.dz', enfants: [] },
  ],
};
const TEACHERS = { items: [{ id: 1, prenom: 'Nadia', nom: 'Mansouri' }] };

function renderAt(path, role = 'administration') {
  localStorage.setItem('token', 'jeton');
  authService.fetchMe.mockResolvedValue({ id: 9, email: `${role}@x.dz`, role });
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AuthProvider>
        <App />
      </AuthProvider>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(window, 'confirm').mockReturnValue(true);
  localStorage.clear();
  admin.listClasses.mockResolvedValue(CLASSES);
  admin.listEleves.mockResolvedValue(STUDENTS);
  admin.listParents.mockResolvedValue(PARENTS);
  admin.listEnseignants.mockResolvedValue(TEACHERS);
  admin.listMatieres.mockResolvedValue({ items: [{ id: 3, libelle: 'Français', coefficient: 3, niveau: null }, { id: 2, libelle: 'Physique', coefficient: 2, niveau: null }] });
  admin.listAffectations.mockResolvedValue({ items: [{ id: 5, enseignantId: 1, enseignant: 'Nadia Mansouri', classeId: 1, classe: '6A', matiere: 'Physique' }] });
});

describe('Droits : les nouveaux écrans sont réservés à l’administration', () => {
  it.each(['eleves', 'classes', 'emploi-du-temps', 'justificatifs', 'circulaires', 'autorisations', 'sanctions'])(
    'refuse /admin/%s à un enseignant et à un parent',
    async (page) => {
      const { unmount } = renderAt(`/admin/${page}`, 'enseignant');
      expect(await screen.findByRole('heading', { name: /accès refusé/i })).toBeInTheDocument();
      unmount();
      localStorage.clear();
      renderAt(`/admin/${page}`, 'parent');
      expect(await screen.findByRole('heading', { name: /accès refusé/i })).toBeInTheDocument();
      expect(admin.listSanctions).not.toHaveBeenCalled();
      expect(admin.listJustificatifs).not.toHaveBeenCalled();
    },
  );
});

describe('Élèves, parents, classes et affectations', () => {
  it('liste les élèves avec leurs parents', async () => {
    renderAt('/admin/eleves');
    expect(await screen.findByText('Karim Benali')).toBeInTheDocument();
    expect(screen.getAllByText('Amina Benali').length).toBeGreaterThan(0);
  });

  it('affecte un élève à une autre classe', async () => {
    admin.affectEleve.mockResolvedValue({});
    renderAt('/admin/eleves');
    await userEvent.selectOptions(await screen.findByLabelText('Classe de Karim Benali'), '2');
    expect(admin.affectEleve).toHaveBeenCalledWith(1, 2);
  });

  it('lie un parent à un élève', async () => {
    admin.linkParent.mockResolvedValue({});
    renderAt('/admin/eleves');
    await userEvent.selectOptions(await screen.findByLabelText('Parent à lier à Lina Bouzid'), '4');
    await userEvent.selectOptions(screen.getByLabelText('Lien de parenté pour Lina Bouzid'), 'père');
    await userEvent.click(screen.getByLabelText('Signature'));
    await userEvent.click(screen.getByRole('button', { name: 'Lier le parent choisi à Lina Bouzid' }));
    expect(admin.linkParent).toHaveBeenCalledWith(2, { parentId: 4, lien_parente: 'père', droit_acces: true, droit_justification: true, droit_signature: false, droit_messages: true });
  });

  it('exige prénom, nom et classe pour créer un élève', async () => {
    renderAt('/admin/eleves');
    await userEvent.click(await screen.findByRole('button', { name: 'Nouvel élève' }));
    await userEvent.click(screen.getByRole('button', { name: 'Créer l’élève' }));
    expect(await screen.findByText('Le prénom est obligatoire.')).toBeInTheDocument();
    expect(screen.getByText('Choisissez une classe.')).toBeInTheDocument();
    expect(admin.createEleve).not.toHaveBeenCalled();
  });

  it('crée une affectation enseignant / classe / matière', async () => {
    admin.createAffectation.mockResolvedValue({});
    renderAt('/admin/classes');
    await userEvent.selectOptions(await screen.findByLabelText('Enseignant'), '1');
    await userEvent.selectOptions(screen.getByLabelText('Classe', { selector: '#aff-classe' }), '2');
    await userEvent.selectOptions(screen.getByLabelText('Matière'), '3');
    await userEvent.click(screen.getByRole('button', { name: 'Affecter' }));
    expect(admin.createAffectation).toHaveBeenCalledWith({ enseignantId: 1, classeId: 2, matiereId: 3, annee_scolaire: '2026-2027' });
  });

  it('refuse une affectation incomplète et permet de retirer une affectation', async () => {
    admin.deleteAffectation.mockResolvedValue(null);
    renderAt('/admin/classes');
    await userEvent.click(await screen.findByRole('button', { name: 'Affecter' }));
    expect(await screen.findByText('Choisissez un enseignant.')).toBeInTheDocument();
    expect(admin.createAffectation).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: /Retirer Nadia Mansouri de 6A/ }));
    expect(admin.deleteAffectation).toHaveBeenCalledWith(5);
  });
});

describe('Nouvelle classe', () => {
  it('envoie l’identifiant du professeur principal choisi', async () => {
    admin.createClass.mockResolvedValue({});
    renderAt('/admin/classes');
    await userEvent.click(await screen.findByRole('button', { name: /classe/i }));
    await userEvent.type(screen.getByLabelText('Nom de la classe'), '6C');
    const select = screen.getByLabelText('Professeur principal (facultatif)');
    await waitFor(() => expect(select.options.length).toBeGreaterThan(1));
    await userEvent.selectOptions(select, select.options[1].value);
    await userEvent.click(select.closest('form').querySelector('[type=submit]'));
    expect(admin.createClass).toHaveBeenCalledWith(expect.objectContaining({ nom: '6C', enseignant_principal_id: Number(select.options[1].value) }));
  });
});

describe('Emploi du temps', () => {
  const EDT = (over = {}) => ({
    publie: false, publieLe: null,
    creneaux: [{ id: 1, jour: 'dimanche', debut: '08:00', fin: '09:00', matiere: 'Physique', enseignantId: 1, enseignant: 'Nadia Mansouri', salle: 'S12' }],
    ...over,
  });



  it('affiche le conflit signalé par le serveur', async () => {
    admin.getEmploiDuTemps.mockResolvedValue(EDT());
    admin.addCreneau.mockRejectedValue(new ApiError('Conflit : Nadia Mansouri enseigne déjà à cette heure (classe 6B).', 409));
    renderAt('/admin/emploi-du-temps');
    await screen.findByText('Physique', { selector: 'strong' });
    await userEvent.selectOptions(screen.getByLabelText('Matière'), '2');
    await userEvent.selectOptions(screen.getByLabelText('Enseignant'), '1');
    await userEvent.type(screen.getByLabelText('Salle'), 'S12');
    await userEvent.click(screen.getByRole('button', { name: 'Ajouter le cours' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Conflit');
  });

  it('refuse un cours dont la fin précède le début sans appeler le serveur', async () => {
    admin.getEmploiDuTemps.mockResolvedValue(EDT());
    renderAt('/admin/emploi-du-temps');
    await screen.findByText('Physique', { selector: 'strong' });
    const fin = screen.getByLabelText('Fin');
    await userEvent.clear(fin);
    await userEvent.type(fin, '07:00');
    await userEvent.selectOptions(screen.getByLabelText('Matière'), '2');
    await userEvent.selectOptions(screen.getByLabelText('Enseignant'), '1');
    await userEvent.type(screen.getByLabelText('Salle'), 'S1');
    await userEvent.click(screen.getByRole('button', { name: 'Ajouter le cours' }));
    expect(await screen.findByText(/après le début/)).toBeInTheDocument();
    expect(admin.addCreneau).not.toHaveBeenCalled();
  });
});

describe('Justificatifs d’absence', () => {
  const J = { items: [{ id: 7, eleve: 'Karim Benali', classe: '6A', parent: 'Amina Benali', dateAbsence: '2026-11-24', motif: 'Rendez-vous médical.', statut: 'en_attente', motifRefus: '' }] };

  it('valide un justificatif', async () => {
    admin.listJustificatifs.mockResolvedValue(J);
    admin.decideJustificatif.mockResolvedValue({});
    renderAt('/admin/justificatifs');
    await userEvent.click(await screen.findByRole('button', { name: 'Valider le justificatif de Karim Benali' }));
    expect(admin.decideJustificatif).toHaveBeenCalledWith(7, { statut_justification: 'justifiee' });
  });

  it('refuse un justificatif', async () => {
    admin.listJustificatifs.mockResolvedValue(J);
    admin.decideJustificatif.mockResolvedValue({});
    renderAt('/admin/justificatifs');
    await userEvent.click(await screen.findByRole('button', { name: 'Refuser le justificatif de Karim Benali' }));
    expect(admin.decideJustificatif).toHaveBeenCalledWith(7, { statut_justification: 'refusee' });
  });

  it('charge par défaut les justificatifs en attente', async () => {
    admin.listJustificatifs.mockResolvedValue({ items: [] });
    renderAt('/admin/justificatifs');
    expect(await screen.findByText('Aucun justificatif dans cette liste.')).toBeInTheDocument();
    expect(admin.listJustificatifs).toHaveBeenCalledWith({ statut: 'en_attente' });
  });
});

describe('Circulaires', () => {
  const LIST = { items: [{ id: 3, titre: 'Réunion parents', date: '2026-11-22', cible: 'Tout l’établissement', destinataires: 3, lus: 1 }] };

  it('diffuse une circulaire à une classe', async () => {
    admin.listCirculaires.mockResolvedValue(LIST);
    admin.createCirculaire.mockResolvedValue({});
    renderAt('/admin/circulaires');
    await userEvent.click(await screen.findByRole('button', { name: 'Nouvelle circulaire' }));
    await userEvent.type(screen.getByLabelText('Titre'), 'Sortie');
    await userEvent.type(screen.getByLabelText('Message'), 'Bonjour');
    await userEvent.selectOptions(screen.getByLabelText('Destinataires'), 'classe');
    await userEvent.selectOptions(screen.getByLabelText('Classe'), '1');
    await userEvent.click(screen.getByRole('button', { name: 'Diffuser la circulaire' }));
    expect(admin.createCirculaire).toHaveBeenCalledWith({ titre: 'Sortie', message: 'Bonjour', cible: { type: 'classe', classeId: 1 } });
  });

  it('refuse une circulaire sans titre ni message', async () => {
    admin.listCirculaires.mockResolvedValue(LIST);
    renderAt('/admin/circulaires');
    await userEvent.click(await screen.findByRole('button', { name: 'Nouvelle circulaire' }));
    await userEvent.click(screen.getByRole('button', { name: 'Diffuser la circulaire' }));
    expect(await screen.findByText('Le titre est obligatoire.')).toBeInTheDocument();
    expect(admin.createCirculaire).not.toHaveBeenCalled();
  });

  it('suit les accusés de lecture et relance les non-lecteurs', async () => {
    admin.listCirculaires.mockResolvedValue(LIST);
    admin.getCirculaire.mockResolvedValue({
      id: 3, titre: 'Réunion parents', lecteurs: [
        { id: 'p1', nom: 'Amina Benali', role: 'parent', lu: true, luLe: '2026-11-22' },
        { id: 'p2', nom: 'Yacine Haddad', role: 'parent', lu: false, luLe: null },
        { id: 'p3', nom: 'Hanane Ouali', role: 'parent', lu: false, luLe: null },
      ],
    });
    admin.remindCirculaire.mockResolvedValue({ relances: 2 });
    renderAt('/admin/circulaires');
    await userEvent.click(await screen.findByRole('button', { name: 'Suivre les lectures de Réunion parents' }));
    expect(await screen.findByText('1 lu sur 3')).toBeInTheDocument();
    expect(screen.getAllByText('Pas encore lu')).toHaveLength(2);
    await userEvent.click(screen.getByRole('button', { name: /Relancer/ }));
    expect(await screen.findByText('2 relances envoyées.')).toBeInTheDocument();
  });
});

describe('Autorisations de sortie', () => {
  beforeEach(() => admin.listAutorisations.mockResolvedValue({ items: [] }));

  it('crée une autorisation pour une classe', async () => {
    admin.createAutorisation.mockResolvedValue({});
    renderAt('/admin/autorisations');
    await userEvent.click(await screen.findByRole('button', { name: 'Nouvelle autorisation' }));
    await userEvent.type(screen.getByLabelText('Titre'), 'Musée');
    await userEvent.type(screen.getByLabelText('Date limite de réponse'), '2099-12-01');
    await screen.findByRole('option', { name: /6A/ });
    await userEvent.selectOptions(screen.getByLabelText('Classe concernée'), '1');
    await userEvent.click(screen.getByRole('button', { name: 'Envoyer aux parents' }));
    expect(admin.createAutorisation).toHaveBeenCalledWith({ titre: 'Musée', description: '', date_limite: '2099-12-01', classeId: 1 });
  });

  it('refuse une date limite passée sans appeler le serveur', async () => {
    renderAt('/admin/autorisations');
    await userEvent.click(await screen.findByRole('button', { name: 'Nouvelle autorisation' }));
    await userEvent.type(screen.getByLabelText('Date limite de réponse'), '2000-01-01');
    await userEvent.click(screen.getByRole('button', { name: 'Envoyer aux parents' }));
    expect(await screen.findByText('La date limite ne peut pas être passée.')).toBeInTheDocument();
    expect(admin.createAutorisation).not.toHaveBeenCalled();
  });
});

describe('Sanctions et récompenses', () => {
  it('enregistre une récompense avec les champs de la table incident', async () => {
    admin.listSanctions.mockResolvedValue({ items: [] });
    admin.createSanction.mockResolvedValue({});
    renderAt('/admin/sanctions');
    await userEvent.click(await screen.findByRole('button', { name: 'Ajouter' }));
    await screen.findByRole('option', { name: /Karim/ });
    await userEvent.selectOptions(screen.getByLabelText('Élève'), '1');
    await userEvent.selectOptions(screen.getByLabelText('Type'), 'recompense');
    await userEvent.type(screen.getByLabelText('Description'), 'Excellent travail');
    await userEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
    expect(admin.createSanction).toHaveBeenCalledWith(expect.objectContaining({ eleveIds: [1], type: 'recompense', visible_familles: false }));
  });
});
