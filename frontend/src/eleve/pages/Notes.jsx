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
        const comptees = d.notes.filter((n) => n.statut === 'normale' && n.valeur !== null).length;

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
              <button
                type="button"
                className="ev-btn ev-btn-secondaire ev-bouton-bulletin"
                disabled={telechargement}
                onClick={() => bulletin(d.periode)}
              >
                <FaFilePdf aria-hidden="true" /> {telechargement ? 'Génération…' : 'Télécharger le bulletin (PDF)'}
              </button>
            </div>

            {erreurBulletin && (
              <p className="ev-etat ev-etat-erreur" role="alert">
                {erreurBulletin}
              </p>
            )}

            <section className="ev-carte ev-carte-moyenne">
              <p className="ev-stat-libelle">Moyenne générale</p>
              <p className="ev-moyenne-generale">
                {d.moyennes.generale !== null ? formatNote(d.moyennes.generale) : '—'}
                <span> / 20</span>
              </p>
              <p className="ev-stat-detail">
                {comptees === 0
                  ? 'Aucune note publiée dans cette période.'
                  : `Calculée sur ${comptees} évaluation${comptees > 1 ? 's' : ''}, avec les coefficients.`}
              </p>
            </section>

            {d.moyennes.matieres.length > 0 && (
              <section className="ev-carte">
                <h3>Moyennes par matière</h3>
                <ul className="ev-liste-simple">
                  {d.moyennes.matieres.map((m) => {
                    const couleur = couleurMatiere(m.libelle);
                    return (
                      <li key={m.matiere_id} className="ev-ligne-matiere">
                        <div className="ev-ligne-matiere-haut">
                          <p className="ev-ligne-titre">
                            {m.libelle} <span className="ev-ligne-sous">coefficient {formatNote(m.coefficient)}</span>
                          </p>
                          <p className="ev-note-valeur">
                            {m.moyenne !== null ? formatNote(m.moyenne) : '—'} <span>/ 20</span>
                          </p>
                        </div>
                        <div className="ev-barre" aria-hidden="true">
                          <div
                            className="ev-barre-remplie"
                            style={{ width: `${((m.moyenne || 0) / 20) * 100}%`, background: couleur.bord }}
                          />
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </section>
            )}

            <section className="ev-carte">
              <h3>Évaluations</h3>
              {d.notes.length === 0 ? (
                <Vide>Tes notes apparaîtront ici dès que tes professeurs les publieront.</Vide>
              ) : (
                <ul className="ev-liste-simple">
                  {d.notes.map((n) => (
                    <Evaluation key={n.id} note={n} />
                  ))}
                </ul>
              )}
            </section>
          </div>
        );
      }}
    </Donnees>
  );
}
