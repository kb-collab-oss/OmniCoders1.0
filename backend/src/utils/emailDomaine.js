// Seuls les emails de ces fournisseurs sont acceptés à l'inscription.
// Pour autoriser un autre domaine (ex. celui de l'établissement), ajoutez-le à la liste.
const DOMAINES_AUTORISES = [
  'gmail.com', 'gmail.fr',
  'outlook.com', 'outlook.fr',
  'hotmail.com', 'hotmail.fr',
  'live.com', 'live.fr',
  'yahoo.com', 'yahoo.fr',
  'icloud.com',
];

function emailAccepte(email) {
  if (typeof email !== 'string') return false;
  const parties = email.trim().toLowerCase().split('@');
  if (parties.length !== 2) return false;
  const [nom, domaine] = parties;
  if (!nom || /\s/.test(nom)) return false;
  // Les tests automatiques utilisent des adresses fictives (@ecole.test)
  if (process.env.NODE_ENV === 'test' && domaine === 'ecole.test') return true;
  return DOMAINES_AUTORISES.includes(domaine);
}

module.exports = { emailAccepte, DOMAINES_AUTORISES };