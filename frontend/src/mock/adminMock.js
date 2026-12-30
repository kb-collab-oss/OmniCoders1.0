// Données fictives de l'administration (mode VITE_MOCK_API uniquement). Aucune donnée réelle.
import { handleSchool } from './schoolMock';

let nextId = 100;
const users = [
  ['Amina', 'Benali', 'parent', true, '2026-11-26'],
  ['Karim', 'Benali', 'eleve', true, '2026-11-26'],
  ['Sofia', 'Haddad', 'eleve', true, '2026-11-25'],
  ['Yacine', 'Haddad', 'parent', true, '2026-11-20'],
  ['Nadia', 'Mansouri', 'enseignant', true, '2026-11-27'],
  ['Omar', 'Cherif', 'enseignant', true, '2026-11-27'],
  ['Lina', 'Bouzid', 'eleve', false, '2026-09-14'],
  ['Mourad', 'Bouzid', 'parent', false, null],
  ['Samira', 'Khelifi', 'enseignant', true, '2026-11-24'],
  ['Rachid', 'Meziane', 'administration', true, '2026-11-27'],
  ['Hanane', 'Ouali', 'parent', true, '2026-11-23'],
  ['Idir', 'Ouali', 'eleve', true, '2026-11-23'],
].map(([prenom, nom, role, actif, derniereConnexion], i) => ({
  id: i + 1,
  prenom,
  nom,
  email: `${prenom}.${nom}@exemple.dz`.toLowerCase(),
  role,
  actif,
  derniereConnexion,
}));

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

let etablissement = {
  nom: 'Collège Les Lilas (démo)',
  adresse: '12 rue des Écoles, Alger',
  telephone: '021 00 00 00',
  email: 'contact@exemple.dz',
  anneeDebut: '2026-09-06',
  anneeFin: '2027-06-30',
  dureeSession: 60,
  doubleAuthObligatoire: false,
};

const invitations = [];

function roleOf(config) {
  return String(config.headers?.Authorization || '').replace('Bearer ', '').split('.')[1];
}

// Retourne {status, data} si la route est une route d'administration simulée, sinon null.
export function handleAdmin(route, body, config) {
  if (!route.includes(' /admin/')) return null;
  const role = roleOf(config);
  if (role !== 'administration' && role !== 'super_admin') return { status: 403, data: { message: 'Accès refusé.' } };
  const params = config.params || {};

  if (route === 'GET /admin/stats') {
    const parents = users.filter((u) => u.role === 'parent');
    return {
      status: 200,
      data: {
        eleves: 140,
        enseignants: 12,
        parents: 118,
        tauxActivationParents: Math.round((parents.filter((p) => p.actif).length / parents.length) * 100),
        absencesSemaine: 17,
        invitationsEnAttente: 4 + invitations.length,
        absenteisme: [
          { classe: '6A', taux: 3.2 },
          { classe: '6B', taux: 5.1 },
          { classe: '5A', taux: 2.4 },
          { classe: '4A', taux: 6.8 },
          { classe: '3A', taux: 4.0 },
        ],
        activite: audit.slice(0, 4),
      },
    };
  }

  if (route === 'GET /admin/utilisateurs') {
    const q = String(params.q || '').trim().toLowerCase();
    const items = users.filter(
      (u) =>
        (!q || `${u.prenom} ${u.nom} ${u.email}`.toLowerCase().includes(q)) &&
        (!params.role || u.role === params.role) &&
        (params.actif === undefined || params.actif === '' || String(u.actif) === String(params.actif)),
    );
    return { status: 200, data: { items, total: items.length } };
  }

  const patch = route.match(/^PATCH \/admin\/utilisateurs\/(\d+)$/);
  if (patch) {
    const user = users.find((u) => u.id === Number(patch[1]));
    if (!user) return { status: 404, data: { message: 'Utilisateur introuvable.' } };
    user.actif = Boolean(body.actif);
    return { status: 200, data: user };
  }

  if (route === 'POST /admin/invitations') {
    if (!/^\S+@\S+\.\S+$/.test(body.email || '')) return { status: 422, data: { message: 'Adresse e-mail invalide.' } };
    if (body.role === 'administration' && role !== 'super_admin')
      return { status: 403, data: { message: 'Seul le super-administrateur peut inviter un administrateur.' } };
    if (users.some((u) => u.email === body.email.toLowerCase()))
      return { status: 409, data: { message: 'Un compte existe déjà avec cette adresse e-mail.' } };
    const code = `INV-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
    const invitation = { code, email: body.email, role: body.role, expireLe: '2026-12-04' };
    invitations.push(invitation);
    return { status: 201, data: invitation };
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

  if (route === 'GET /admin/audit') {
    const q = String(params.q || '').trim().toLowerCase();
    // La direction (« administration ») n'a qu'une vue limitée : ni droits, ni échecs de connexion.
    const items = audit.filter(
      (e) =>
        (role === 'super_admin' || (e.action !== 'droits' && e.action !== 'connexion')) &&
        (!params.action || e.action === params.action) &&
        (!q || `${e.acteur} ${e.cible}`.toLowerCase().includes(q)),
    );
    return { status: 200, data: { items } };
  }

  if (route === 'GET /admin/etablissement') {
    if (role !== 'super_admin') return { status: 403, data: { message: 'Réservé au super-administrateur.' } };
    return { status: 200, data: etablissement };
  }
  if (route === 'PUT /admin/etablissement') {
    if (role !== 'super_admin') return { status: 403, data: { message: 'Réservé au super-administrateur.' } };
    etablissement = { ...etablissement, ...body };
    return { status: 200, data: etablissement };
  }

  return handleSchool(route, body, config, { role, classes, audit }) ?? { status: 404, data: { message: 'Route simulée introuvable.' } };
}
