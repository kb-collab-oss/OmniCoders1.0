import { useEffect, useState } from "react";
import { obtenirEmploiDuTemps } from "../services/api";
import Banniere from "./Banniere";

const JOURS = ["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"];
// La semaine scolaire commence le dimanche
const ORDRE = ["dimanche", ...JOURS.slice(0, 6)];

function EmploiDuTemps({ classe, token }) {
  const [creneaux, setCreneaux] = useState([]);
  const [chargement, setChargement] = useState(true);
  const [erreur, setErreur] = useState("");

  useEffect(() => {
    let annule = false;
    setChargement(true);
    setErreur("");
    obtenirEmploiDuTemps(classe.id, token)
      .then((r) => !annule && setCreneaux(r.emploiDuTemps || []))
      .catch((e) => !annule && setErreur(e.message))
      .finally(() => !annule && setChargement(false));
    return () => {
      annule = true;
    };
  }, [classe.id, token]);

  return (
    <section>
      <Banniere
        titre={`Emploi du temps · ${classe.nom}`}
        texte="Créneaux définis par l'administration."
      />
      <div className="carte-chevauche" style={{ padding: 24 }}>
        {chargement && <p>Chargement...</p>}
        {erreur && <span className="erreur">{erreur}</span>}
        {!chargement && !erreur && creneaux.length === 0 && (
          <p>Aucun créneau n'est encore défini pour cette classe.</p>
        )}
        {ORDRE.filter((j) => creneaux.some((c) => c.jour === j)).map((jour) => (
          <div key={jour}>
            <h3 style={{ textTransform: "capitalize" }}>{jour}</h3>
            {creneaux
              .filter((c) => c.jour === jour)
              .map((c) => (
                <div className="devoir-item" key={c.id}>
                  <div className="devoir-haut">
                    <strong>
                      {c.debut} - {c.fin} · {c.matiere}
                    </strong>
                    {c.salle && <span className="badge info">Salle {c.salle}</span>}
                  </div>
                  <small>{c.enseignant}</small>
                </div>
              ))}
          </div>
        ))}
      </div>
    </section>
  );
}

export default EmploiDuTemps;
