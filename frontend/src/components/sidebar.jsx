
import {
  GraduationCap,
  PenLine,
  SquareCheckBig,
  BookOpen,
  MessageSquare,
  CalendarDays,
} from "lucide-react";

const menu = [
  { id: "notes", label: "Saisie de notes", icon: PenLine },
  { id: "absences", label: "Absences", icon: SquareCheckBig },
  { id: "devoirs", label: "Devoirs", icon: BookOpen },
  { id: "edt", label: "Emploi du temps", icon: CalendarDays },
  { id: "chat", label: "Messagerie", icon: MessageSquare },
];

function Sidebar({
  page,
  setPage,
  classe,
  enseignant,
  nbNonLus,
  changerClasse,
  deconnexion,
}) {
  const matieres = classe?.matieres || [];

  const prenom = enseignant?.prenom || "";
  const nom = enseignant?.nom || "";

  return (
    <aside className="sidebar">
      <div className="logo">
        <span className="logo-boite">
          <GraduationCap size={26} />
        </span>
        EduSpace
      </div>

      <div className="classe-active">
        <small>Classe sélectionnée</small>
        <strong>{classe?.nom}</strong>

        <button className="lien" onClick={changerClasse}>
          Changer de classe
        </button>
      </div>

      <nav>
        {menu.map((item) => {
          const Icone = item.icon;

          return (
            <button
              key={item.id}
              className={page === item.id ? "menu-btn actif" : "menu-btn"}
              onClick={() => setPage(item.id)}
            >
              <Icone size={22} strokeWidth={1.8} />

              <span>{item.label}</span>

              {item.id === "chat" && nbNonLus > 0 && (
                <span className="pastille">
                  {nbNonLus > 9 ? "9+" : nbNonLus}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="profil">
        <div className="avatar">
          {prenom.charAt(0)}
          {nom.charAt(0)}
        </div>

        <div>
          <strong>
            {prenom} {nom}
          </strong>

          <small>
            {matieres.length > 0
              ? matieres.join(" · ")
              : "Enseignant"}
          </small>

          <button className="lien" onClick={deconnexion}>
            Déconnexion
          </button>
        </div>
      </div>
    </aside>
  );
}

export default Sidebar;
