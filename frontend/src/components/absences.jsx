
import { useEffect, useState } from "react";
import Banniere from "./Banniere";
import { images } from "../images";
import {
  obtenirAbsences,
  ajouterAbsence,
} from "../services/api";

function Absences({ classe, token }) {
  const eleves = classe.elevesDetails || [];

  const [statuts, setStatuts] = useState({});
  const [motifs, setMotifs] = useState({});
  const [creneau, setCreneau] = useState("");
  const [dateAbsence, setDateAbsence] = useState(
    new Date().toLocaleDateString("en-CA")
  );
  const [absences, setAbsences] = useState([]);
  const [chargement, setChargement] = useState(true);
  const [enregistrement, setEnregistrement] = useState(false);
  const [message, setMessage] = useState("");
  const [erreur, setErreur] = useState("");

  async function chargerAbsences() {
    try {
      setChargement(true);
      setErreur("");

      const resultat = await obtenirAbsences(classe.id, token);
      setAbsences(resultat.absences || []);
    } catch (error) {
      setErreur(error.message);
    } finally {
      setChargement(false);
    }
  }

  useEffect(() => {
    if (token && classe.id) {
      chargerAbsences();
    }
  }, [classe.id, token]);

  const choisir = (eleveId, statut) => {
    setStatuts((anciens) => ({
      ...anciens,
      [eleveId]: statut,
    }));
  };

  const nbAbsents = eleves.filter(
    (e) => statuts[e.id] === "absent"
  ).length;

  const nbPresents = eleves.length - nbAbsents;

  async function enregistrer() {
    const absents = eleves.filter(
      (e) => statuts[e.id] === "absent"
    );

    if (!dateAbsence) {
      setErreur("Veuillez choisir une date.");
      return;
    }

    if (!creneau.trim()) {
      setErreur("Veuillez saisir le créneau.");
      return;
    }

    try {
      setEnregistrement(true);
      setErreur("");
      setMessage("");

      for (const eleve of absents) {
        await ajouterAbsence(classe.id, {
          eleveId: eleve.id,
          dateAbsence,
          creneau,
          type: "absence",
          motif: motifs[eleve.id] || "",
        }, token);
      }

      await chargerAbsences();

      setMessage(
        absents.length === 0
          ? "Appel enregistré : tous les élèves sont présents."
          : `${absents.length} absence(s) enregistrée(s) avec succès.`
      );

      setStatuts({});
      setMotifs({});
      setCreneau("");
    } catch (error) {
      setErreur(error.message);
    } finally {
      setEnregistrement(false);
    }
  }

  return (
  <section>
    <Banniere
      titre={`Absences · ${classe.nom}`}
      texte="Faites l'appel de la classe."
      image={images.absences}
    />

    <div className="absences-disposition">
      <div className="carte absences-liste">

        <div className="resume">
          <span className="badge present">
            {nbPresents} présent(s)
          </span>
          <span className="badge absent">
            {nbAbsents} absent(s)
          </span>
        </div>

        <label>
          Date de l'appel
          <input
            className="champ"
            type="date"
            value={dateAbsence}
            onChange={(e) => setDateAbsence(e.target.value)}
          />
        </label>

        <label>
  Créneau
  <select
    className="champ"
    value={creneau}
    onChange={(e) => setCreneau(e.target.value)}
  >
    <option value="">Sélectionner un créneau</option>
    <option value="08:00 - 09:00">08h00 – 09h00</option>
    <option value="09:00 - 10:00">09h00 – 10h00</option>
    <option value="10:15 - 11:15">10h15 – 11h15</option>
    <option value="11:15 - 12:00">11h15 – 12h00</option>
    <option value="13:00 - 14:00">13h00 – 14h00</option>
    <option value="14:00 - 15:00">14h00 – 15h00</option>
    <option value="15:00 - 16:00">15h00 – 16h00</option>
    <option value="16:00 - 17:00">16h00 – 17h00</option>
  </select>
</label>

        {eleves.map((eleve) => (
          <div className="ligne" key={eleve.id}>
            <span>
              {eleve.prenom} {eleve.nom}
            </span>

            <div className="choix">
              <label
                className={
                  statuts[eleve.id] === "present"
                    ? "case present actif"
                    : "case present"
                }
              >
                <input
                  type="radio"
                  name={`eleve-${eleve.id}`}
                  checked={statuts[eleve.id] === "present"}
                  onChange={() => choisir(eleve.id, "present")}
                />
                Présent
              </label>

              <label
                className={
                  statuts[eleve.id] === "absent"
                    ? "case absent actif"
                    : "case absent"
                }
              >
                <input
                  type="radio"
                  name={`eleve-${eleve.id}`}
                  checked={statuts[eleve.id] === "absent"}
                  onChange={() => choisir(eleve.id, "absent")}
                />
                Absent
              </label>
            </div>

            {statuts[eleve.id] === "absent" && (
              <input
                className="champ"
                placeholder="Motif (facultatif)"
                value={motifs[eleve.id] || ""}
                onChange={(e) =>
                  setMotifs((anciens) => ({
                    ...anciens,
                    [eleve.id]: e.target.value,
                  }))
                }
              />
            )}
          </div>
        ))}

        <button
          className="btn"
          onClick={enregistrer}
          disabled={enregistrement || chargement}
        >
          {enregistrement ? "Enregistrement..." : "Enregistrer l'appel"}
        </button>

        {message && <p className="succes">{message}</p>}
        {erreur && <p className="erreur">{erreur}</p>}
      </div>

            <div className="carte absences-historique">
        <h3>Historique des absences</h3>

        {chargement && <p>Chargement...</p>}

        {!chargement && absences.length === 0 && (
          <p>Aucune absence enregistrée.</p>
        )}

        {absences.map((absence) => (
          <div className="ligne" key={absence.absence_id}>
            <span>
              <strong>
                {absence.prenom_eleve} {absence.nom_eleve}
              </strong>
              {" — "}
              {absence.motif || "Non précisé"}
            </span>

            <span className="badge absent">
              {absence.type} · {String(absence.date_absence).slice(0, 10)} · {absence.creneau}
            </span>
          </div>
        ))}
      </div>
    </div>
  </section>
);
}

export default Absences;
