// Données fictives de la vie de l'établissement (mode VITE_MOCK_API uniquement). Aucune donnée réelle.
let nextId = 1000;
// Semaine scolaire algérienne, dans l'ordre chronologique.
const JOURS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];

const parents = [
  [1, 'Amina', 'Benali'],
  [2, 'Yacine', 'Haddad'],
  [3, 'Hanane', 'Ouali'],
  [4, 'Mourad', 'Bouzid'],
  [5, 'Leila', 'Rahmani'],
  [6, 'Farid', 'Slimani'],
].map(([id, prenom, nom]) => ({ id, prenom, nom, email: `${prenom}.${nom}@exemple.dz`.toLowerCase() }));

const enseignants = [
  { id: 1, prenom: 'Nadia', nom: 'Mansouri' },
  { id: 2, prenom: 'Omar', nom: 'Cherif' },
  { id: 3, prenom: 'Samira', nom: 'Khelifi' },
];

const eleves = [
  [1, 'Karim', 'Benali', 1, [1]],
  [2, 'Sofia', 'Haddad', 1, [2]],
  [3, 'Idir', 'Ouali', 1, [3]],
  [4, 'Lina', 'Bouzid', 2, [4]],
  [5, 'Meriem', 'Rahmani', 2, [5]],
  [6, 'Anis', 'Slimani', 3, [6]],
  [7, 'Rayan', 'Benali', 3, [1]],
  [8, 'Nour', 'Haddad', 4, [2]],
].map(([id, prenom, nom, classeId, parentIds]) => ({ id, prenom, nom, classeId, parentIds }));

const matieres = [
  { id: 1, libelle: 'Mathématiques', coefficient: 3, niveau: null },
  { id: 2, libelle: 'Physique', coefficient: 2, niveau: null },
  { id: 3, libelle: 'Français', coefficient: 3, niveau: null },
];
const liens = {};
const lien = (e, p) => liens[`${e}-${p}`] ?? { lien_parente: 'tuteur', droit_acces: true, droit_justification: true, droit_signature: true, droit_messages: true };
const libelle = (id) => matieres.find((m) => m.id === Number(id))?.libelle;

const affectations = [
  { id: 1, enseignantId: 1, classeId: 1, matiere: 'Mathématiques' },
  { id: 2, enseignantId: 2, classeId: 1, matiere: 'Physique' },
  { id: 3, enseignantId: 3, classeId: 3, matiere: 'Français' },
];

const creneaux = [
  { id: 1, classeId: 1, jour: 'dimanche', debut: '08:00', fin: '09:00', matiere: 'Mathématiques', enseignantId: 1, salle: 'S12' },
  { id: 2, classeId: 1, jour: 'dimanche', debut: '09:00', fin: '10:00', matiere: 'Physique', enseignantId: 2, salle: 'Labo 1' },
  { id: 3, classeId: 1, jour: 'mardi', debut: '10:00', fin: '11:00', matiere: 'Mathématiques', enseignantId: 1, salle: 'S12' },
];
const edtPublie = { 1: '2026-11-20T10:00:00' };

const justificatifs = [
  { id: 1, eleve: 'Karim Benali', classe: '6A', parent: 'Amina Benali', dateAbsence: '2026-11-24', motif: 'Rendez-vous médical (certificat joint).', statut: 'en_attente' },
  { id: 2, eleve: 'Lina Bouzid', classe: '6B', parent: 'Mourad Bouzid', dateAbsence: '2026-11-25', motif: 'Grippe.', statut: 'en_attente' },
  { id: 3, eleve: 'Anis Slimani', classe: '5A', parent: 'Farid Slimani', dateAbsence: '2026-11-20', motif: 'Convenance personnelle.', statut: 'en_attente' },
  { id: 4, eleve: 'Sofia Haddad', classe: '6A', parent: 'Yacine Haddad', dateAbsence: '2026-11-18', motif: 'Décès dans la famille.', statut: 'justifiee' },
];

