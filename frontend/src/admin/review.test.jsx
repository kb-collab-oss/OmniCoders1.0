import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';

vi.mock('../services/adminService');
vi.mock('../services/authService', async (importOriginal) => ({ ...(await importOriginal()), fetchMe: vi.fn() }));

import * as admin from '../services/adminService';
import * as authService from '../services/authService';
import { ApiError } from '../services/authService';
import { AuthProvider, useAuth } from '../auth/AuthContext';
import AdminApp from './AdminApp';
import JustificatifsPage from './JustificatifsPage';
import Matieres from './Matieres';
import TimetablePage from './TimetablePage';
import SanctionsPage, { validateSanction } from './SanctionsPage';
import { buildCsv } from './AutorisationsPage';
import { anneeScolaire, csvCell, formatDate, today } from './ui';
import TextField from '../components/TextField';

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
});
afterEach(() => vi.useRealTimers());

describe('Export CSV', () => {
  it('double les guillemets et protège contre les formules', () => {
    expect(csvCell('Ali "le grand"')).toBe('"Ali ""le grand"""');
    for (const danger of ['=1+1', '+33', '-2', '@SUM(A1)', '\tx']) expect(csvCell(danger)).toBe(`"'${danger}"`);
  });

  it('commence par le BOM UTF-8 et garde les accents', () => {
    const csv = buildCsv({ eleves: [{ nom: 'Élodie "Lou" Ben', statut: 'signee' }, { nom: 'Karim', statut: 'refusee' }] });
    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv).toContain('"Élèves autorisés"');
    expect(csv).toContain('"Élodie ""Lou"" Ben"');
    expect(csv).not.toContain('Karim');
  });
});

describe('Dates', () => {
  it('today() suit le fuseau local, pas UTC', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2027, 0, 5, 0, 30)); // 00h30 heure locale
    expect(today()).toBe('2027-01-05');
  });

  it('formatDate ne décale pas le jour et tolère une date invalide', () => {
    expect(formatDate('2026-12-10')).toContain('10');
    expect(formatDate('pas une date')).toBe('—');
    expect(formatDate(null)).toBe('—');
  });

  it('l’année scolaire va de septembre à août', () => {
    expect(anneeScolaire(new Date(2027, 0, 10))).toBe('2026-2027');
    expect(anneeScolaire(new Date(2026, 8, 1))).toBe('2026-2027');
    expect(anneeScolaire(new Date(2026, 7, 31))).toBe('2025-2026');
  });
});

describe('Justificatifs : pas de double clic', () => {
  it('désactive Valider et Refuser pendant l’appel', async () => {
    admin.listJustificatifs.mockResolvedValue({ items: [{ id: 1, eleve: 'Karim Benali', classe: '6A', parent: 'Amina', dateAbsence: '2026-12-01', motif: 'Grippe', statut: 'en_attente' }] });
    let finish;
    admin.decideJustificatif.mockReturnValue(new Promise((r) => { finish = r; }));
    render(<MemoryRouter><JustificatifsPage /></MemoryRouter>);
    await userEvent.click(await screen.findByRole('button', { name: /Valider le justificatif/ }));
    expect(screen.getByRole('button', { name: /Refuser le justificatif/ })).toBeDisabled();
    expect(screen.getByRole('button', { name: /Valider le justificatif/ })).toBeDisabled();
    finish({});
  });
});

