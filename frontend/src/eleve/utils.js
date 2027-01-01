// Utilitaires de dates et d'affichage pour l'espace élève.

export const JOURS = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];
const MOIS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
const JOURS_COURTS = ['dim.', 'lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.'];

const deuxChiffres = (n) => String(n).padStart(2, '0');

export function versISO(date) {
  return `${date.getFullYear()}-${deuxChiffres(date.getMonth() + 1)}-${deuxChiffres(date.getDate())}`;
}

export function depuisISO(iso) {
  const [a, m, j] = iso.split('-').map(Number);
  return new Date(a, m - 1, j);
}

export function aujourdhuiISO() {
  return versISO(new Date());
}

export function ajouterJours(date, n) {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  d.setDate(d.getDate() + n);
  return d;
}

export function lundiDeLaSemaine(date) {
  const decalage = (date.getDay() + 6) % 7; // lundi = 0
  return ajouterJours(date, -decalage);
}

// Numéro de semaine ISO 8601.
export function numeroSemaine(date) {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const jour = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - jour);
  const debutAnnee = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  return Math.ceil(((d - debutAnnee) / 86400000 + 1) / 7);
}

// Nombre de jours entre deux dates ISO (positif si b est après a).
export function joursEntre(aISO, bISO) {
  const [a1, m1, j1] = aISO.split('-').map(Number);
  const [a2, m2, j2] = bISO.split('-').map(Number);
  return Math.round((Date.UTC(a2, m2 - 1, j2) - Date.UTC(a1, m1 - 1, j1)) / 86400000);
}

export function formatCourt(date) {
  return `${date.getDate()} ${MOIS[date.getMonth()]}`;
}

export function formatJourDate(iso) {
  const d = depuisISO(iso);
  return `${JOURS_COURTS[d.getDay()]} ${formatCourt(d)}`;
}

export function majuscule(texte) {
  return texte.charAt(0).toUpperCase() + texte.slice(1);
}

export function formatNote(valeur) {
  return Number(valeur).toLocaleString('fr-FR', { maximumFractionDigits: 2 });
}

export function libelleEcheance(iso, aujourdhui = aujourdhuiISO()) {
  const n = joursEntre(aujourdhui, iso);
  if (n < 0) return 'En retard';
  if (n === 0) return "Aujourd'hui";
  if (n === 1) return 'Demain';
  if (n <= 7) return `Dans ${n} jours`;
  return formatJourDate(iso);
}

// Une couleur stable par matière, pour retrouver la même teinte partout.
const COULEURS = [
  { fond: '#e8f1fd', bord: '#3b6fd4' },
  { fond: '#f3effc', bord: '#8b5cf6' },
  { fond: '#e7f7ee', bord: '#22a06b' },
  { fond: '#fdecec', bord: '#e0525a' },
  { fond: '#fdf5e0', bord: '#d99a1d' },
  { fond: '#e6f6f8', bord: '#1996a8' },
];

export function couleurMatiere(libelle = '') {
  let hash = 0;
  for (const c of libelle) hash = (hash * 31 + c.charCodeAt(0)) % 9973;
  return COULEURS[hash % COULEURS.length];
}

// '08:00' -> '8h', '10:30' -> '10h30'
export function formatHeure(hhmm) {
  const [h, m] = hhmm.split(':');
  return `${Number(h)}h${m === '00' ? '' : m}`;
}

// 'Nom', 'Prenom' -> 'P. Nom'
export function nomEnseignant(nom, prenom) {
  return prenom ? `${prenom.charAt(0)}. ${nom}` : nom;
}

// '2011-04-12' -> '12 avril 2011'
export function formatDateLongue(iso) {
  return depuisISO(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
}
