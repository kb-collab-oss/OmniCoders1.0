// Règles de validation d'une demande de compte, selon le rôle demandé.
// Module PUR (sans base de données) : testable seul. Le serveur fait autorité ; le formulaire React applique
// les mêmes règles (frontend/src/components/RequestAccount.jsx) pour guider l'utilisateur.

// Tranches d'âge : à ajuster ici (et dans RequestAccount.jsx) si l'établissement change.
const AGE_ELEVE_MIN = 5;
const AGE_ELEVE_MAX = 20;
const AGE_ADULTE_MIN = 18; // parent, enseignant, administration
const AGE_MAX = 100; // maximum pour un parent
const AGE_PERSONNEL_MAX = 65; // enseignant et administration

const ROLE_LIBELLE = {
  parent: 'parent',
  enseignant: 'enseignant',
  administration: "membre de l'administration",
};

function isValidDate(str) {
  if (typeof str !== 'string') return false;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(str)) return false;
  const d = new Date(`${str}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return false;
  return d.toISOString().slice(0, 10) === str;
}

// Âge en années révolues à la date `aujourdhui` (en UTC, comme isValidDate).
function calculerAge(dateIso, aujourdhui = new Date()) {
  const [annee, mois, jour] = dateIso.split('-').map(Number);
  let age = aujourdhui.getUTCFullYear() - annee;
  const moisCourant = aujourdhui.getUTCMonth() + 1;
  const anniversairePasse = moisCourant > mois || (moisCourant === mois && aujourdhui.getUTCDate() >= jour);
  if (!anniversairePasse) age -= 1;
  return age;
}

function telephoneValide(valeur) {
  if (typeof valeur !== 'string') return false;
  return /^\+?\d{8,15}$/.test(valeur.trim().replace(/[\s.\-()]/g, ''));
}

const vide = (v) => v === undefined || v === null || (typeof v === 'string' && v.trim() === '');

// Renvoie { error } ou { valeurs: { date_naissance, telephone, specialites } } (valeurs nettoyées).
function validerDemande({ role_demande, date_naissance, telephone, specialites }, aujourdhui = new Date()) {
  const estEleve = role_demande === 'eleve';

  // --- Date de naissance : obligatoire pour TOUS les rôles, avec une tranche d'âge par rôle
  if (vide(date_naissance)) return { error: 'Date de naissance obligatoire' };
  if (!isValidDate(date_naissance)) return { error: 'Date de naissance invalide (YYYY-MM-DD)' };
  const age = calculerAge(date_naissance, aujourdhui);
  if (age < 0) return { error: 'La date de naissance ne peut pas être dans le futur' };

  if (estEleve) {
    if (age < AGE_ELEVE_MIN || age > AGE_ELEVE_MAX) {
      return {
        error: `Âge invalide pour un élève : entre ${AGE_ELEVE_MIN} et ${AGE_ELEVE_MAX} ans requis (âge calculé : ${age} ans)`,
      };
    }
  } else {
    if (age < AGE_ADULTE_MIN) {
      return {
        error: `Un ${ROLE_LIBELLE[role_demande] || 'utilisateur'} doit avoir au moins ${AGE_ADULTE_MIN} ans (âge calculé : ${age} ans)`,
      };
    }
    const ageMax = role_demande === 'parent' ? AGE_MAX : AGE_PERSONNEL_MAX;
    if (age > ageMax) return { error: `Date de naissance invalide (âge supérieur à ${ageMax} ans)` };
  }

  // --- Téléphone : obligatoire sauf pour l'élève (facultatif), format contrôlé s'il est fourni
  if (vide(telephone)) {
    if (!estEleve) return { error: 'Téléphone obligatoire pour ce rôle' };
  } else if (!telephoneValide(telephone)) {
    return { error: 'Téléphone invalide (8 à 15 chiffres, « + » autorisé au début)' };
  }

  // --- Spécialités : réservées aux enseignants
  if (!vide(specialites)) {
    if (role_demande !== 'enseignant') return { error: 'Les spécialités concernent uniquement les enseignants' };
    if (typeof specialites !== 'string' || specialites.trim().length > 1000) {
      return { error: 'Spécialités invalides (texte de 1000 caractères maximum)' };
    }
  }

  return {
    valeurs: {
      date_naissance,
      telephone: vide(telephone) ? null : telephone.trim(),
      specialites: vide(specialites) ? null : specialites.trim(),
    },
  };
}

module.exports = {
  validerDemande,
  calculerAge,
  isValidDate,
  telephoneValide,
  AGE_ELEVE_MIN,
  AGE_ELEVE_MAX,
  AGE_ADULTE_MIN,
  AGE_MAX,
  AGE_PERSONNEL_MAX,
};