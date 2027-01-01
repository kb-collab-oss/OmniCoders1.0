import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';

vi.mock('../services/authService', async (importOriginal) => {
  const actual = await importOriginal();
  return { ...actual, login: vi.fn(), register: vi.fn(), fetchMe: vi.fn() };
});
vi.mock('../services/adminService');

import * as authService from '../services/authService';
import * as admin from '../services/adminService';
import { AuthProvider } from '../auth/AuthContext';
import App from '../test/AdminTestApp';

const USERS = {
  items: [
    { id: 1, prenom: 'Amina', nom: 'Benali', email: 'amina@x.dz', role: 'parent', actif: true, derniereConnexion: '2026-11-26' },
    { id: 2, prenom: 'Lina', nom: 'Bouzid', email: 'lina@x.dz', role: 'eleve', actif: false, derniereConnexion: null },
  ],
  total: 2,
};

function renderAt(path, role) {
  if (role) {
    localStorage.setItem('token', 'jeton');
    authService.fetchMe.mockResolvedValue({ id: 9, email: `${role}@x.dz`, role });
  }
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AuthProvider>
        <App />
      </AuthProvider>
    </MemoryRouter>,
  );
}

describe('Administration — droits d’accès (matrice rôle × écran)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    admin.getStats.mockResolvedValue({
      eleves: 140, enseignants: 12, parents: 118, tauxActivationParents: 80, absencesSemaine: 17,
      invitationsEnAttente: 4, absenteisme: [{ classe: '6A', taux: 3.2 }], activite: [],
    });
    admin.listClasses.mockResolvedValue({ items: [] });
  });

  it.each(['eleve', 'parent', 'enseignant'])('refuse /admin au rôle %s', async (role) => {
    renderAt('/admin', role);
    expect(await screen.findByRole('heading', { name: /accès refusé/i })).toBeInTheDocument();
    expect(admin.getStats).not.toHaveBeenCalled();
  });

  it('renvoie un visiteur non connecté vers la connexion', async () => {
    renderAt('/admin');
    expect(await screen.findByRole('heading', { name: 'Connexion' })).toBeInTheDocument();
  });

  it.each(['administration', 'super_admin'])('n’affiche plus Paramètres ni Journal (%s)', async (role) => {
    renderAt('/admin', role);
    const nav = await screen.findByRole('navigation', { name: 'Administration' });
    expect(within(nav).queryByRole('link', { name: /Paramètres|Journal/ })).not.toBeInTheDocument();
  });

  it('redirige /espace vers l’administration pour un administrateur', async () => {
    renderAt('/espace', 'administration');
    expect(await screen.findByRole('heading', { name: 'Tableau de bord' })).toBeInTheDocument();
  });
});


