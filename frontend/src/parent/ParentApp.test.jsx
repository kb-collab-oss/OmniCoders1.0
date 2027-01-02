import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor, fireEvent, cleanup } from '@testing-library/react';
import toast from 'react-hot-toast';
import api from '../api';
import ParentApp, { formatScore } from './ParentApp';

vi.mock('../api', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
  },
}));

vi.mock('react-hot-toast', () => ({
  default: {
    success: vi.fn(),
    error: vi.fn(),
  },
}));

const CHILD_1 = {
  id: 1,
  prenom: 'Yasmine',
  nom: 'Benali',
  classe: '3e A',
  matricule: 'ELV-001',
  droit_justification: true,
  droit_signature: true,
  droit_messages: true,
};

function mockParentApi(overrides = {}) {
  api.get.mockImplementation((url) => {
    if (overrides[url]) return overrides[url]();
    if (url === '/parent/eleves') return Promise.resolve({ data: [CHILD_1] });
    if (url === '/parent/destinataires') return Promise.resolve({ data: [] });
    if (url === '/parent/messages/recus') return Promise.resolve({ data: [] });
    if (url === '/parent/messages/envoyes') return Promise.resolve({ data: [] });
    if (url === '/parent/circulaires') return Promise.resolve({ data: [] });
    if (url === '/parent/eleves/1/notes') return Promise.resolve({ data: [] });
    if (url === '/parent/eleves/1/absences') return Promise.resolve({ data: [] });
    if (url === '/parent/eleves/1/devoirs') return Promise.resolve({ data: [] });
    if (url === '/parent/eleves/1/emploi-du-temps') return Promise.resolve({ data: [] });
    if (url === '/parent/eleves/1/autorisations') return Promise.resolve({ data: [] });
    if (url === '/parent/eleves/1/incidents') return Promise.resolve({ data: [] });
    return Promise.resolve({ data: [] });
  });
}

describe('formatScore', () => {
  it('formate les notes numériques et conserve un vrai zéro', () => {
    expect(formatScore(15, 20, 'normale')).toBe('15 / 20');
    expect(formatScore(14.5, 20, 'normale')).toBe('14,5 / 20');
    expect(formatScore(0, 20, 'normale')).toBe('0 / 20');
  });

  it('affiche Absent et Dispensé au lieu de 0 / 20', () => {
    expect(formatScore(null, 20, 'absent')).toBe('Absent');
    expect(formatScore(null, 20, 'dispense')).toBe('Dispensé');
  });

  it('retourne un tiret pour les valeurs nulles ou barèmes invalides', () => {
    expect(formatScore(null, 20, 'normale')).toBe('—');
    expect(formatScore(undefined, 20)).toBe('—');
    expect(formatScore('', 20)).toBe('—');
    expect(formatScore(12, 0)).toBe('—');
  });
});

describe('ParentApp', () => {
  beforeEach(() => {
    localStorage.setItem('nom', 'Benali');
    localStorage.setItem('prenom', 'Karim');
    vi.clearAllMocks();
  });

  afterEach(() => {
    cleanup();
    localStorage.clear();
  });

  it('affiche les statuts de notes sans moyenne calculée côté client ni bulletin provisoire', async () => {
    mockParentApi({
      '/parent/eleves/1/notes': () =>
        Promise.resolve({
          data: [
            {
              id: 1,
              matiere: 'Mathématiques',
              valeur: 16,
              bareme: 20,
              statut: 'normale',
              date_evaluation: '2026-10-10',
              appreciation: 'Très bien',
            },
            {
              id: 2,
              matiere: 'Physique',
              valeur: null,
              bareme: 20,
              statut: 'absent',
              date_evaluation: '2026-10-11',
              appreciation: '',
            },
            {
              id: 3,
              matiere: 'EPS',
              valeur: null,
              bareme: 20,
              statut: 'dispense',
              date_evaluation: '2026-10-12',
              appreciation: '',
            },
            {
              id: 4,
              matiere: 'Histoire',
              valeur: null,
              bareme: 20,
              statut: 'normale',
              date_evaluation: '2026-10-13',
              appreciation: '',
            },
          ],
        }),
    });

    render(<ParentApp onLogout={vi.fn()} />);

    const kpiNotes = await screen.findByRole('button', { name: /Notes publiées/i });
    expect(kpiNotes).toBeTruthy();
    expect(screen.queryByText(/Moyenne générale/i)).toBeNull();

    await waitFor(() => {
      expect(screen.getByText('16 / 20')).toBeTruthy();
      expect(screen.getByText('Absent')).toBeTruthy();
      expect(screen.getByText('Dispensé')).toBeTruthy();
    });

    const notesNavButtons = screen.getAllByRole('button', { name: /Notes & Bulletins/i });
    fireEvent.click(notesNavButtons[0]);

    await waitFor(() => {
      expect(document.getElementById('bulletins-title')?.textContent).toMatch(/Bulletins scolaires/i);
    });

    expect(screen.queryByText('0 / 20')).toBeNull();
    expect(screen.queryByText(/Relevé provisoire/i)).toBeNull();
    expect(screen.queryByText('2026-2027')).toBeNull();
  });

  it('tolère une erreur partielle sur les données enfant grâce à Promise.allSettled', async () => {
    mockParentApi({
      '/parent/eleves/1/notes': () =>
        Promise.resolve({
          data: [
            {
              id: 10,
              matiere: 'Français',
              valeur: 14,
              bareme: 20,
              statut: 'normale',
              date_evaluation: '2026-10-15',
              appreciation: 'Bon devoir',
            },
          ],
        }),
      '/parent/eleves/1/devoirs': () =>
        Promise.reject({ response: { status: 500, data: { error: 'Erreur devoirs' } } }),
    });

    render(<ParentApp onLogout={vi.fn()} />);

    await waitFor(() => {
      expect(screen.getByText('14 / 20')).toBeTruthy();
      expect(toast.error).toHaveBeenCalledWith(
        expect.stringContaining('devoirs')
      );
    });
  });

  it('tolère une erreur partielle sur la messagerie sans bloquer les autres flux', async () => {
    mockParentApi({
      '/parent/circulaires': () =>
        Promise.reject({ response: { status: 500, data: { error: 'Erreur circulaires' } } }),
    });

    render(<ParentApp onLogout={vi.fn()} />);

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Notes publiées/i })).toBeTruthy();
      expect(toast.error).toHaveBeenCalledWith(
        expect.stringContaining('circulaires')
      );
    });
  });
});