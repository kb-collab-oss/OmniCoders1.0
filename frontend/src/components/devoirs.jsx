import { useState, useEffect } from "react";
import { obtenirDevoirs, ajouterDevoir } from "../services/api";
import { FileText } from "lucide-react";
import Banniere from "./Banniere";

function Devoirs({ classe, enseignant, token }) {
  const matieres = classe.matieresDetails || [];
  const [matiere, setMatiere] = useState(
  String(matieres[0]?.id || "")
);
  const [titre, setTitre] = useState("");
  const [date, setDate] = useState("");
  const [description, setDescription] = useState("");
  const [liste, setListe] = useState([]);
  // Charger les devoirs de la classe depuis le backend
useEffect(() => {
  const chargerDevoirs = async () => {
    try {
      const resultat = await obtenirDevoirs(classe.id, token);
      setListe(resultat.devoirs || []);
    } catch (erreur) {
      console.error("Erreur lors du chargement des devoirs :", erreur);
    }
  };

  if (classe.id && token) {
    chargerDevoirs();
  }
}, [classe.id, token]);

 const partager = async () => {
  if (!titre.trim() || !matiere) return;

  try {
    await ajouterDevoir(
      classe.id,
      {
        matiereId: Number(matiere),
        intitule: titre.trim(),
        contenu: description,
        echeance: date || null,
      },
      token
    );

    // Actualiser la liste après l'enregistrement
    const resultat = await obtenirDevoirs(classe.id, token);
    setListe(resultat.devoirs || []);

    // Vider le formulaire
    setTitre("");
    setDate("");
    setDescription("");
  } catch (erreur) {
    console.error("Erreur lors de l'ajout du devoir :", erreur);
    alert("Impossible d'enregistrer le devoir.");
  }
};

  return (
    <section>
      <Banniere
        titre={`Devoirs · ${classe.nom}`}
        texte="Partagez les devoirs avec vos élèves."
      >
      {matieres.length === 1 ? (
  <span className="ban-badge">
    Matière : {matieres[0].nom}
  </span>
) : (
  <select
    className="ban-select"
    value={matiere}
    onChange={(e) => setMatiere(e.target.value)}
  >
    {matieres.map((m) => (
      <option key={m.id} value={String(m.id)}>
        {m.nom}
      </option>
    ))}
  </select>
)}
      </Banniere>

      <div className="devoirs-grille">
        {/* Formulaire */}
        <div className="carte-haute">
          <label className="etiquette" htmlFor="titre">Titre du devoir</label>
          <input
            id="titre"
            className="champ-grand"
            placeholder="Titre du devoir"
            value={titre}
            onChange={(e) => setTitre(e.target.value)}
          />

          <label className="etiquette" htmlFor="date">Date limite</label>
          <input
            id="date"
            type="date"
            className="champ-grand"
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />

          <label className="etiquette" htmlFor="desc">Description / consignes</label>
          <textarea
            id="desc"
            className="champ-grand zone"
            rows="4"
            maxLength={200}
            placeholder="Description / consignes"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />

          <button className="btn-degrade" onClick={partager}>
            Partager avec {classe.nom}
          </button>
        </div>

        {/* Liste */}
        <div className="carte-haute liste-devoirs">
          {liste.length === 0 ? (
            <div className="etat-vide">
              <div className="etat-vide-icone">
                <FileText size={44} strokeWidth={2.2} />
              </div>
              <h3>Devoirs partagés</h3>
              <p>Aucun devoir partagé pour le moment.</p>
            </div>
          ) : (
            <>
              <h3 className="liste-titre">Devoirs partagés</h3>
              {liste.map((d) => (
  <div className="devoir-item" key={d.id}>
    <div className="devoir-haut">
      <strong>{d.intitule}</strong>
      <span className="badge info">{d.matiere}</span>
    </div>

    {d.contenu && <p>{d.contenu}</p>}

    {d.echeance && (
      <small>
        À rendre pour le {String(d.echeance).slice(0, 10)}
      </small>
    )}
  </div>
))}
            </>
          )}
        </div>
      </div>
    </section>
  );
}

export default Devoirs;