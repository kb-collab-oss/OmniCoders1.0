const API_URL = import.meta.env.VITE_API_URL || "http://localhost:4000/api";

// Fonction commune pour communiquer avec le backend
async function requeteAPI(endpoint, options = {}, token = null) {
  const headers = {
    "Content-Type": "application/json",
    ...options.headers,
  };

  // Ajouter le JWT si l'utilisateur est connecté
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${API_URL}${endpoint}`, {
    ...options,
    headers,
  });

  const donnees = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(
      donnees.error || donnees.message || "Une erreur est survenue."
    );
  }

  return donnees;
}

// Connexion d'un utilisateur
export async function connecter(email, password) {
  return requeteAPI("/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
}

// Récupérer le profil de l'enseignant connecté
export async function obtenirProfil(token) {
  return requeteAPI("/enseignant/profil", {
    method: "GET",
  }, token);
}

// Récupérer les classes affectées à l'enseignant
export async function obtenirClasses(token) {
  return requeteAPI("/enseignant/classes", {
    method: "GET",
  }, token);
}

// Récupérer les élèves d'une classe
export async function obtenirEleves(classeId, token) {
  return requeteAPI(`/enseignant/classes/${classeId}/eleves`, {
    method: "GET",
  }, token);
}

// Récupérer les périodes de l'établissement
export async function obtenirPeriodes(token) {
  return requeteAPI("/enseignant/periodes", {
    method: "GET",
  }, token);
}

// Récupérer les notes d'une classe pour une période
export async function obtenirNotes(classeId, periodeId, token) {
  return requeteAPI(
    `/enseignant/classes/${classeId}/notes?periodeId=${periodeId}`,
    {
      method: "GET",
    },
    token
  );
}

// Ajouter une note pour un élève
export async function ajouterNote(classeId, note, token) {
  return requeteAPI(`/enseignant/classes/${classeId}/notes`, {
    method: "POST",
    body: JSON.stringify(note),
  }, token);
}
// Modifier une note existante
export async function modifierNote(classeId, noteId, note, token) {
  return requeteAPI(
    `/enseignant/classes/${classeId}/notes/${noteId}`,
    {
      method: "PUT",
      body: JSON.stringify(note),
    },
    token
  );
}

// Récupérer les absences et retards d'une classe
export async function obtenirAbsences(classeId, token) {
  return requeteAPI(
    `/enseignant/classes/${classeId}/absences`,
    {
      method: "GET",
    },
    token
  );
}

// Ajouter une absence ou un retard
export async function ajouterAbsence(classeId, absence, token) {
  return requeteAPI(
    `/enseignant/classes/${classeId}/absences`,
    {
      method: "POST",
      body: JSON.stringify(absence),
    },
    token
  );
}
// Récupérer les devoirs d'une classe
export async function obtenirDevoirs(classeId, token) {
  return requeteAPI(
    `/enseignant/classes/${classeId}/devoirs`,
    {
      method: "GET",
    },
    token
  );
}

// Ajouter un devoir
export async function ajouterDevoir(classeId, devoir, token) {
  return requeteAPI(
    `/enseignant/classes/${classeId}/devoirs`,
    {
      method: "POST",
      body: JSON.stringify(devoir),
    },
    token
  );
}
// Récupérer les contacts autorisés de la messagerie
export async function obtenirContactsChat(token) {
  return requeteAPI(
    "/enseignant/messages/contacts",
    { method: "GET" },
    token
  );
}
// Envoyer un message à un contact
export async function envoyerMessageChat(destinataireId, contenu, token) {
  return requeteAPI(
    "/enseignant/messages",
    {
      method: "POST",
      body: JSON.stringify({
        destinataireId,
        contenu,
      }),
    },
    token
  );
}
// Récupérer les messages reçus
export async function obtenirMessagesRecus(token) {
  return requeteAPI(
    "/enseignant/messages/recus",
    { method: "GET" },
    token
  );
}

// Récupérer les messages envoyés
export async function obtenirMessagesEnvoyes(token) {
  return requeteAPI(
    "/enseignant/messages/envoyes",
    { method: "GET" },
    token
  );
}
// Marquer un message comme lu
export async function marquerMessageLu(messageId, token) {
  return requeteAPI(
    `/enseignant/messages/${messageId}/lire`,
    { method: "PUT" },
    token
  );
}

// Publier une note : elle devient visible par l'élève et l'administration
export async function publierNote(classeId, noteId, token) {
  return requeteAPI(
    `/enseignant/classes/${classeId}/notes/${noteId}/publier`,
    { method: "PUT" },
    token
  );
}

// Emploi du temps complet d'une classe
export async function obtenirEmploiDuTemps(classeId, token) {
  return requeteAPI(
    `/enseignant/classes/${classeId}/emploi-du-temps`,
    { method: "GET" },
    token
  );
}
