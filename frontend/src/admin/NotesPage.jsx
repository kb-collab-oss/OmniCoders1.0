import { useState } from 'react';
import { listClasses, listNotesPubliees, publierBulletins, telechargerBulletinEleve } from '../services/adminService';
import useAsync from './useAsync';
import { DataState, PageHeader, SelectField, classOptions } from './ui';

const nombre = (n) => (n === null ? '—' : Number(n).toLocaleString('fr-FR', { maximumFractionDigits: 2 }));

const noteTexte = (n) => {
  const valeur = n.statut !== 'normale' || n.valeur === null ? n.statut : `${nombre(n.valeur)}/${nombre(n.bareme)}`;
  return `${n.intitule || 'Évaluation'} : ${valeur}`;
};

export default function NotesPage() {
  const classes = useAsync(listClasses);
  const [classeId, setClasseId] = useState('');
  const [periodeId, setPeriodeId] = useState('');
  const [erreur, setErreur] = useState('');
  const notes = useAsync(
    () => (classeId ? listNotesPubliees(classeId, periodeId) : Promise.resolve(null)),
    [classeId, periodeId]
  );

  async function publier() {
    if (!window.confirm('Publier les bulletins de cette classe ? Les élèves pourront les télécharger.')) return;
    setErreur('');
    try {
      await publierBulletins(classeId, notes.data.periodeId);
      notes.reload();
    } catch (err) {
      setErreur(err.message);
    }
  }

  async function bulletin(eleve) {
    setErreur('');
    try {
      await telechargerBulletinEleve(eleve.id, notes.data.periodeId, `bulletin-${eleve.nom}-${eleve.prenom}.pdf`);
    } catch {
      setErreur('Impossible de télécharger le bulletin.');
    }
  }

  return (
    <>
      <PageHeader title="Notes publiées" subtitle="Notes et moyennes par classe et par élève." />
      <DataState loading={classes.loading} error={classes.error} onRetry={classes.reload}>
        <section className="panel">
          <div className="inline-form">
            <SelectField label="Classe" value={classeId} placeholder="Choisir une classe"
              onChange={(e) => setClasseId(e.target.value)} options={classOptions(classes.data?.items ?? [])} />
            {notes.data && (
              <SelectField label="Période" value={String(notes.data.periodeId ?? '')}
                onChange={(e) => setPeriodeId(e.target.value)}
                options={notes.data.periodes.map((p) => ({ value: String(p.id), label: p.nom }))} />
            )}
          </div>
          {notes.data?.periodeId && (notes.data.bulletinsPublies ? (
            <p role="status"><strong>Bulletins publiés : les élèves peuvent les télécharger.</strong></p>
          ) : (
            <button type="button" className="btn btn-primary" onClick={publier}>Publier les bulletins</button>
          ))}
          {erreur && <div className="alert" role="alert">{erreur}</div>}
        </section>

        {classeId && (
          <DataState loading={notes.loading} error={notes.error} onRetry={notes.reload}>
            {notes.data?.eleves.length === 0 && <p className="muted">Aucun élève dans cette classe.</p>}
            {notes.data?.eleves.map((eleve) => (
              <section className="panel spaced" key={eleve.id}>
                <h2>{eleve.nom} {eleve.prenom}</h2>
                {eleve.notes.length === 0 ? (
                  <p className="muted">Aucune note publiée pour cette période.</p>
                ) : (
                  <>
                    <div className="table-wrap">
                      <table className="table">
                        <thead>
                          <tr><th>Matière</th><th>Coef.</th><th>Notes</th><th>Moyenne /20</th></tr>
                        </thead>
                        <tbody>
                          {eleve.moyennes.matieres.map((m) => (
                            <tr key={m.matiere_id}>
                              <td>{m.libelle}</td>
                              <td>{nombre(m.coefficient)}</td>
                              <td>{eleve.notes.filter((n) => n.matiere_id === m.matiere_id).map(noteTexte).join(' · ')}</td>
                              <td>{m.moyenne === null ? 'incomplète' : nombre(m.moyenne)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    <p><strong>Moyenne générale : {eleve.moyennes.generale === null ? 'incomplète' : `${nombre(eleve.moyennes.generale)} / 20`}</strong></p>
                    {eleve.annuelle != null && <p><strong>Moyenne annuelle : {nombre(eleve.annuelle)} / 20</strong></p>}
                    <button type="button" className="btn btn-primary" onClick={() => bulletin(eleve)}>
                      Télécharger le bulletin (PDF)
                    </button>
                  </>
                )}
              </section>
            ))}
          </DataState>
        )}
      </DataState>
    </>
  );
}
