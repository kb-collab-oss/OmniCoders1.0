import { useState } from 'react';
import { Toaster } from 'react-hot-toast';
import Landing from './components/Landing';
import Login from './components/Login';
import SuperAdminDashboard from './components/SuperAdminDashboard';
import RequestAccount from './components/RequestAccount';
import EleveApp from './eleve/EleveApp';

export default function App() {
  const [user, setUser] = useState(() => {
    const token = localStorage.getItem('token');
    const role = localStorage.getItem('role');
    if (!token || !role) return null;
    return {
      token,
      role,
      email: localStorage.getItem('email'),
      nom: localStorage.getItem('nom'),
      prenom: localStorage.getItem('prenom'),
      etablissement_id: localStorage.getItem('etablissement_id'),
    };
  });

const reponsesSimulees = [
  "Bonjour monsieur, j'ai une question sur l'exercice.",
  "Est-ce que le cours de demain est maintenu ?",
  "Merci pour le devoir !",
  "Pouvez-vous m'envoyer la correction ?",
];

function App() {
  // Session complète : token JWT + profil enseignant
  const [session, setSession] = useState(() => {
  try {
    const sessionSauvegardee = sessionStorage.getItem("eduspace_session");

    return sessionSauvegardee
      ? JSON.parse(sessionSauvegardee)
      : null;
  } catch {
    sessionStorage.removeItem("eduspace_session");
    return null;
  }
});
const [verificationEnCours, setVerificationEnCours] = useState(
  () => Boolean(session)
);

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

  return (
    <>
      <Toaster position="top-right" reverseOrder={false} />

      {user ? (
        user.role === 'super_admin' ? (
          <SuperAdminDashboard onLogout={handleLogout} />
        ) : user.role === 'eleve' ? (
          <EleveApp onLogout={handleLogout} />
        ) : (
          <div style={{ padding: '50px', textAlign: 'center' }}>
            <h1>Rôle non pris en charge.</h1>
            <p style={{ color: '#64748b', marginTop: '8px' }}>
              Rôle détecté : <strong>{user.role}</strong>
            </p>
            <button
              onClick={handleLogout}
              className="btn btn-primary"
              style={{ marginTop: '20px', justifyContent: 'center' }}
            >
              Se déconnecter
            </button>
          </div>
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
    setClasse(null);
    setSession(null);
    setPage("notes");
    setNonLus({});
    setToast(null);
  };

  if (verificationEnCours) {
  return <p>Vérification de votre session...</p>;
}

if (!session) {
  return <Connexion choisir={setSession} />;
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

export default App;
