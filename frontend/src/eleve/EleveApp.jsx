import { useEffect, useState } from 'react';
import {
  FaCalendarAlt,
  FaFileSignature,
  FaGraduationCap,
  FaHome,
  FaMedal,
  FaSignOutAlt,
  FaUser,
  FaUserClock,
} from 'react-icons/fa';
import { getProfil, useChargement } from './api';
import './eleve.css';
import { Donnees } from './Etats';
import Absences from './pages/Absences';
import Autorisations from './pages/Autorisations';
import Agenda from './pages/Agenda';
import Dashboard from './pages/Dashboard';
import Notes from './pages/Notes';
import Profil from './pages/Profil';

const PAGES = [
  { id: 'accueil', libelle: 'Tableau de bord', court: 'Accueil', icone: FaHome, titre: 'Tableau de bord' },
  { id: 'notes', libelle: 'Notes et moyennes', court: 'Notes', icone: FaMedal, titre: 'Notes et moyennes' },
  { id: 'agenda', libelle: 'Agenda et devoirs', court: 'Agenda', icone: FaCalendarAlt, titre: 'Agenda et devoirs' },
  { id: 'absences', libelle: 'Absences et vie scolaire', court: 'Vie scolaire', icone: FaUserClock, titre: 'Absences et vie scolaire' },
  { id: 'autorisations', libelle: 'Autorisations', court: 'Autorisations', icone: FaFileSignature, titre: 'Autorisations et sorties' },
  { id: 'profil', libelle: 'Mon profil', court: 'Profil', icone: FaUser, titre: 'Mon profil', menuBas: false },
];

const pageDepuisHash = () => {
  const id = window.location.hash.replace('#', '');
  return PAGES.some((p) => p.id === id) ? id : 'accueil';
};

// Espace élève, à afficher quand le rôle connecté est « eleve » : <EleveApp onLogout={deconnexion} />
// Le jeton et le retour à la connexion sur 401 sont gérés par le client API partagé (src/api.js).
// Le CSS est importé ici et entièrement isolé (classes « ev- »).
export default function EleveApp({ onLogout }) {
  const [page, setPage] = useState(pageDepuisHash);
  const profil = useChargement(getProfil);

  useEffect(() => {
    const surHash = () => setPage(pageDepuisHash());
    window.addEventListener('hashchange', surHash);
    return () => window.removeEventListener('hashchange', surHash);
  }, []);

  const allerA = (id) => {
    window.location.hash = id;
    setPage(id);
    window.scrollTo({ top: 0 });
  };

  const courante = PAGES.find((p) => p.id === page);

  return (
    <div className="ev-racine ev-eleve-app">
      <aside className="ev-menu">
        <div className="ev-marque">
          <span className="ev-marque-logo" aria-hidden="true">
            <FaGraduationCap />
          </span>
          <div>
            <p className="ev-marque-nom">ÉduConnect</p>
            <p className="ev-marque-sous">Espace élève</p>
          </div>
        </div>

        {profil.donnees && (
          <button type="button" className="ev-profil-carte" aria-label="Voir mon profil" onClick={() => allerA('profil')}>
            <span className="ev-avatar" aria-hidden="true">
              {profil.donnees.prenom.charAt(0)}
              {profil.donnees.nom.charAt(0)}
            </span>
            <span>
              <span className="ev-profil-nom">
                {profil.donnees.prenom} {profil.donnees.nom}
              </span>
              {profil.donnees.classe && <span className="ev-profil-classe">Classe {profil.donnees.classe.nom}</span>}
            </span>
          </button>
        )}

        <nav aria-label="Navigation principale">
          {PAGES.map((p) => (
            <button
              key={p.id}
              type="button"
              className={`ev-nav-item${p.id === page ? ' ev-actif' : ''}${p.menuBas === false ? ' ev-hors-menu-bas' : ''}`}
              aria-current={p.id === page ? 'page' : undefined}
              onClick={() => allerA(p.id)}
            >
              <p.icone aria-hidden="true" />
              <span className="ev-nav-long">{p.libelle}</span>
              <span className="ev-nav-court">{p.court}</span>
            </button>
          ))}
        </nav>

        <button type="button" className="ev-nav-item ev-deconnexion" onClick={onLogout}>
          <FaSignOutAlt aria-hidden="true" />
          <span>Déconnexion</span>
        </button>
      </aside>

      <main className="ev-contenu">
        <header className="ev-contenu-entete">
          <div>
            <h1>{courante.titre}</h1>
            {profil.donnees?.classe && (
              <p className="ev-contenu-sous">
                Classe {profil.donnees.classe.nom}, année scolaire {profil.donnees.classe.annee_scolaire}
              </p>
            )}
          </div>
          <div className="ev-entete-actions">
            <button type="button" className="ev-btn-icone ev-entete-profil" aria-label="Mon profil" onClick={() => allerA('profil')}>
              <FaUser aria-hidden="true" />
            </button>
            <button type="button" className="ev-btn ev-btn-secondaire ev-entete-deconnexion" onClick={onLogout}>
              Déconnexion
            </button>
          </div>
        </header>

        <Donnees requete={profil}>
          {(p) => (
            <>
              {page === 'accueil' && <Dashboard profil={p} allerA={allerA} />}
              {page === 'notes' && <Notes />}
              {page === 'agenda' && <Agenda />}
              {page === 'absences' && <Absences />}
              {page === 'autorisations' && <Autorisations />}
              {page === 'profil' && <Profil />}
            </>
          )}
        </Donnees>
      </main>
    </div>
  );
}
