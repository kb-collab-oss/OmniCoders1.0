// Données fictives de l'administration (mode VITE_MOCK_API uniquement). Aucune donnée réelle.
import { handleSchool } from './schoolMock';
import { bearer } from './setupMock';

let nextId = 100;

const classes = [
  { id: 1, nom: '6A', niveau: '6e', effectif: 28, professeurPrincipal: 'Nadia Mansouri' },
  { id: 2, nom: '6B', niveau: '6e', effectif: 27, professeurPrincipal: 'Omar Cherif' },
  { id: 3, nom: '5A', niveau: '5e', effectif: 30, professeurPrincipal: 'Samira Khelifi' },
  { id: 4, nom: '4A', niveau: '4e', effectif: 26, professeurPrincipal: 'Nadia Mansouri' },
  { id: 5, nom: '3A', niveau: '3e', effectif: 29, professeurPrincipal: '' },
];

const audit = [
  ['2026-11-27T09:12:00', 'Rachid Meziane', 'administration', 'consultation', 'Notes de la classe 6A', '10.0.0.12'],
  ['2026-11-27T08:55:00', 'Rachid Meziane', 'administration', 'modification', 'Compte Lina Bouzid désactivé', '10.0.0.12'],
  ['2026-11-26T17:40:00', 'Nadia Mansouri', 'enseignant', 'modification', 'Note ajoutée (Maths, 6A)', '10.0.0.31'],
  ['2026-11-26T16:02:00', 'Super-administrateur', 'super_admin', 'droits', 'Rôle de Samira Khelifi : enseignant', '10.0.0.2'],
  ['2026-11-26T11:20:00', 'Inconnu', '', 'connexion', 'Échec de connexion (5 tentatives) : mourad.bouzid@exemple.dz', '41.100.22.8'],
  ['2026-11-25T14:30:00', 'Rachid Meziane', 'administration', 'export', 'Export CSV des absences de novembre', '10.0.0.12'],
  ['2026-11-25T09:05:00', 'Super-administrateur', 'super_admin', 'modification', 'Paramétrage : durée de session', '10.0.0.2'],
].map(([date, acteur, role, action, cible, ip], i) => ({ id: i + 1, date, acteur, role, action, cible, ip }));

function roleOf(config) {
  const [prefix, role] = bearer(config).split('.');
  return prefix === 'mock' ? role : undefined;
}

// Retourne {status, data} si la route est une route d'administration simulée, sinon null.
export function handleAdmin(route, body, config) {
  if (!route.includes(' /admin/')) return null;
  const role = roleOf(config);
  if (role !== 'administration' && role !== 'super_admin') return { status: 403, data: { message: 'Accès refusé.' } };
  if (route === 'GET /admin/stats') {
    return {
      status: 200,
      data: {
        eleves: 140,
        enseignants: 12,
        parents: 118,
        tauxActivationParents: 80,
        absencesSemaine: 17,
        absenteisme: [
          { classe: '6A', taux: 3.2 },
          { classe: '6B', taux: 5.1 },
          { classe: '5A', taux: 2.4 },
          { classe: '4A', taux: 6.8 },
          { classe: '3A', taux: 4.0 },
        ],
        activite: [],
      },
    };
  }

  if (route === 'GET /admin/classes') return { status: 200, data: { items: classes } };

  if (route === 'POST /admin/classes') {
    const nom = String(body.nom || '').trim();
    if (!nom || !body.niveau) return { status: 422, data: { message: 'Le nom et le niveau sont obligatoires.' } };
    if (classes.some((c) => c.nom.toLowerCase() === nom.toLowerCase()))
      return { status: 409, data: { message: 'Une classe porte déjà ce nom.' } };
    const created = { id: nextId++, nom, niveau: body.niveau, effectif: 0, professeurPrincipal: '', enseignant_principal_id: body.enseignant_principal_id ?? null };
    // Mêmes enseignants fictifs que schoolMock.js
    created.professeurPrincipal = { 1: 'Nadia Mansouri', 2: 'Omar Cherif', 3: 'Samira Khelifi' }[body.enseignant_principal_id] ?? '';
    classes.push(created);
    return { status: 201, data: created };
  }

  return handleSchool(route, body, config, { role, classes, audit }) ?? { status: 404, data: { message: 'Route simulée introuvable.' } };
}
