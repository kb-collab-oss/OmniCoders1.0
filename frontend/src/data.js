export const classes = [
  {
    id: "3A",
    nom: "3ème A",
    eleves: ["Ahmed Benali", "Sara Khelifi", "Yacine Merad", "Lina Boudiaf"],
  },
  {
    id: "3B",
    nom: "3ème B",
    eleves: ["Nadia Haddad", "Karim Ziani", "Amel Cherif", "Omar Belkacem"],
  },
  {
    id: "2A",
    nom: "2ème A",
    eleves: ["Rania Slimani", "Walid Toumi", "Meriem Saidi", "Anis Bouzid"],
  },
];
export const enseignants = [
  { id: "e1", nom: "Allali", prenom: "Imene", motDePasse: "imene123", matieres: ["Mathématiques"] },
  { id: "e2", nom: "Benamara", prenom: "Nada", motDePasse: "nada123", matieres: ["Physique"] },
  { id: "e3", nom: "Babouri", prenom: "Kahina", motDePasse: "kahina123", matieres: ["Français"] },
  { id: "e4", nom: "Ibouziten", prenom: "Cherifa", motDePasse: "cherifa123", matieres: ["Arabe", "Sciences islamiques"] },
  { id: "e5", nom: "Semmar", prenom: "Thiziri ", motDePasse: "thiziri123", matieres: ["Histoire", "Géographie"] },
];
export const contactsChat = ["Classe 3ème A", "Classe 3ème B", "Parent - M. Benali"];

const heure = () =>
  new Date().toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });

export const messagesInitiaux = {
  "Classe 3ème A": [
    { de: "autre", texte: "Bonjour, le devoir est pour quand ?", heure: heure() },
  ],
  "Classe 3ème B": [],
  "Parent - M. Benali": [],
};