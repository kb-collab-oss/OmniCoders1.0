import { useState } from 'react';
import { listClasses, listNotesPubliees } from '../services/adminService';
import useAsync from './useAsync';
import { DataState, PageHeader, SelectField, classOptions, formatDate } from './ui';

export default function NotesPage() {
  const classes = useAsync(listClasses);
  const [classeId, setClasseId] = useState('');
  const notes = useAsync(
    () => (classeId ? listNotesPubliees(classeId) : Promise.resolve({ items: [] })),
    [classeId]
  );

  return (
    <>
      <PageHeader title="Notes publiées" subtitle="Les notes que les enseignants ont publiées, par classe." />
      <DataState loading={classes.loading} error={classes.error} onRetry={classes.reload}>
        <section className="panel">
          <SelectField label="Classe" value={classeId} placeholder="Choisir une classe"
            onChange={(e) => setClasseId(e.target.value)} options={classOptions(classes.data?.items ?? [])} />
          {classeId && (
            <DataState loading={notes.loading} error={notes.error} onRetry={notes.reload}>
              <ul className="plain-list">
                {(notes.data?.items ?? []).map((n) => (
                  <li key={n.id} className="reader">
                    <span>{n.eleve} · {n.matiere} · {n.intitule} ({formatDate(n.date)}, {n.periode}) · {n.enseignant}</span>
                    <strong>{n.valeur ?? '—'} / {Number(n.bareme)}</strong>
                  </li>
                ))}
                {notes.data?.items.length === 0 && <li className="muted">Aucune note publiée pour cette classe.</li>}
              </ul>
            </DataState>
          )}
        </section>
      </DataState>
    </>
  );
}
