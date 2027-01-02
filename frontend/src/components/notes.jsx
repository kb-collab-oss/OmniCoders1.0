import { useEffect, useState } from "react";
import {
  obtenirPeriodes,
  obtenirNotes,
  ajouterNote,
  modifierNote,
  publierNote,
} from "../services/api";
import Banniere from "./Banniere";
import Avatar from "./Avatar";

function Notes({ classe, enseignant, token }) {
  const matieres = classe.matieresDetails || [];
  const eleves = classe.elevesDetails || [];
  const estEnseignantArabe = (enseignant?.specialites || "")
  .toLowerCase()
  .includes("arabe");

const matieresArabe = matieres.filter((m) => {
  const nom = m.nom.toLowerCase();
  return nom.includes("arabe") || nom.includes("islamique");
});

const peutChoisirMatiere =
  estEnseignantArabe && matieresArabe.length > 1;
    const [matiere, setMatiere] = useState(matieres[0]?.id || "");
  const [periode, setPeriode] = useState("");
  const [periodes, setPeriodes] = useState([]);
  const [notes, setNotes] = useState({});
  const [notesExistantes, setNotesExistantes] = useState([]);
  const [intitule, setIntitule] = useState("");
  const [dateEvaluation, setDateEvaluation] = useState("");
  const [evaluationSelectionnee, setEvaluationSelectionnee] = useState("");
  const [message, setMessage] = useState("");
  const [erreur, setErreur] = useState("");
  const [chargement, setChargement] = useState(false);
  // Préparer la liste des évaluations déjà enregistrées
const evaluationsExistantes = Array.from(
  new Map(
    notesExistantes
      .filter(
        (note) =>
          Number(note.matiere_id) === Number(matiere) &&
          note.periode === periodes.find(
            (p) => String(p.id) === periode
          )?.nom
      )
      .map((note) => {
        const date = note.date_evaluation?.split("T")[0] || "";
        const cle = `${note.intitule}|${date}`;

        return [
          cle,
          {
            cle,
            intitule: note.intitule,
            date,
          },
        ];
      })
  ).values()
);
    // Charger les périodes de l'établissement
  useEffect(() => {
    async function chargerPeriodes() {
      try {
        const resultat = await obtenirPeriodes(token);
        setPeriodes(resultat.periodes || []);

        const periodeActive = resultat.periodes?.find(
          (p) => !p.verrouillee
        );

        if (periodeActive) {
          setPeriode(String(periodeActive.id));
          setDateEvaluation(periodeActive.debut);
        }
      } catch (error) {
        setErreur(error.message);
      }
    }

    if (token) {
      chargerPeriodes();
    }
  }, [token]);
  // Charger les notes de la classe pour la période sélectionnée
  useEffect(() => {
    async function chargerNotes() {
      try {
        setErreur("");

        const resultat = await obtenirNotes(
          classe.id,
          periode,
          token
        );
setNotesExistantes(resultat.notes || []);

// Ne pas afficher automatiquement les notes des anciennes évaluations.
setNotes({});
      } catch (error) {
        setErreur(error.message);
      }
    }

    if (token && periode && matiere) {
      chargerNotes();
    }
  }, [classe.id, periode, matiere, token]);
   // Récupérer la matière sélectionnée
  const matiereSelectionnee = matieres.find(
    (m) => m.id === Number(matiere)
  );

  // Modifier la note d'un élève
  const changerNote = (eleveId, valeur) => {
    if (
      valeur === "" ||
      (Number(valeur) >= 0 && Number(valeur) <= 20)
    ) {
      setNotes((anciennes) => ({
        ...anciennes,
        [eleveId]: valeur,
      }));
    }
  };
  // Sélectionner une évaluation existante
const selectionnerEvaluation = (cle) => {
  setEvaluationSelectionnee(cle);
  setMessage("");
  setErreur("");

  if (!cle) {
    setIntitule("");
    setDateEvaluation("");
    setNotes({});
    return;
  }

  const evaluation = evaluationsExistantes.find(
    (e) => e.cle === cle
  );

  if (!evaluation) return;

  setIntitule(evaluation.intitule);
  setDateEvaluation(evaluation.date);

  const notesEvaluation = {};

  notesExistantes
    .filter(
      (note) =>
        Number(note.matiere_id) === Number(matiere) &&
        Number(note.eleve_id) > 0 &&
        note.intitule === evaluation.intitule &&
      note.date_evaluation?.split("T")[0] === evaluation.date
    )
    .forEach((note) => {
      notesEvaluation[note.eleve_id] = note.valeur ?? "";
    });

  setNotes(notesEvaluation);
};

  // Nombre de notes saisies
  const nbSaisies = eleves.filter(
    (e) => notes[e.id] !== undefined && notes[e.id] !== ""
  ).length;

  // Enregistrer les notes dans PostgreSQL
  const enregistrer = async () => {
    if (!periode || !matiere || !intitule.trim() || !dateEvaluation) {
      setErreur("Veuillez remplir la période, la matière, le titre et la date.");
      return;
    }

    try {
      setChargement(true);
      setErreur("");
      setMessage("");

      for (const eleve of eleves) {
        const valeur = notes[eleve.id];

        if (valeur === undefined || valeur === "") {
          continue;
        }

        const noteExistante = notesExistantes.find(
          (n) =>
            Number(n.eleve_id) === Number(eleve.id) &&
            Number(n.matiere_id) === Number(matiere) &&
            n.intitule === intitule.trim()
        );

        const donneesNote = {
          eleveId: eleve.id,
          matiereId: Number(matiere),
          periodeId: Number(periode),
          intitule: intitule.trim(),
          valeur: Number(valeur),
          bareme: 20,
          coefficient: matiereSelectionnee?.coefficient || 1,
          dateEvaluation,
          type: "devoir",
          statut: "normale",
        };

        if (noteExistante && !noteExistante.publiee) {
          await modifierNote(
            classe.id,
            noteExistante.note_id,
            donneesNote,
            token
          );
        } else if (!noteExistante) {
          await ajouterNote(classe.id, donneesNote, token);
        }
      }

      const resultat = await obtenirNotes(classe.id, periode, token);
      setNotesExistantes(resultat.notes || []);

      setMessage("Notes enregistrées avec succès !");
    } catch (error) {
      setErreur(error.message);
    } finally {
      setChargement(false);
    }
  };

  // Notes enregistrées de l'évaluation affichée
  const notesEvaluationCourante = notesExistantes.filter(
    (n) =>
      Number(n.matiere_id) === Number(matiere) &&
      n.intitule === intitule.trim() &&
      n.date_evaluation?.split("T")[0] === dateEvaluation
  );
  const aPublier = notesEvaluationCourante.filter((n) => !n.publiee);

  // Publier les notes : visibles ensuite par les élèves et l'administration
  const publier = async () => {
    setMessage("");
    setErreur("");

    const modifiee = eleves.some((e) => {
      const saisie = notes[e.id];
      if (saisie === undefined || saisie === "") return false;
      const enregistree = notesEvaluationCourante.find(
        (n) => Number(n.eleve_id) === Number(e.id)
      );
      return !enregistree || Number(enregistree.valeur) !== Number(saisie);
    });

    if (modifiee) {
      setErreur("Enregistrez vos modifications avant de publier.");
      return;
    }

    if (
      !window.confirm(
        `Publier ${aPublier.length} note(s) ? Elles ne seront plus modifiables.`
      )
    ) {
      return;
    }

    setChargement(true);
    try {
      for (const note of aPublier) {
        await publierNote(classe.id, note.note_id, token);
      }
      setMessage("Notes publiées : visibles par les élèves et l'administration.");
    } catch (error) {
      setErreur(error.message);
    } finally {
      try {
        const resultat = await obtenirNotes(classe.id, periode, token);
        setNotesExistantes(resultat.notes || []);
      } catch (error) {
        setErreur(error.message);
      }
      setChargement(false);
    }
  };

  return (
    <section>
      <Banniere
        titre={`Saisie de notes · ${classe.nom}`}
        texte="Entrez les notes de vos élèves."
      >
              {peutChoisirMatiere ? (
  <select
    className="ban-select"
    value={matiere}
    onChange={(e) => setMatiere(e.target.value)}
  >
    {matieresArabe.map((m) => (
      <option key={m.id} value={m.id}>
        {m.nom}
      </option>
    ))}
  </select>
) : (
  <span className="ban-select">
    {matiereSelectionnee?.nom || matieres[0]?.nom || "Matière"}
  </span>
)}

        <select
          className="ban-select"
          value={periode}
          onChange={(e) => {
            const nouvellePeriode = periodes.find(
              (p) => String(p.id) === e.target.value
            );
            setPeriode(e.target.value);
            setDateEvaluation(nouvellePeriode?.debut || "");
          }}
        >
          <option value="">Choisir une période</option>
          {periodes.map((p) => (
            <option key={p.id} value={p.id} disabled={p.verrouillee}>
              {p.nom}
            </option>
          ))}
        </select>

                <span className="ban-badge">
          {nbSaisies} / {eleves.length} notes saisies
        </span>
      </Banniere>

            <div className="carte-chevauche">

        <div className="notes-parametres">
          <label>
  Choisir une évaluation
  <select
    value={evaluationSelectionnee}
    onChange={(e) => selectionnerEvaluation(e.target.value)}
  >
    <option value="">Nouvelle évaluation</option>

    {evaluationsExistantes.map((evaluation) => (
      <option key={evaluation.cle} value={evaluation.cle}>
        {evaluation.intitule} — {evaluation.date}
      </option>
    ))}
  </select>
</label>
          <label>
            Intitulé de l'évaluation
            <input
              type="text"
              value={intitule}
              onChange={(e) => setIntitule(e.target.value)}
              placeholder="Ex. Devoir surveillé 1"
            />
          </label>

          <label>
            Date de l'évaluation
            <input
              type="date"
              value={dateEvaluation}
              min={periodes.find((p) => String(p.id) === periode)?.debut}
              max={periodes.find((p) => String(p.id) === periode)?.fin}
              onChange={(e) => setDateEvaluation(e.target.value)}
            />
          </label>
        </div>

        <div className="notes-entete">
          <span>Élève</span>
          <span>{matiereSelectionnee?.nom || "Matière"} / 20</span>
        </div>

                {eleves.map((eleve) => (
          <div className="notes-ligne" key={eleve.id}>
            <div className="eleve-info">
              <Avatar nom={`${eleve.prenom} ${eleve.nom}`} />
              <span className="eleve-nom">
                {eleve.prenom} {eleve.nom}
              </span>
            </div>

            <div className="note-saisie">
              <input
                type="number"
                min="0"
                max="20"
                step="0.25"
                placeholder="—"
                className="note-input"
                value={notes[eleve.id] ?? ""}
                onChange={(e) => changerNote(eleve.id, e.target.value)}
              />
              <span className="sur-vingt">/ 20</span>
            </div>
          </div>
        ))}



                <div className="notes-pied">
          {message && <span className="succes">{message}</span>}
          {erreur && <span className="erreur">{erreur}</span>}

          <button
            className="btn-degrade"
            onClick={enregistrer}
            disabled={chargement}
          >
            {chargement ? "Enregistrement..." : "Enregistrer les notes"}
          </button>
          <button
            className="btn-degrade"
            onClick={publier}
            disabled={chargement || aPublier.length === 0}
          >
            {notesEvaluationCourante.length > 0 && aPublier.length === 0
              ? "Notes publiées"
              : "Publier les notes"}
          </button>
        </div>
      </div>
    </section>
  );
}

export default Notes;
