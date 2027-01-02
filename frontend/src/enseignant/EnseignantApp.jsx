
import { useState, useEffect, useRef } from "react";
import Classes from "../components/Classes";
import Sidebar from "../components/sidebar";
import Notes from "../components/notes";
import Absences from "../components/absences";
import Devoirs from "../components/devoirs";
import Chat from "../components/chat";
import EmploiDuTemps from "../components/emploiDuTemps";
import Toast from "../components/Toast";
import {
  obtenirProfil,
  obtenirContactsChat,
  obtenirMessagesRecus,
  obtenirMessagesEnvoyes,
  envoyerMessageChat,
  marquerMessageLu,
} from "../services/api";

import "../App.css";

function EnseignantApp({ user, onLogout }) {
  // La connexion est déjà faite par l'écran Login commun
  const [session, setSession] = useState({ token: user.token, enseignant: null });
  const [verificationEnCours, setVerificationEnCours] = useState(true);

  const [classe, setClasse] = useState(() => {
  try {
    const classeSauvegardee = sessionStorage.getItem("eduspace_classe");

    return classeSauvegardee
      ? JSON.parse(classeSauvegardee)
      : null;
  } catch {
    sessionStorage.removeItem("eduspace_classe");
    return null;
  }
});
  const [page, setPage] = useState(() => {
  return sessionStorage.getItem("eduspace_page") || "notes";
});
// Sauvegarder la dernière page ouverte
useEffect(() => {
  sessionStorage.setItem("eduspace_page", page);
}, [page]);

  const [contacts, setContacts] = useState([]);
const [messages, setMessages] = useState({});
const [nonLus, setNonLus] = useState({});
const [contactActif, setContactActif] = useState(null);
const [toast, setToast] = useState(null);

  const enseignant = session?.enseignant;
  // Charger les contacts autorisés de la messagerie
useEffect(() => {
  const chargerContacts = async () => {
    try {
      const resultat = await obtenirContactsChat(session.token);
      const liste = resultat.contacts || [];

      setContacts(liste);

      if (liste.length > 0) {
        setContactActif((actuel) => actuel || liste[0].utilisateur_id);
      }
    } catch (erreur) {
      console.error("Erreur chargement contacts :", erreur);
    }
  };

  if (session?.token) {
    chargerContacts();
  } else {
    setContacts([]);
    setContactActif(null);
  }
}, [session?.token]);
// Charger les messages reçus et envoyés depuis le backend
useEffect(() => {
  const chargerMessages = async () => {
    try {
      const [resultatRecus, resultatEnvoyes] = await Promise.all([
        obtenirMessagesRecus(session.token),
        obtenirMessagesEnvoyes(session.token),
      ]);

      const recus = resultatRecus.messages || [];
      const envoyes = resultatEnvoyes.messages || [];

      const conversations = {};

      const ajouterMessage = (contactId, message) => {
        if (!conversations[contactId]) {
          conversations[contactId] = [];
        }

        conversations[contactId].push(message);
      };

      recus.forEach((m) => {
        ajouterMessage(m.expediteur_id, {
          id: m.id,
          de: "autre",
          texte: m.contenu,
          heure: new Date(m.date_envoi).toLocaleTimeString("fr-FR", {
            hour: "2-digit",
            minute: "2-digit",
          }),
          date: new Date(m.date_envoi),
          lu: m.lu,
        });
      });

      envoyes.forEach((m) => {
        ajouterMessage(m.destinataire_id, {
          id: m.id,
          de: "moi",
          texte: m.contenu,
          heure: new Date(m.date_envoi).toLocaleTimeString("fr-FR", {
            hour: "2-digit",
            minute: "2-digit",
          }),
          date: new Date(m.date_envoi),
        });
      });

      Object.keys(conversations).forEach((id) => {
        conversations[id].sort((a, b) => a.date - b.date);
      });

      const compteurs = {};

      recus.forEach((m) => {
        if (!m.lu) {
          compteurs[m.expediteur_id] =
            (compteurs[m.expediteur_id] || 0) + 1;
        }
      });

      setMessages(conversations);
      setNonLus(compteurs);
    } catch (erreur) {
      console.error("Erreur chargement des messages :", erreur);
    }
  };

  if (session?.token) {
    chargerMessages();
  }
}, [session?.token]);
  // Sauvegarder la classe sélectionnée
useEffect(() => {
  if (classe) {
    sessionStorage.setItem(
      "eduspace_classe",
      JSON.stringify(classe)
    );
  } else {
    sessionStorage.removeItem("eduspace_classe");
  }
}, [classe]);
  // Vérifier le token et récupérer le profil depuis le backend
useEffect(() => {
  obtenirProfil(user.token)
    .then((profil) => {
      setSession({ token: user.token, enseignant: profil.enseignant });
      setVerificationEnCours(false);
    })
    .catch((erreur) => {
      console.error("Session invalide :", erreur);
      onLogout();
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
}, [user.token]);

  // Garde la page et la conversation ouvertes
  const vue = useRef({ page, contactActif });

  useEffect(() => {
    vue.current = { page, contactActif };
  }, [page, contactActif]);

  // Envoyer un message réellement enregistré dans PostgreSQL

 // Marquer les messages reçus comme lus
  const envoyer = async (contactId, texte) => {
  try {
    const resultat = await envoyerMessageChat(
      Number(contactId),
      texte,
      session.token
    );
    const messageEnvoye = resultat.messageEnvoye;

    setMessages((anciens) => ({
      ...anciens,
      [contactId]: [
        ...(anciens[contactId] || []),
        {
          id: messageEnvoye.id,
          de: "moi",
          texte: messageEnvoye.contenu,
          heure: new Date(messageEnvoye.date_envoi).toLocaleTimeString(
            "fr-FR",
            { hour: "2-digit", minute: "2-digit" }
          ),
          date: new Date(messageEnvoye.date_envoi),
        },
      ],
    }));
  } catch (erreur) {
    console.error("Erreur lors de l'envoi du message :", erreur);
    alert("Impossible d'envoyer le message.");
  }
};
useEffect(() => {
  if (page !== "chat" || !contactActif || !session?.token) {
    return;
  }

  const conversation = messages[contactActif] || [];

  const messagesNonLus = conversation.filter(
    (m) => m.de === "autre" && !m.lu
  );

  if (messagesNonLus.length === 0) return;

  const marquerCommeLus = async () => {
    try {
      await Promise.all(
        messagesNonLus.map((m) =>
          marquerMessageLu(m.id, session.token)
        )
      );

      setMessages((anciens) => ({
        ...anciens,
        [contactActif]: (anciens[contactActif] || []).map((m) =>
          m.de === "autre" ? { ...m, lu: true } : m
        ),
      }));

      setNonLus((anciens) => ({
        ...anciens,
        [contactActif]: 0,
      }));
    } catch (erreur) {
      console.error("Erreur lors du marquage comme lu :", erreur);
    }
  };

  marquerCommeLus();
}, [page, contactActif, session?.token, messages]);

  // Déconnexion
  const deconnexion = () => {
    sessionStorage.removeItem("eduspace_classe");
    sessionStorage.removeItem("eduspace_page");
    onLogout();
  };

  if (verificationEnCours) {
  return <p>Vérification de votre session...</p>;
}

  if (!classe) {
    return (
      <Classes
        token={session.token}
        choisir={setClasse}
        deconnexion={deconnexion}
      />
    );
  }

  const totalNonLus = Object.values(nonLus).reduce(
    (a, b) => a + b,
    0
  );

  const ouvrirDepuisToast = (contact) => {
    setContactActif(contact);
    setPage("chat");
    setToast(null);
  };

  const pages = {
    notes: (
  <Notes
    classe={classe}
    enseignant={enseignant}
    token={session.token}
  />
),
    absences: (
  <Absences
    classe={classe}
    enseignant={enseignant}
    token={session.token}
  />
),
devoirs: (
  <Devoirs
    classe={classe}
    enseignant={enseignant}
    token={session.token}
  />
),
    edt: <EmploiDuTemps classe={classe} token={session.token} />,
    chat: (
      <Chat
        classe={classe}
        contacts={contacts}
        messages={messages}
        nonLus={nonLus}
        contactActif={contactActif}
        setContactActif={setContactActif}
        envoyer={envoyer}
      />
    ),
  };

  return (
    <div className="layout">
      <Sidebar
        page={page}
        setPage={setPage}
        classe={classe}
        enseignant={enseignant}
        nbNonLus={totalNonLus}
        changerClasse={() => {
          setClasse(null);
          setPage("notes");
        }}
        deconnexion={deconnexion}
      />

      <main className="contenu">{pages[page]}</main>

      <Toast
        toast={toast}
        ouvrir={ouvrirDepuisToast}
        fermer={() => setToast(null)}
      />
    </div>
  );
}

export default EnseignantApp;