const circulaires = [];
function lecteursFor(cible, classes) {
  const people = [];
  if (cible.type === 'classe') {
    const ids = new Set(eleves.filter((e) => e.classeId === Number(cible.classeId)).flatMap((e) => e.parentIds));
    parents.filter((p) => ids.has(p.id)).forEach((p) => people.push({ id: `p${p.id}`, nom: `${p.prenom} ${p.nom}`, role: 'parent' }));
  } else {
    parents.forEach((p) => people.push({ id: `p${p.id}`, nom: `${p.prenom} ${p.nom}`, role: 'parent' }));
    enseignants.forEach((e) => people.push({ id: `e${e.id}`, nom: `${e.prenom} ${e.nom}`, role: 'enseignant' }));
  }
  return people;
}
function cibleLabel(cible, classes) {
  return cible.type === 'classe' ? `Classe ${classes.find((c) => c.id === Number(cible.classeId))?.nom ?? ''}` : 'Tout l’établissement';
}
function seedCirculaire(titre, message, cible, date, luCount, classes) {
  const lecteurs = lecteursFor(cible, classes).map((l, i) => ({ ...l, lu: i < luCount, luLe: i < luCount ? date : null }));
  circulaires.push({ id: nextId++, titre, message, date, cible: cibleLabel(cible, classes), lecteurs });
}

const autorisations = [];
let seeded = false;

const sanctions = [
  { id: 1, eleve: 'Karim Benali', classe: '6A', type: 'sanction', gravite: 'faible', description: 'Bavardages répétés.', date: '2026-11-19', par: 'Administration' },
];

const toMin = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
const fullName = (p) => `${p.prenom} ${p.nom}`;
const className = (classes, id) => classes.find((c) => c.id === Number(id))?.nom ?? '';
const eleveView = (e, classes) => ({
  id: e.id,
  prenom: e.prenom,
  nom: e.nom,
  classeId: e.classeId,
  classe: className(classes, e.classeId),
  parents: e.parentIds.map((id) => ({ ...lien(e.id, id), id, nom: fullName(parents.find((p) => p.id === id)) })),
});
const ok = (data, status = 200) => ({ status, data });
const err = (status, message) => ({ status, data: { message } });

function autorisationView(a, classes, detail) {
  const concerned = eleves.filter((e) => e.classeId === a.classeId);
  const statutOf = (e) => a.reponses[e.id] ?? 'en_attente';
  const base = {
    id: a.id,
    titre: a.titre,
    description: a.description,
    date_limite: a.date_limite,
    classe: className(classes, a.classeId),
    total: concerned.length,
    signees: concerned.filter((e) => statutOf(e) === 'signee').length,
    refusees: concerned.filter((e) => statutOf(e) === 'refusee').length,
  };
  return detail ? { ...base, eleves: concerned.map((e) => ({ id: e.id, nom: fullName(e), statut: statutOf(e) })) } : base;
}

