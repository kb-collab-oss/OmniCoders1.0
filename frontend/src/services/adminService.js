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

// Contrat d'API du backend (routes sous /api/admin, PR n°21). Accès : rôles « administration » et « super_admin »
// avec double authentification. Le backend contrôle le rôle : masquer un écran n'est pas une sécurité.
// Les listes répondent {items:[...]}. Erreurs : {error:"message"} (400 saisie invalide, 404 introuvable, 409 doublon ou conflit).
//
//   GET   /admin/stats -> {eleves, enseignants, parents, tauxActivationParents, absencesSemaine,
//                          absenteisme:[{classe, taux}], activite:[]}      (tauxActivationParents = comptes parents actifs)
export const getStats = () => call(() => api.get('/admin/stats'));
export const listClasses = () => call(() => api.get('/admin/classes'));
export const createClass = (payload) => call(() => api.post('/admin/classes', payload));

// ---------- Classes, matières, élèves, parents ----------
//   GET   /admin/classes -> {items:[{id, nom, niveau, annee_scolaire, enseignant_principal_id, professeurPrincipal, effectif}]}
//   POST  /admin/classes {nom, niveau, annee_scolaire:'2026-2027', enseignant_principal_id?} -> 201 | 400 | 409
//   GET   /admin/matieres -> {items:[{id, libelle, coefficient, niveau}]}
//   POST  /admin/matieres {libelle, coefficient (0,01 à 99,99), niveau?} -> 201 | 400 | 409 ;  PATCH /admin/matieres/:id (mêmes champs) -> 200 | 404
//   GET   /admin/eleves?q=&classeId= -> {items:[{id, matricule, prenom, nom, statut, classeId, classe,
//                                                parents:[{id, nom, lien_parente, droit_acces, droit_justification, droit_signature, droit_messages}]}]}
//   POST  /admin/eleves {matricule, prenom, nom, date_naissance?, classeId} -> 201 élève | 400 | 404 classe
//   PATCH /admin/eleves/:id {classeId} -> 200 élève (affectation à une classe)
//   POST  /admin/eleves/:id/parents {parentId, lien_parente:'père'|'mère'|'tuteur', droit_acces, droit_justification, droit_signature, droit_messages}
//                                   -> 201 élève | 409 si déjà lié
//   PATCH /admin/eleves/:id/parents/:parentId {lien_parente, droit_*} -> 200 | 404
//   GET   /admin/parents -> {items:[{id, prenom, nom, email, enfants:[{id, nom}]}]}
//   GET   /admin/enseignants -> {items:[{id, prenom, nom}]}
//
// ---------- Affectations et emploi du temps ----------
//   GET   /admin/affectations -> {items:[{id, enseignantId, enseignant, classeId, classe, matiereId, matiere, annee_scolaire}]}
//   POST  /admin/affectations {enseignantId, classeId, matiereId, annee_scolaire} -> 201 | 409 si déjà affecté
//   DELETE /admin/affectations/:id -> 204
//   GET   /admin/emploi-du-temps?classeId= -> {creneaux:[{id, jour:'dimanche'…, debut:'08:00', fin, matiere, enseignantId, enseignant, salle}]}
//   POST  /admin/emploi-du-temps/creneaux {classeId, jour:'lundi'…'dimanche', debut, fin, matiereId, enseignantId, salle}
//                                         -> 201 | 400 | 409 conflit (enseignant, classe ou salle déjà pris à cette heure)
//   DELETE /admin/emploi-du-temps/creneaux/:id -> 204
//   (pas de brouillon ni de publication : un créneau enregistré est visible tout de suite)
//
// ---------- Vie scolaire et communication ----------
//   GET   /admin/justificatifs?statut=en_attente|justifiee|refusee -> {items:[{id, eleve, classe, parent, dateAbsence, motif, statut}]}
//   POST  /admin/justificatifs/:id/decision {statut_justification:'justifiee'|'refusee'} -> 200 | 409 si déjà traité
//         (le motif d'un refus n'est pas enregistré : la base n'a pas de colonne pour cela)
//   GET   /admin/circulaires -> {items:[{id, titre, date, destinataires, lus}]}
//   GET   /admin/circulaires/:id -> {id, titre, message, date, lecteurs:[{id, nom, role, lu, luLe}]}
//   POST  /admin/circulaires {titre, message, cible:{type:'tous'|'classe', classeId?}} -> 201 {id, destinataires} | 400 | 404
//   POST  /admin/circulaires/:id/relance -> 501 (aucun service d'envoi n'est configuré)
//   GET   /admin/autorisations -> {items:[{id, titre, description, date_limite, total, signees, refusees}]}
//   GET   /admin/autorisations/:id -> {…, eleves:[{id, nom, statut:'signee'|'en_attente'|'refusee'}]}
//   POST  /admin/autorisations {titre, description?, date_limite:'AAAA-MM-JJ', classeId} -> 201 | 400 (date passée) | 404
//   GET   /admin/sanctions?q= -> {items:[{id, type:'incident'|'sanction'|'recompense', gravite, description, date, eleve, classe, par}]}
//   POST  /admin/sanctions {eleveIds:[…], type, description, date_incident, gravite?:'faible'|'moyenne'|'grave', visible_familles} -> 201 {id} | 400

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
export const listMatieres = () => call(() => api.get('/admin/matieres'));
export const createMatiere = (payload) => call(() => api.post('/admin/matieres', payload));
export const updateMatiere = (id, payload) => call(() => api.patch(`/admin/matieres/${id}`, payload));

// Notes publiées par les enseignants, regroupées par élève, avec les moyennes
export const listNotesPubliees = (classeId, periodeId) =>
  call(() => api.get('/admin/notes', { params: { classeId, ...(periodeId ? { periodeId } : {}) } }));

export const publierBulletins = (classeId, periodeId) =>
  call(() => api.post('/admin/bulletins/publier', { classeId: Number(classeId), periodeId: Number(periodeId) }));

// Le bulletin demande le jeton : on récupère le PDF en blob puis on déclenche le téléchargement.
export async function telechargerBulletinEleve(eleveId, periodeId, nomFichier) {
  const blob = await call(() =>
    api.get(`/admin/eleves/${eleveId}/bulletin.pdf`, { params: { periodeId }, responseType: 'blob' })
  );
  const url = URL.createObjectURL(blob);
  const lien = document.createElement('a');
  lien.href = url;
  lien.download = nomFichier;
  document.body.appendChild(lien);
  lien.click();
  lien.remove();
  URL.revokeObjectURL(url);
}
