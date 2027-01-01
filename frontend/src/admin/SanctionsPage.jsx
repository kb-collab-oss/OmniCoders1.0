import { useState } from 'react';
import { createSanction, listEleves, listSanctions } from '../services/adminService';
import TextField from '../components/TextField';
import useAsync, { useDebounced } from './useAsync';
import { Badge, DataState, PageHeader, SelectField, formatDate, today } from './ui';

export const TYPES = { sanction: 'Sanction', recompense: 'Récompense', incident: 'Incident' };
export const GRAVITES = { faible: 'Faible', moyenne: 'Moyenne', grave: 'Grave' };
const TONES = { sanction: 'warn', recompense: 'ok', incident: 'neutral' };
const toOptions = (o) => Object.entries(o).map(([value, label]) => ({ value, label }));

export function validateSanction(v) {
  const errors = {};
  if (!v.eleveId) errors.eleveId = "Choisissez l'élève concerné.";
  if (!v.type) errors.type = 'Choisissez le type.';
  if (v.description.trim().length < 5) errors.description = 'Décrivez les faits (5 caractères minimum).';
  if (!v.date) errors.date = 'La date est obligatoire.';
  else if (v.date > today()) errors.date = 'La date ne peut pas être dans le futur.';
  return errors;
}

function NewSanction({ students, onDone, onClose }) {
  const [values, setValues] = useState({ eleveId: '', type: '', gravite: '', description: '', date: today(), visible: false });
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [saving, setSaving] = useState(false);

  const change = (e) => {
    setValues((v) => ({ ...v, [e.target.name]: e.target.value }));
    setErrors((er) => ({ ...er, [e.target.name]: undefined }));
    setServerError('');
  };

  async function handleSubmit(event) {
    event.preventDefault();
    const found = validateSanction(values);
    setErrors(found);
    if (Object.keys(found).length) return;
    setSaving(true);
    try {
      await createSanction({
        eleveIds: [Number(values.eleveId)],
        type: values.type,
        description: values.description.trim(),
        date_incident: values.date,
        gravite: values.type !== 'recompense' && values.gravite ? values.gravite : null,
        visible_familles: values.visible,
      });
      onDone();
    } catch (err) {
      setServerError(err.message);
      setSaving(false);
    }
  }

  return (
    <section className="panel" aria-labelledby="sanc-new">
      <h2 id="sanc-new">Ajouter à la vie scolaire</h2>
      <form onSubmit={handleSubmit} noValidate>
        <div className="inline-form">
          <SelectField label="Élève" name="eleveId" id="sanc-eleve" value={values.eleveId} onChange={change} placeholder="Choisir…" error={errors.eleveId}
            options={students.map((s) => ({ value: String(s.id), label: `${s.prenom} ${s.nom} (${s.classe})` }))} />
          <SelectField label="Type" name="type" id="sanc-type" value={values.type} onChange={change} placeholder="Choisir…" error={errors.type}
            options={toOptions(TYPES)} />
          <TextField label="Date" name="date" type="date" value={values.date} onChange={change} error={errors.date} />
          {values.type !== 'recompense' && (
            <SelectField label="Gravité" name="gravite" id="sanc-gravite" value={values.gravite} onChange={change} placeholder="Non précisée" options={toOptions(GRAVITES)} />
          )}
        </div>
        <div className="field">
          <label htmlFor="sanc-motif">Description</label>
          <div className="field-control">
            <textarea id="sanc-motif" name="description" rows={3} value={values.description} onChange={change} aria-invalid={errors.description ? 'true' : undefined} />
          </div>
          {errors.description && <p className="field-error">{errors.description}</p>}
        </div>
        <label>
          <input type="checkbox" checked={values.visible} onChange={(e) => setValues((v) => ({ ...v, visible: e.target.checked }))} /> Visible par les familles
        </label>
        <div className="form-actions">
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? 'Enregistrement…' : 'Enregistrer'}
          </button>
          <button type="button" className="btn btn-outline" onClick={onClose}>
            Annuler
          </button>
        </div>
      </form>
      {serverError && (
        <div className="alert" role="alert">
          {serverError}
        </div>
      )}
    </section>
  );
}

export default function SanctionsPage() {
  const [q, setQ] = useState('');
  const [adding, setAdding] = useState(false);
  const dq = useDebounced(q);
  const students = useAsync(() => listEleves({}));
  const { data, loading, error, reload } = useAsync(() => listSanctions({ q: dq || undefined }), [dq]);

  return (
    <>
      <PageHeader title="Sanctions et récompenses" subtitle="Incidents, sanctions et récompenses des élèves.">
        {!adding && (
          <button type="button" className="btn btn-primary" onClick={() => setAdding(true)}>
            Ajouter
          </button>
        )}
      </PageHeader>

      {students.error && adding && (
        <div className="alert" role="alert">
          La liste des élèves n’a pas pu être chargée : {students.error.message}{' '}
          <button type="button" className="link-button" onClick={students.reload}>Réessayer</button>
        </div>
      )}
      {students.loading && adding && <p className="status-message" role="status">Chargement des élèves…</p>}
      {adding && <NewSanction students={students.data?.items ?? []} onClose={() => setAdding(false)} onDone={() => { setAdding(false); reload(); }} />}

      <div className="filters">
        <div className="field">
          <label htmlFor="s-q">Rechercher un élève</label>
          <div className="field-control">
            <input id="s-q" type="search" placeholder="Nom ou prénom" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
        </div>
      </div>

      <DataState loading={loading} error={error} onRetry={reload}>
        {data && (
          <div className="table-wrap">
            <table className="table">
              <caption className="sr-only">Vie scolaire</caption>
              <thead>
                <tr>
                  <th scope="col">Date</th>
                  <th scope="col">Élève</th>
                  <th scope="col">Type</th>
                  <th scope="col">Description</th>
                  <th scope="col">Déclaré par</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((s) => (
                  <tr key={s.id}>
                    <td>{formatDate(s.date)}</td>
                    <td>
                      {s.eleve} <span className="muted">({s.classe})</span>
                    </td>
                    <td>
                      <Badge tone={TONES[s.type] ?? 'neutral'}>{TYPES[s.type] ?? s.type}</Badge>
                      {s.gravite ? ` ${GRAVITES[s.gravite] ?? s.gravite}` : ''}
                    </td>
                    <td className="wrap-cell">{s.description}</td>
                    <td>{s.par}</td>
                  </tr>
                ))}
                {data.items.length === 0 && (
                  <tr>
                    <td colSpan={5} className="empty">
                      Aucun élément enregistré.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </DataState>
    </>
  );
}