// ctx = { role, classes, audit } fourni par adminMock.js
export function handleSchool(route, body, config, ctx) {
  const { classes, audit } = ctx;
  const params = config.params || {};
  const log = (action, cible) =>
    audit.unshift({ id: nextId++, date: new Date().toISOString().slice(0, 19), acteur: 'Vous', role: ctx.role, action, cible, ip: '10.0.0.1' });

  if (!seeded) {
    seeded = true;
    seedCirculaire('Réunion parents-professeurs', 'La réunion aura lieu le 12 décembre à 17 h.', { type: 'tous' }, '2026-11-22', 5, classes);
    seedCirculaire('Sortie pédagogique de la 6A', 'Merci de signer l’autorisation avant le 8 décembre.', { type: 'classe', classeId: 1 }, '2026-11-24', 1, classes);
    autorisations.push({
      id: nextId++, titre: 'Sortie au musée', description: 'Musée des Beaux-Arts', date_limite: '2026-12-10', classeId: 1,
      reponses: { 1: 'signee', 2: 'refusee' },
    });
  }

  // ----- élèves, parents, affectations -----
  if (route === 'GET /admin/eleves') {
    const q = String(params.q || '').trim().toLowerCase();
    const items = eleves
      .filter((e) => (!q || fullName(e).toLowerCase().includes(q)) && (!params.classeId || e.classeId === Number(params.classeId)))
      .map((e) => eleveView(e, classes));
    return ok({ items });
  }
  if (route === 'POST /admin/eleves') {
    if (!String(body.matricule || '').trim()) return err(422, 'Le matricule est obligatoire.');
    if (eleves.some((e) => e.matricule === body.matricule.trim())) return err(409, 'Ce matricule existe déjà.');
    if (!String(body.prenom || '').trim() || !String(body.nom || '').trim() || !body.classeId)
      return err(422, 'Le prénom, le nom et la classe sont obligatoires.');
    if (!classes.some((c) => c.id === Number(body.classeId))) return err(404, 'Classe introuvable.');
    const e = { id: nextId++, matricule: body.matricule?.trim(), prenom: body.prenom.trim(), nom: body.nom.trim(), classeId: Number(body.classeId), parentIds: [] };
    eleves.push(e);
    classes.find((c) => c.id === e.classeId).effectif += 1;
    log('modification', `Élève ${fullName(e)} créé`);
    return ok(eleveView(e, classes), 201);
  }
  let m = route.match(/^PATCH \/admin\/eleves\/(\d+)$/);
  if (m) {
    const e = eleves.find((x) => x.id === Number(m[1]));
    if (!e) return err(404, 'Élève introuvable.');
    if (!classes.some((c) => c.id === Number(body.classeId))) return err(404, 'Classe introuvable.');
    classes.find((c) => c.id === e.classeId).effectif -= 1;
    e.classeId = Number(body.classeId);
    classes.find((c) => c.id === e.classeId).effectif += 1;
    log('modification', `${fullName(e)} affecté à la classe ${className(classes, e.classeId)}`);
    return ok(eleveView(e, classes));
  }
  m = route.match(/^POST \/admin\/eleves\/(\d+)\/parents$/);
  if (m) {
    const e = eleves.find((x) => x.id === Number(m[1]));
    if (!e) return err(404, 'Élève introuvable.');
    if (e.parentIds.includes(Number(body.parentId))) return err(409, 'Ce parent est déjà lié à cet élève.');
    const { parentId, ...droits } = body;
    liens[`${e.id}-${parentId}`] = droits;
    e.parentIds.push(Number(body.parentId));
    log('modification', `Parent lié à ${fullName(e)}`);
    return ok(eleveView(e, classes));
  }
  if (route === 'GET /admin/parents')
    return ok({
      items: parents.map((p) => ({
        ...p,
        enfants: eleves.filter((e) => e.parentIds.includes(p.id)).map((e) => ({ id: e.id, nom: fullName(e) })),
      })),
    });
  if (route === 'GET /admin/enseignants') return ok({ items: enseignants });

  if (route === 'GET /admin/affectations')
    return ok({
      items: affectations.map((a) => ({
        ...a,
        enseignant: fullName(enseignants.find((t) => t.id === a.enseignantId)),
        classe: className(classes, a.classeId),
      })),
    });
  if (route === 'POST /admin/affectations') {
    const { enseignantId, classeId } = body;
    const matiere = libelle(body.matiereId);
    if (!enseignantId || !classeId || !matiere) return err(422, "Choisissez l'enseignant, la classe et la matière.");
    if (affectations.some((a) => a.enseignantId === Number(enseignantId) && a.classeId === Number(classeId) && a.matiere === matiere))
      return err(409, 'Cette affectation existe déjà.');
    const a = { id: nextId++, enseignantId: Number(enseignantId), classeId: Number(classeId), matiere };
    affectations.push(a);
    log('droits', `Affectation : ${matiere}, classe ${className(classes, a.classeId)}`);
    return ok({ ...a, enseignant: fullName(enseignants.find((t) => t.id === a.enseignantId)), classe: className(classes, a.classeId) }, 201);
  }
  m = route.match(/^DELETE \/admin\/affectations\/(\d+)$/);
  if (m) {
    const i = affectations.findIndex((a) => a.id === Number(m[1]));
    if (i >= 0) affectations.splice(i, 1);
    return ok(null, 204);
  }

  // ----- matières et liens parent-élève -----
  if (route === 'GET /admin/matieres') return ok({ items: matieres });
  if (route === 'POST /admin/matieres') {
    matieres.push({ ...body, id: nextId++ });
    return ok(matieres.at(-1), 201);
  }
  const mm = route.match(/^PATCH \/admin\/matieres\/(\d+)$/);
  if (mm) {
    const matiere = matieres.find((x) => x.id === Number(mm[1]));
    return matiere ? ok(Object.assign(matiere, body)) : err(404, 'Matière introuvable.');
  }
  const ml = route.match(/^PATCH \/admin\/eleves\/(\d+)\/parents\/(\d+)$/);
  if (ml) {
    liens[`${ml[1]}-${ml[2]}`] = body;
    return ok({});
  }

  // ----- emploi du temps -----
  if (route === 'GET /admin/emploi-du-temps') {
    const id = Number(params.classeId);
    return ok({
      publie: Boolean(edtPublie[id]),
      publieLe: edtPublie[id] || null,
      creneaux: creneaux
        .filter((c) => c.classeId === id)
        .map((c) => ({ ...c, enseignant: fullName(enseignants.find((t) => t.id === c.enseignantId)) }))
        .sort((a, b) => JOURS.indexOf(a.jour) - JOURS.indexOf(b.jour) || a.debut.localeCompare(b.debut)),
    });
  }
  if (route === 'POST /admin/emploi-du-temps/creneaux') {
    const c = { ...body, matiere: libelle(body.matiereId), classeId: Number(body.classeId), enseignantId: Number(body.enseignantId) };
    if (!c.debut || !c.fin || !c.matiere || !c.enseignantId || !String(c.salle || '').trim())
      return err(422, 'Renseignez tous les champs du créneau.');
    if (toMin(c.debut) >= toMin(c.fin)) return err(422, "L'heure de fin doit être après l'heure de début.");
    const overlap = (o) => o.jour === c.jour && toMin(c.debut) < toMin(o.fin) && toMin(o.debut) < toMin(c.fin);
    const t = creneaux.find((o) => overlap(o) && o.enseignantId === c.enseignantId);
    if (t) return err(409, `Conflit : ${fullName(enseignants.find((x) => x.id === c.enseignantId))} enseigne déjà à cette heure (classe ${className(classes, t.classeId)}).`);
    const s = creneaux.find((o) => overlap(o) && o.salle.toLowerCase() === c.salle.trim().toLowerCase());
    if (s) return err(409, `Conflit : la salle ${s.salle} est déjà occupée à cette heure (classe ${className(classes, s.classeId)}).`);
    if (creneaux.some((o) => overlap(o) && o.classeId === c.classeId)) return err(409, 'Conflit : cette classe a déjà un cours à cette heure.');
    const created = { ...c, id: nextId++, salle: c.salle.trim() };
    creneaux.push(created);
    delete edtPublie[c.classeId];
    return ok(created, 201);
  }
  m = route.match(/^DELETE \/admin\/emploi-du-temps\/creneaux\/(\d+)$/);
  if (m) {
    const i = creneaux.findIndex((c) => c.id === Number(m[1]));
    if (i >= 0) {
      delete edtPublie[creneaux[i].classeId];
      creneaux.splice(i, 1);
    }
    return ok(null, 204);
  }
  m = route.match(/^POST \/admin\/emploi-du-temps\/(\d+)\/publication$/);
  if (m) {
    edtPublie[Number(m[1])] = new Date().toISOString().slice(0, 19);
    log('modification', `Emploi du temps de la classe ${className(classes, m[1])} publié`);
    return ok({ publie: true, publieLe: edtPublie[Number(m[1])] });
  }

  // ----- justificatifs -----
  if (route === 'GET /admin/justificatifs')
    return ok({ items: justificatifs.filter((j) => !params.statut || j.statut === params.statut) });
  m = route.match(/^POST \/admin\/justificatifs\/(\d+)\/decision$/);
  if (m) {
    const j = justificatifs.find((x) => x.id === Number(m[1]));
    if (!j) return err(404, 'Justificatif introuvable.');
    if (j.statut !== 'en_attente') return err(409, 'Ce justificatif a déjà été traité.');
    if (!['justifiee', 'refusee'].includes(body.statut_justification)) return err(422, 'Décision invalide.');
    j.statut = body.statut_justification;
    log('modification', `Absence ${j.statut} : ${j.eleve}`);
    return ok(j);
  }

  // ----- circulaires -----
  if (route === 'GET /admin/circulaires')
    return ok({
      items: circulaires.map((c) => ({
        id: c.id, titre: c.titre, date: c.date, cible: c.cible, destinataires: c.lecteurs.length, lus: c.lecteurs.filter((l) => l.lu).length,
      })),
    });
  m = route.match(/^GET \/admin\/circulaires\/(\d+)$/);
  if (m) {
    const c = circulaires.find((x) => x.id === Number(m[1]));
    return c ? ok(c) : err(404, 'Circulaire introuvable.');
  }
  if (route === 'POST /admin/circulaires') {
    const cible = body.cible || { type: 'tous' };
    if (!String(body.titre || '').trim() || !String(body.message || '').trim()) return err(422, 'Le titre et le message sont obligatoires.');
    if (cible.type === 'classe' && !cible.classeId) return err(422, 'Choisissez la classe destinataire.');
    seedCirculaire(body.titre.trim(), body.message.trim(), cible, new Date().toISOString().slice(0, 10), 0, classes);
    const created = circulaires[circulaires.length - 1];
    log('modification', `Circulaire diffusée : ${created.titre}`);
    return ok(created, 201);
  }
  m = route.match(/^POST \/admin\/circulaires\/(\d+)\/relance$/);
  if (m) {
    const c = circulaires.find((x) => x.id === Number(m[1]));
    if (!c) return err(404, 'Circulaire introuvable.');
    return ok({ relances: c.lecteurs.filter((l) => !l.lu).length });
  }

  // ----- autorisations de sortie -----
  if (route === 'GET /admin/autorisations') return ok({ items: autorisations.map((a) => autorisationView(a, classes, false)) });
  m = route.match(/^GET \/admin\/autorisations\/(\d+)$/);
  if (m) {
    const a = autorisations.find((x) => x.id === Number(m[1]));
    return a ? ok(autorisationView(a, classes, true)) : err(404, 'Autorisation introuvable.');
  }
  if (route === 'POST /admin/autorisations') {
    if (!String(body.titre || '').trim() || !body.classeId || !body.date_limite) return err(422, 'Renseignez le titre, la date limite et la classe.');
    const a = { id: nextId++, titre: body.titre.trim(), description: body.description, date_limite: body.date_limite, classeId: Number(body.classeId), reponses: {} };
    autorisations.push(a);
    log('modification', `Autorisation de sortie créée : ${a.titre}`);
    return ok(autorisationView(a, classes, false), 201);
  }

  // ----- sanctions -----
  if (route === 'GET /admin/sanctions') {
    const q = String(params.q || '').trim().toLowerCase();
    return ok({ items: sanctions.filter((s) => !q || s.eleve.toLowerCase().includes(q)).sort((a, b) => b.date.localeCompare(a.date)) });
  }
  if (route === 'POST /admin/sanctions') {
    const e = eleves.find((x) => x.id === Number(body.eleveIds?.[0]));
    if (!e) return err(422, "Choisissez l'élève concerné.");
    if (!['sanction', 'recompense', 'incident'].includes(body.type)) return err(422, 'Choisissez le type.');
    if (String(body.description || '').trim().length < 5) return err(422, 'Décrivez les faits (5 caractères minimum).');
    const s = {
      id: nextId++, eleve: fullName(e), classe: className(classes, e.classeId), type: body.type,
      description: body.description.trim(), date: body.date_incident, gravite: body.gravite, par: 'Vous',
    };
    sanctions.push(s);
    log('modification', `Sanction (${s.type}) : ${s.eleve}`);
    return ok(s, 201);
  }

  return null;
}