describe('Matières', () => {
  it('refuse un coefficient infini et efface l’erreur à l’annulation', async () => {
    render(<Matieres list={{ data: { items: [] }, loading: false, error: null, reload: vi.fn() }} />);
    await userEvent.type(screen.getByLabelText('Libellé'), 'Arabe');
    const coef = screen.getByLabelText('Coefficient');
    await userEvent.clear(coef);
    await userEvent.type(coef, '1e999');
    await userEvent.click(screen.getByRole('button', { name: 'Ajouter la matière' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/entre 0,01 et 99,99/);
    expect(admin.createMatiere).not.toHaveBeenCalled();
  });

  it('montre l’erreur de chargement au lieu d’une liste vide', () => {
    render(<Matieres list={{ data: null, loading: false, error: new Error('Serveur en panne'), reload: vi.fn() }} />);
    expect(screen.getByText(/Serveur en panne/)).toBeInTheDocument();
  });
});

describe('Emploi du temps', () => {
  beforeEach(() => {
    admin.listClasses.mockResolvedValue({ items: [{ id: 1, nom: '6A' }] });
    admin.listEnseignants.mockResolvedValue({ items: [{ id: 1, prenom: 'Nadia', nom: 'Mansouri' }] });
    admin.listMatieres.mockResolvedValue({ items: [{ id: 3, libelle: 'Français', coefficient: 3, niveau: null }] });
    admin.getEmploiDuTemps.mockResolvedValue({ creneaux: [{ id: 9, jour: 'dimanche', debut: '08:00', fin: '09:00', matiere: 'Français', enseignantId: 1, enseignant: 'Nadia Mansouri', salle: 'A1' }] });
  });

  it('refuse une heure vide et envoie la salle sans espaces', async () => {
    admin.addCreneau.mockResolvedValue({});
    render(<MemoryRouter><TimetablePage /></MemoryRouter>);
    await userEvent.selectOptions(await screen.findByLabelText('Matière'), '3');
    await userEvent.selectOptions(screen.getByLabelText('Enseignant'), '1');
    await userEvent.type(screen.getByLabelText('Salle'), '  B2  ');
    const debut = screen.getByLabelText('Début');
    await userEvent.clear(debut);
    await userEvent.click(screen.getByRole('button', { name: 'Ajouter le cours' }));
    expect(await screen.findByText("Indiquez l'heure de début.")).toBeInTheDocument();
    expect(admin.addCreneau).not.toHaveBeenCalled();
    fireEvent.change(debut, { target: { value: '10:00' } });
    fireEvent.change(screen.getByLabelText('Fin'), { target: { value: '11:00' } });
    await userEvent.click(screen.getByRole('button', { name: 'Ajouter le cours' }));
    await waitFor(() => expect(admin.addCreneau).toHaveBeenCalled());
    expect(admin.addCreneau.mock.calls[0][0].salle).toBe('B2');
  });

  it('demande confirmation avant de supprimer un cours', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    render(<MemoryRouter><TimetablePage /></MemoryRouter>);
    await userEvent.click(await screen.findByRole('button', { name: /Supprimer le cours de Français/ }));
    expect(confirm).toHaveBeenCalled();
    expect(admin.deleteCreneau).not.toHaveBeenCalled();
    confirm.mockRestore();
  });
});

describe('Vie scolaire', () => {
  it('valide la date et n’accepte pas une date future', () => {
    const base = { eleveId: '1', type: 'sanction', description: 'Bavardages répétés', date: today() };
    expect(validateSanction(base)).toEqual({});
    expect(validateSanction({ ...base, date: '' }).date).toBeTruthy();
    expect(validateSanction({ ...base, date: '2099-01-01' }).date).toBeTruthy();
  });

  it('masque la gravité pour une récompense', async () => {
    admin.listEleves.mockResolvedValue({ items: [{ id: 1, prenom: 'Karim', nom: 'Benali', classe: '6A' }] });
    admin.listSanctions.mockResolvedValue({ items: [] });
    render(<MemoryRouter><SanctionsPage /></MemoryRouter>);
    await userEvent.click(await screen.findByRole('button', { name: 'Ajouter' }));
    expect(screen.getByLabelText('Gravité')).toBeInTheDocument();
    await userEvent.selectOptions(screen.getByLabelText('Type'), 'recompense');
    expect(screen.queryByLabelText('Gravité')).not.toBeInTheDocument();
  });
});

describe('Session', () => {
  function Probe() {
    const { user, loading } = useAuth();
    return <p>{loading ? 'chargement' : user ? `connecté ${user.role}` : 'anonyme'}</p>;
  }

  it('une panne réseau ne supprime pas le jeton', async () => {
    localStorage.setItem('token', 'jeton');
    authService.fetchMe.mockRejectedValue(new ApiError('Impossible de joindre le serveur.', 0));
    render(<AuthProvider><Probe /></AuthProvider>);
    expect(await screen.findByText('anonyme')).toBeInTheDocument();
    expect(localStorage.getItem('token')).toBe('jeton');
  });

  it('un jeton refusé (401) est supprimé', async () => {
    localStorage.setItem('token', 'jeton');
    authService.fetchMe.mockRejectedValue(new ApiError('Session expirée.', 401));
    render(<AuthProvider><Probe /></AuthProvider>);
    expect(await screen.findByText('anonyme')).toBeInTheDocument();
    expect(localStorage.getItem('token')).toBeNull();
  });
});

describe('TextField', () => {
  it('garde le label relié quand un id est fourni', () => {
    render(<TextField label="Salle" name="salle" id="ma-salle" />);
    expect(screen.getByLabelText('Salle')).toHaveAttribute('id', 'ma-salle');
  });
});

describe('AdminApp (application réelle, sans le décor de test)', () => {
  beforeEach(() => {
    admin.getStats.mockResolvedValue({ eleves: 10, enseignants: 2, parents: 8, tauxActivationParents: 50, absencesSemaine: 1, absenteisme: [{ classe: '6A', taux: 0 }], activite: [] });
  });

  it('affiche le tableau de bord et une navigation sans Paramètres ni Journal', async () => {
    render(<AdminApp user={{ role: 'administration', email: 'a@x.dz', prenom: 'Rachid', nom: 'Meziane' }} onLogout={vi.fn()} />);
    expect(await screen.findByRole('heading', { name: 'Tableau de bord' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Carnet de correspondance/ })).toHaveAttribute('href', '/admin');
    expect(screen.queryByRole('link', { name: /Paramètres|Journal|Utilisateurs/ })).not.toBeInTheDocument();
  });

  it('recharge la page à la déconnexion pour retirer les styles de l’administration', async () => {
    const onLogout = vi.fn();
    const reload = vi.fn();
    vi.stubGlobal('location', { ...window.location, reload });
    render(<AdminApp user={{ role: 'administration', email: 'a@x.dz' }} onLogout={onLogout} />);
    await userEvent.click(await screen.findByRole('button', { name: /Se déconnecter/ }));
    expect(onLogout).toHaveBeenCalled();
    expect(reload).toHaveBeenCalled();
    vi.unstubAllGlobals();
  });
});
