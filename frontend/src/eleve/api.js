import { useCallback, useEffect, useState } from 'react';
// Client axios PARTAGÉ de l'application (src/api.js) : jeton lu dans localStorage, en-tête Authorization
// ajouté automatiquement, et retour à la connexion sur 401 (jeton expiré, compte désactivé).
import api from '../api';

export function messageErreur(erreur) {
  if (erreur.response?.data?.error) return erreur.response.data.error;
  if (erreur.code === 'ECONNABORTED' || erreur.message === 'Network Error') {
    return 'Le serveur ne répond pas. Vérifie ta connexion puis réessaie.';
  }
  return 'Une erreur est survenue. Réessaie dans un instant.';
}

export const getProfil = () => api.get('/me/profil').then((r) => r.data);
export const getNotes = (periodeId) =>
  api.get('/me/notes', { params: periodeId ? { periode_id: periodeId } : {} }).then((r) => r.data);
export const getEmploiDuTemps = () => api.get('/me/emploi-du-temps').then((r) => r.data);
export const getDevoirs = () => api.get('/me/devoirs').then((r) => r.data);
export const getAbsences = () => api.get('/me/absences').then((r) => r.data);
export const getVieScolaire = () => api.get('/me/vie-scolaire').then((r) => r.data);
export const getAutorisations = () => api.get('/me/autorisations').then((r) => r.data);

export const getBulletin = (periodeId) =>
  api.get('/me/bulletin', { params: { periode_id: periodeId } }).then((r) => r.data);

// Le bulletin demande le jeton : on récupère le PDF en blob puis on déclenche le téléchargement.
export async function telechargerBulletin(periodeId, nomFichier = 'bulletin.pdf') {
  const reponse = await api.get('/me/bulletin.pdf', {
    params: periodeId ? { periode_id: periodeId } : {},
    responseType: 'blob',
  });
  const url = URL.createObjectURL(reponse.data);
  const lien = document.createElement('a');
  lien.href = url;
  lien.download = nomFichier;
  document.body.appendChild(lien);
  lien.click();
  lien.remove();
  URL.revokeObjectURL(url);
}

// Charge des données et expose { chargement, donnees, erreur, recharger }.
export function useChargement(chargeur, dependances = []) {
  const [etat, setEtat] = useState({ chargement: true, donnees: null, erreur: null });
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let annule = false;
    setEtat((e) => ({ ...e, chargement: true, erreur: null }));
    chargeur()
      .then((donnees) => !annule && setEtat({ chargement: false, donnees, erreur: null }))
      .catch((err) => !annule && setEtat({ chargement: false, donnees: null, erreur: messageErreur(err) }));
    return () => {
      annule = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [version, ...dependances]);

  const recharger = useCallback(() => setVersion((v) => v + 1), []);
  return { ...etat, recharger };
}
