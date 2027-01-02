import { useState } from 'react';
import { FaFilePdf } from 'react-icons/fa';
import { getBulletin, getNotes, messageErreur, telechargerBulletin, useChargement } from '../api';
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

function BulletinEcran({ periodeId }) {
  const requete = useChargement(() => getBulletin(periodeId), [periodeId]);
  const note = (n) => (n === null ? '-' : formatNote(n));
  const cellule = { border: '1px solid #cbd5e1', padding: '6px', textAlign: 'center' };
  const titres = ['Matière / Enseignant', 'Évaluation', 'Devoir', 'Moy. continue', 'Composition', 'Moyenne', 'Coef.', 'Moy. x Coef.', 'Appréciation'];

  return (
    <Donnees requete={requete}>
      {(b) => (
        <section className="ev-carte">
          <h3 style={{ textAlign: 'center' }}>Bulletin de notes - {b.periode.nom}</h3>
          <p>Établissement : {b.etablissement} · Année scolaire : {b.classe.annee_scolaire}</p>
          <p>{b.eleve.nom} {b.eleve.prenom} · Né(e) le {b.date_naissance} · Classe {b.classe.nom} · Matricule {b.eleve.matricule}</p>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: '760px' }}>
              <thead>
                <tr>{titres.map((t) => <th key={t} style={cellule}>{t}</th>)}</tr>
              </thead>
              <tbody>
                {b.matieres.map((m) => (
                  <tr key={m.matiere_id}>
                    <td style={{ ...cellule, textAlign: 'left' }}>{m.libelle}<br /><small>{m.enseignant}</small></td>
                    {[m.evaluation, m.devoir, m.continu, m.composition, m.moyenne, m.coefficient, m.points].map((v, i) => (
                      <td key={titres[i + 1]} style={cellule}>{note(v)}</td>
                    ))}
                    <td style={cellule}>{m.appreciation}</td>
                  </tr>
                ))}
                <tr>
                  <td style={cellule} colSpan={6}><strong>Totaux</strong></td>
                  <td style={cellule}>{note(b.totalCoefficients)}</td>
                  <td style={cellule}>{note(b.totalPoints)}</td>
                  <td style={cellule} />
                </tr>
              </tbody>
            </table>
          </div>
          <p><strong>Moyenne du trimestre : {b.generale === null ? 'incomplète' : `${formatNote(b.generale)} / 20`}</strong></p>
          {b.annuelle !== null && <p><strong>Moyenne annuelle : {formatNote(b.annuelle)} / 20</strong></p>}
          <p>Absences : {b.absences} · Retards : {b.retards}</p>
        </section>
      )}
    </Donnees>
  );
}

export default function Notes() {
  const [voir, setVoir] = useState(false);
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
              {d.bulletinDisponible && (
                <button type="button" className="ev-btn ev-btn-secondaire" onClick={() => setVoir(!voir)}>
                  {voir ? 'Masquer le bulletin' : 'Voir le bulletin'}
                </button>
              )}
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

            {voir && d.bulletinDisponible && <BulletinEcran periodeId={d.periode.id} />}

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
