import {
  FaFileAlt,
  FaClock,
  FaCommentAlt,
  FaCalendarAlt,
  FaSignOutAlt,
  FaUser,
  FaShieldAlt,
  FaBook,
} from 'react-icons/fa';

export default function Landing({ onLoginClick, onRegisterClick }) {
  return (
    <div className="landing-root">
      {/* ============ NAVBAR ============ */}
      <header className="landing-navbar">
        <div className="landing-container landing-nav-inner">
          <a href="#top" className="landing-logo">
            <span className="landing-logo-icon"><FaBook size={16} /></span>
            <span>Carnet</span>
          </a>
          <div className="landing-nav-actions">
            <button type="button" className="landing-nav-link" onClick={onLoginClick}>
              Connexion
            </button>
            <button type="button" className="landing-nav-btn" onClick={onRegisterClick}>
              Créer un compte
            </button>
          </div>
        </div>
      </header>

      {/* ============ HERO ============ */}
      <section className="landing-hero">
        <div className="landing-container landing-hero-grid">
          <div className="landing-hero-text">
            <h1>Le carnet de correspondance, sans le papier égaré.</h1>
            <p>
              Notes, absences, messages, devoirs et autorisations de sortie :
              tout ce que l'école doit transmettre aux familles, lisible sur un
              téléphone comme sur un ordinateur.
            </p>
          </div>

          {/* Illustration carnet */}
          <div className="landing-hero-art">
            <svg viewBox="0 0 460 420" width="100%" height="auto" aria-hidden="true">
              {/* Carte bleue derrière */}
              <rect x="80" y="60" width="320" height="340" rx="14" fill="#1d4ed8" transform="rotate(8 240 230)" />
              {/* Feuille principale */}
              <g transform="rotate(-4 230 210)">
                <rect x="90" y="40" width="290" height="350" rx="10" fill="#ffffff" />
                {/* Lignes bleues */}
                {Array.from({ length: 12 }).map((_, i) => (
                  <line key={i} x1="115" y1={95 + i * 24} x2="355" y2={95 + i * 24} stroke="#e2e8f0" strokeWidth="2" />
                ))}
                {/* Marge rouge */}
                <line x1="125" y1="70" x2="125" y2="370" stroke="#fca5a5" strokeWidth="1.5" />
                {/* Marque-page jaune */}
                <polygon points="310,40 345,40 345,125 327,108 310,125" fill="#facc15" />
                {/* Titre sombre */}
                <rect x="145" y="80" width="130" height="22" rx="11" fill="#0f172a" />
                {/* Barre jaune */}
                <rect x="145" y="122" width="170" height="12" rx="6" fill="#fde047" />
                {/* Lignes grises */}
                <rect x="145" y="155" width="150" height="8" rx="4" fill="#94a3b8" />
                <rect x="145" y="175" width="160" height="8" rx="4" fill="#94a3b8" />
                <rect x="145" y="195" width="120" height="8" rx="4" fill="#cbd5e1" />
                <rect x="145" y="240" width="80" height="8" rx="4" fill="#94a3b8" />
                <rect x="145" y="260" width="95" height="8" rx="4" fill="#94a3b8" />
                {/* Cercle rouge + coche */}
                <ellipse cx="285" cy="255" rx="46" ry="38" fill="none" stroke="#dc2626" strokeWidth="4" />
                <polyline points="262,258 280,275 310,235" fill="none" stroke="#dc2626" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
                {/* Signature bleue */}
                <path d="M145,330 Q160,312 175,330 T205,330 T235,330" fill="none" stroke="#1d4ed8" strokeWidth="4" strokeLinecap="round" />
              </g>
              {/* Crayon jaune */}
              <g transform="rotate(-38 295 390)">
                <rect x="230" y="375" width="140" height="18" rx="4" fill="#facc15" />
                <polygon points="370,375 398,384 370,393" fill="#fef3c7" />
                <polygon points="388,380 398,384 388,388" fill="#1e293b" />
                <rect x="218" y="375" width="16" height="18" rx="3" fill="#f472b6" />
              </g>
            </svg>
          </div>
        </div>
      </section>

      {/* ============ SECTION FONCTIONNALITÉS ============ */}
      <section className="landing-features">
        <div className="landing-container">
          <h2>Tout ce que contient le carnet</h2>

          <div className="landing-features-grid">
            <FeatureItem
              icon={<FaFileAlt />}
              title="Notes et bulletins"
              desc="Les notes par matière, les appréciations et les moyennes, puis le bulletin en PDF."
            />
            <FeatureItem
              icon={<FaClock />}
              title="Absences et retards"
              desc="L'enseignant les saisit, le parent les justifie en ligne et reçoit une alerte."
            />
            <FeatureItem
              icon={<FaCommentAlt />}
              title="Messagerie"
              desc="Messages et circulaires entre l'école et les familles, avec accusé de lecture."
            />
            <FeatureItem
              icon={<FaCalendarAlt />}
              title="Emploi du temps et devoirs"
              desc="Le planning de la semaine et le cahier de textes, publiés par les enseignants."
            />
            <FeatureItem
              icon={<FaSignOutAlt />}
              title="Autorisations et sorties"
              desc="Les autorisations de sortie se signent directement en ligne par les parents."
            />
            <FeatureItem
              icon={<FaUser />}
              title="Vie scolaire"
              desc="Incidents, sanctions et récompenses suivis avec transparence."
            />
          </div>
        </div>
      </section>

      {/* ============ SECTION RÔLES ============ */}
      <section className="landing-roles">
        <div className="landing-container">
          <h2>Un espace pour chacun</h2>

          <div className="landing-roles-grid">
            <RoleCard
              borderColor="#2563eb"
              title="Élèves"
              desc="Consultent leurs notes, leurs devoirs et leur emploi du temps."
            />
            <RoleCard
              borderColor="#facc15"
              title="Parents"
              desc="Suivent un ou plusieurs enfants, justifient les absences, échangent avec l'école et signent."
            />
            <RoleCard
              borderColor="#ef4444"
              title="Enseignants"
              desc="Saisissent notes, absences et devoirs pour leurs classes."
            />
            <RoleCard
              borderColor="#10b981"
              title="Administration"
              desc="Gère l'établissement et suit les statistiques."
            />
          </div>
        </div>
      </section>

      {/* ============ BANNIÈRE PROTECTION ============ */}
      <section className="landing-privacy">
        <div className="landing-container landing-privacy-inner">
          <div className="landing-privacy-icon">
            <FaShieldAlt size={22} />
          </div>
          <div>
            <h3>Des données d'élèves protégées</h3>
            <p>
              Chaque personne ne voit que ce qui la concerne : un parent n'accède
              qu'aux informations de ses propres enfants. Les accès sont journalisés,
              car il s'agit de données de mineurs.
            </p>
          </div>
        </div>
      </section>

      {/* ============ FOOTER ============ */}
      <footer className="landing-footer">
        <div className="landing-container landing-footer-grid">
          <div className="landing-footer-brand">
            <span className="landing-logo-icon"><FaBook size={14} /></span>
            <span>Carnet</span>
          </div>
          <div>
            <h4>Pour chacun</h4>
          </div>
          <div>
            <h4>Accès</h4>
          </div>
          <div>
            <h4>Le projet</h4>
          </div>
        </div>
      </footer>
    </div>
  );
}

function FeatureItem({ icon, title, desc }) {
  return (
    <div className="landing-feature-item">
      <div className="landing-feature-icon">{icon}</div>
      <div>
        <h3>{title}</h3>
        <p>{desc}</p>
      </div>
    </div>
  );
}

function RoleCard({ borderColor, title, desc }) {
  return (
    <div className="landing-role-card" style={{ borderTopColor: borderColor }}>
      <h3>{title}</h3>
      <p>{desc}</p>
    </div>
  );
}