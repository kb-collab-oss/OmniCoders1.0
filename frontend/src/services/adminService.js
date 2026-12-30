import api from '../api';
import { ApiError } from './authService';

function toApiError(err) {
  if (err?.response) {
    const { status, data } = err.response;
    return new ApiError(data?.error || data?.message || `Erreur ${status}`, status);
  }
  return new ApiError('Impossible de joindre le serveur. Vérifiez votre connexion.', 0);
}

async function call(request) {
  try {
    return (await request()).data;
  } catch (err) {
    throw toApiError(err);
  }
}

// Contrat d'API attendu du backend (routes sous /api/admin, réservées aux rôles administration et super_admin).
// Le backend DOIT contrôler le rôle : masquer un écran dans l'interface n'est pas une sécurité.
//
//   GET   /admin/stats                          -> {eleves, enseignants, parents, tauxActivationParents,
//                                                   absencesSemaine, invitationsEnAttente,
//                                                   absenteisme:[{classe, taux}], activite:[{id, date, acteur, cible}]}
//   GET   /admin/utilisateurs?q=&role=&actif=   -> {items:[{id, prenom, nom, email, role, actif, derniereConnexion}], total}
//   PATCH /admin/utilisateurs/:id {actif}       -> 200 utilisateur
//   POST  /admin/invitations {email, role}      -> 201 {code, email, role, expireLe} | 409 | 422
//                                                  (seul super_admin peut inviter le rôle « administration »)
//   GET   /admin/classes                        -> {items:[{id, nom, niveau, effectif, professeurPrincipal}]}
//   POST  /admin/classes {nom, niveau, professeurPrincipal?} -> 201 classe | 409 | 422
export const getStats = () => call(() => api.get('/admin/stats'));
export const listClasses = () => call(() => api.get('/admin/classes'));
export const createClass = (payload) => call(() => api.post('/admin/classes', payload));

// ---------- Vie de l'établissement (même protection : rôles administration et super_admin) ----------
//   GET   /admin/eleves?q=&classeId=            -> {items:[{id, prenom, nom, classeId, classe, parents:[{id, nom}]}]}
//   POST  /admin/eleves {prenom, nom, classeId} -> 201 élève | 422
//   PATCH /admin/eleves/:id {classeId}          -> 200 (affectation à une classe)
//   POST  /admin/eleves/:id/parents {parentId}  -> 200 (liaison parent-enfant) | 409 si déjà liés
//   GET   /admin/parents                        -> {items:[{id, prenom, nom, email, enfants:[{id, nom}]}]}
//   GET   /admin/enseignants                    -> {items:[{id, prenom, nom}]}
//   GET   /admin/affectations                   -> {items:[{id, enseignantId, enseignant, classeId, classe, matiere}]}
//   POST  /admin/affectations {enseignantId, classeId, matiere} -> 201 | 409 si déjà affecté
//   DELETE /admin/affectations/:id              -> 204
//   GET   /admin/emploi-du-temps?classeId=      -> {publie, publieLe, creneaux:[{id, jour(0-4), debut, fin, matiere, enseignantId, enseignant, salle}]}
//   POST  /admin/emploi-du-temps/creneaux {classeId, jour, debut, fin, matiere, enseignantId, salle}
//                                               -> 201 | 409 conflit (enseignant, salle ou classe déjà pris) | 422
//   DELETE /admin/emploi-du-temps/creneaux/:id  -> 204
//   POST  /admin/emploi-du-temps/:classeId/publication -> 200 {publie:true, publieLe} (notifie élèves et parents)
//   GET   /admin/justificatifs?statut=          -> {items:[{id, eleve, classe, parent, dateAbsence, motif, statut, motifRefus}]}
//   POST  /admin/justificatifs/:id/decision {decision:'valide'|'refuse', motifRefus?} -> 200 | 422 (motif obligatoire pour un refus)
//   GET   /admin/circulaires                    -> {items:[{id, titre, date, cible, destinataires, lus}]}
//   GET   /admin/circulaires/:id                -> {…, message, lecteurs:[{id, nom, role, lu, luLe}]}
//   POST  /admin/circulaires {titre, message, cible:{type:'tous'|'classe', classeId?}} -> 201 | 422
//   POST  /admin/circulaires/:id/relance        -> 200 {relances}
//   GET   /admin/autorisations                  -> {items:[{id, titre, lieu, date, classe, signees, refusees, total}]}
//   GET   /admin/autorisations/:id              -> {…, eleves:[{id, nom, statut:'signee'|'en_attente'|'refusee'}]}
//   POST  /admin/autorisations {titre, lieu, date, classeId} -> 201 | 422 (date passée)
//   GET   /admin/sanctions?q=                   -> {items:[{id, eleve, classe, type, motif, date, dureeJours, par}]}
//   POST  /admin/sanctions {eleveId, type:'avertissement'|'retenue'|'exclusion', motif, date, dureeJours?} -> 201 | 422
export const listEleves = (params) => call(() => api.get('/admin/eleves', { params }));
export const createEleve = (payload) => call(() => api.post('/admin/eleves', payload));
export const affectEleve = (id, classeId) => call(() => api.patch(`/admin/eleves/${id}`, { classeId }));
export const linkParent = (eleveId, payload) => call(() => api.post(`/admin/eleves/${eleveId}/parents`, payload));
export const listParents = () => call(() => api.get('/admin/parents'));
export const listEnseignants = () => call(() => api.get('/admin/enseignants'));
export const listAffectations = () => call(() => api.get('/admin/affectations'));
export const createAffectation = (payload) => call(() => api.post('/admin/affectations', payload));
export const deleteAffectation = (id) => call(() => api.delete(`/admin/affectations/${id}`));
export const getEmploiDuTemps = (classeId) => call(() => api.get('/admin/emploi-du-temps', { params: { classeId } }));
export const addCreneau = (payload) => call(() => api.post('/admin/emploi-du-temps/creneaux', payload));
export const deleteCreneau = (id) => call(() => api.delete(`/admin/emploi-du-temps/creneaux/${id}`));
export const listJustificatifs = (params) => call(() => api.get('/admin/justificatifs', { params }));
export const decideJustificatif = (id, payload) => call(() => api.post(`/admin/justificatifs/${id}/decision`, payload));
export const listCirculaires = () => call(() => api.get('/admin/circulaires'));
export const getCirculaire = (id) => call(() => api.get(`/admin/circulaires/${id}`));
export const createCirculaire = (payload) => call(() => api.post('/admin/circulaires', payload));
export const remindCirculaire = (id) => call(() => api.post(`/admin/circulaires/${id}/relance`));
export const listAutorisations = () => call(() => api.get('/admin/autorisations'));
export const getAutorisation = (id) => call(() => api.get(`/admin/autorisations/${id}`));
export const createAutorisation = (payload) => call(() => api.post('/admin/autorisations', payload));
export const listSanctions = (params) => call(() => api.get('/admin/sanctions', { params }));
export const createSanction = (payload) => call(() => api.post('/admin/sanctions', payload));
export const updateLink = (eleveId, parentId, payload) => call(() => api.patch(`/admin/eleves/${eleveId}/parents/${parentId}`, payload));
//   GET/POST /admin/matieres, PATCH /admin/matieres/:id   {libelle, coefficient, niveau}
export const listMatieres = () => call(() => api.get('/admin/matieres'));
export const createMatiere = (payload) => call(() => api.post('/admin/matieres', payload));
export const updateMatiere = (id, payload) => call(() => api.patch(`/admin/matieres/${id}`, payload));
