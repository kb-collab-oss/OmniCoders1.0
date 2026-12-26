
import { useEffect, useState } from "react";
import { GraduationCap, Users, ArrowRight } from "lucide-react";
import { obtenirClasses, obtenirEleves } from "../services/api";

// "3ème A" -> "3A"
const abrege = (nom) =>
  nom.replace(/(\d)\S*\s+(\w)/, "$1$2").toUpperCase();

function Classes({ choisir, deconnexion, token }) {
  const [classes, setClasses] = useState([]);
  const [chargement, setChargement] = useState(true);
  const [erreur, setErreur] = useState("");

  useEffect(() => {
    async function chargerClasses() {
      try {
        setChargement(true);
        setErreur("");

        // Récupérer les classes depuis le backend
        const donnees = await obtenirClasses(token);

        // Regrouper les matières par classe
        const groupes = {};

        donnees.classes.forEach((c) => {
          if (!groupes[c.classe_id]) {
            groupes[c.classe_id] = {
              id: c.classe_id,
              nom: c.classe,
              niveau: c.niveau,
              annee_scolaire: c.annee_scolaire,
              matieres: [],
              matieresDetails: [],
              eleves: [],
              elevesDetails: [],
            };
          }

          const classe = groupes[c.classe_id];

          // Conserver les noms des matières
          if (!classe.matieres.includes(c.matiere)) {
            classe.matieres.push(c.matiere);
          }

          // Conserver les identifiants et coefficients des matières
          if (
            !classe.matieresDetails.some(
              (m) => m.id === c.matiere_id
            )
          ) {
            classe.matieresDetails.push({
              id: c.matiere_id,
              nom: c.matiere,
              coefficient: c.coefficient,
            });
          }
        });

        const classesGroupees = Object.values(groupes);

        // Récupérer les élèves de chaque classe
        const classesAvecEleves = await Promise.all(
          classesGroupees.map(async (classe) => {
            const resultat = await obtenirEleves(classe.id, token);

            return {
              ...classe,

              // Conserver le format utilisé par les anciennes pages
              eleves: resultat.eleves.map(
                (e) => `${e.prenom} ${e.nom}`
              ),

              // Conserver les données complètes pour les notes
              elevesDetails: resultat.eleves.map((e) => ({
                id: e.eleve_id,
                nom: e.nom,
                prenom: e.prenom,
                matricule: e.matricule,
              })),
            };
          })
        );

        setClasses(classesAvecEleves);
      } catch (error) {
        setErreur(error.message);
      } finally {
        setChargement(false);
      }
    }

    if (token) {
      chargerClasses();
    }
  }, [token]);

  return (
    <div className="choix-page">
      <div className="choix-haut">
        <span className="ban-cercle b1"></span>
        <span className="ban-cercle b2"></span>

        <div className="choix-barre">
          <div className="choix-logo">
            <span className="logo-boite">
              <GraduationCap size={26} />
            </span>
            EduSpace
          </div>

          <button className="choix-deco" onClick={deconnexion}>
            Se déconnecter
          </button>
        </div>

        <h1>Choisissez une classe</h1>
        <p>
          Sélectionnez la classe pour gérer ses notes, absences et devoirs.
        </p>
      </div>

      <div className="choix-grille">
        {chargement && <p>Chargement des classes...</p>}

        {erreur && <p className="erreur">{erreur}</p>}

        {!chargement && !erreur && classes.length === 0 && (
          <p>Aucune classe ne vous est affectée pour le moment.</p>
        )}

        {!chargement &&
          classes.map((c) => (
            <div className="classe-carte" key={c.id}>
              <div className="classe-carte-haut">
                <span className="classe-badge">{abrege(c.nom)}</span>

                <span className="classe-eleves">
                  <Users size={20} />
                  {c.eleves.length} élèves
                </span>
              </div>

              <h2>{c.nom}</h2>

              <div className="classe-tags">
                <span>Notes</span>
                <span>Absences</span>
                <span>Devoirs</span>
              </div>

              <button
                className="btn-degrade classe-ouvrir"
                onClick={() => choisir(c)}
              >
                Ouvrir la classe <ArrowRight size={20} />
              </button>
            </div>
          ))}
      </div>
    </div>
  );
}

export default Classes;
