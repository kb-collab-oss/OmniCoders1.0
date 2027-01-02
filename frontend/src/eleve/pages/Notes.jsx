import { useState } from 'react';
import { FaFilePdf } from 'react-icons/fa';
import { getNotes, messageErreur, telechargerBulletin, useChargement } from '../api';
import { Donnees, Vide } from '../Etats';
import { couleurMatiere, formatJourDate, formatNote } from '../utils';

function Evaluation({ note }) {
  const couleur = couleurMatiere(note.matiere);
  const absent = note.statut === 'absent';
  const dispense = note.statut === 'dispense';

  return (
    <li className="ev-evaluation">
      <div className="ev-evaluation-haut">
        <div>
          <span className="ev-pastille" style={{ background: couleur.fond, color: couleur.bord }}>
            {note.matiere}
          </span>
          <p className="ev-ligne-titre">{note.intitule || 'Évaluation'}</p>
          <p className="ev-ligne-sous">
            {formatJourDate(note.date_evaluation)}, coefficient {formatNote(note.coefficient)}
          </p>
        </div>
        {absent && <span className="ev-badge">Absent</span>}
        {dispense && <span className="ev-badge">Dispensé</span>}
        {!absent && !dispense && note.valeur !== null && (
          <p className="ev-note-valeur">
            {formatNote(note.valeur)} <span>/ {formatNote(note.bareme)}</span>
          </p>
        )}
      </div>
      {note.appreciation && <p className="ev-appreciation">{note.appreciation}</p>}
    </li>
  );
}

export default function Notes() {
  const [periodeId, setPeriodeId] = useState(null);
  const requete = useChargement(() => getNotes(periodeId), [periodeId]);
  const [telechargement, setTelechargement] = useState(false);
  const [erreurBulletin, setErreurBulletin] = useState('');

  const bulletin = async (periode) => {
    setTelechargement(true);
    setErreurBulletin('');
    try {
      await telechargerBulletin(periode.id, `bulletin-${periode.nom.replace(/\s+/g, '-').toLowerCase()}.pdf`);
    } catch (err) {
      // Avec responseType blob, le corps de l'erreur est un blob illisible : message générique côté serveur.
      setErreurBulletin(err.response ? 'Impossible de générer le bulletin.' : messageErreur(err));
    } finally {
      setTelechargement(false);
    }
  };

  return (
    <Donnees requete={requete}>
      {(d) => {
        if (!d.periode) return <Vide>Les périodes de l’année ne sont pas encore définies.</Vide>;

        return (
          <div aria-busy={requete.chargement}>
            <div className="ev-barre-outils">
              <label htmlFor="periode">Période</label>
              <select id="periode" value={d.periode.id} onChange={(e) => setPeriodeId(Number(e.target.value))}>
                {d.periodes.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nom}
                  </option>
                ))}
              </select>
              {d.bulletinDisponible ? (
                <button
                  type="button"
                  className="ev-btn ev-btn-secondaire ev-bouton-bulletin"
                  disabled={telechargement}
                  onClick={() => bulletin(d.periode)}
                >
                  <FaFilePdf aria-hidden="true" /> {telechargement ? 'Génération…' : 'Télécharger le bulletin (PDF)'}
                </button>
              ) : (
                <span className="ev-ligne-sous">Bulletin pas encore publié par l’administration.</span>
              )}
            </div>

            {erreurBulletin && (
              <p className="ev-etat ev-etat-erreur" role="alert">
                {erreurBulletin}
              </p>
            )}

            {d.notes.length === 0 ? (
              <section className="ev-carte">
                <Vide>Tes notes apparaîtront ici dès que tes professeurs les publieront.</Vide>
              </section>
            ) : (
              [...new Set(d.notes.map((n) => n.matiere))].sort().map((matiere) => (
                <section className="ev-carte" key={matiere}>
                  <h3>{matiere}</h3>
                  <ul className="ev-liste-simple">
                    {d.notes.filter((n) => n.matiere === matiere).map((n) => (
                      <Evaluation key={n.id} note={n} />
                    ))}
                  </ul>
                </section>
              ))
            )}
          </div>
        );
      }}
    </Donnees>
  );
}
