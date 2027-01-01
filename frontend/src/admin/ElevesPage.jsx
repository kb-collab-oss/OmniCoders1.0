import { useState } from 'react';
import { affectEleve, createEleve, linkParent, listClasses, listEleves, listParents, updateLink } from '../services/adminService';
import TextField from '../components/TextField';
import useAsync, { useDebounced } from './useAsync';
import { DataState, PageHeader, SelectField, classOptions } from './ui';

function NewStudentForm({ classes, onDone, onClose }) {
  const [values, setValues] = useState({ matricule: '', prenom: '', nom: '', date_naissance: '', classeId: '' });
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [loading, setLoading] = useState(false);

  const change = (e) => {
    setValues((v) => ({ ...v, [e.target.name]: e.target.value }));
    setErrors((er) => ({ ...er, [e.target.name]: undefined }));
    setServerError('');
  };

  async function handleSubmit(event) {
    event.preventDefault();
    const found = {};
    if (!values.matricule.trim()) found.matricule = 'Le matricule est obligatoire.';
    if (!values.prenom.trim()) found.prenom = 'Le prénom est obligatoire.';
    if (!values.nom.trim()) found.nom = 'Le nom est obligatoire.';
    if (!values.classeId) found.classeId = 'Choisissez une classe.';
    setErrors(found);
    if (Object.keys(found).length) return;
    setLoading(true);
    try {
      await createEleve({ ...values, matricule: values.matricule.trim(), prenom: values.prenom.trim(), nom: values.nom.trim() });
      onDone();
    } catch (err) {
      setServerError(err.message);
      setLoading(false);
    }
  }

  return (
    <section className="panel" aria-labelledby="new-student">
      <h2 id="new-student">Nouvel élève</h2>
      <form onSubmit={handleSubmit} noValidate className="inline-form">
        <TextField label="Matricule" name="matricule" value={values.matricule} onChange={change} hint="Obligatoire et unique." error={errors.matricule} />
        <TextField label="Date de naissance" name="date_naissance" type="date" value={values.date_naissance} onChange={change} />
        <TextField label="Prénom" name="prenom" value={values.prenom} onChange={change} error={errors.prenom} />
        <TextField label="Nom" name="nom" value={values.nom} onChange={change} error={errors.nom} />
        <SelectField label="Classe" name="classeId" value={values.classeId} onChange={change} options={classOptions(classes)} placeholder="Choisir…" error={errors.classeId} id="new-student-classe" />
        <div className="form-actions">
          <button type="submit" className="btn btn-primary" disabled={loading}>
            {loading ? 'Création…' : 'Créer l’élève'}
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

const DROITS = [['droit_acces', 'Accès'], ['droit_justification', 'Justification'], ['droit_signature', 'Signature'], ['droit_messages', 'Messages']];
const NEW_LINK = { lien_parente: '', droit_acces: true, droit_justification: true, droit_signature: true, droit_messages: true };

function LinkFields({ name, values, onChange }) {
  return (
    <>
      <select aria-label={`Lien de parenté pour ${name}`} value={values.lien_parente} onChange={(e) => onChange({ ...values, lien_parente: e.target.value })}>
        <option value="">Lien de parenté…</option>
        <option value="père">Père</option>
        <option value="mère">Mère</option>
        <option value="tuteur">Tuteur</option>
      </select>
      {DROITS.map(([key, label]) => (
        <label key={key}>
          <input type="checkbox" checked={values[key]} onChange={(e) => onChange({ ...values, [key]: e.target.checked })} /> {label}
        </label>
      ))}
    </>
  );
}

function ParentLink({ student, parents, onLinked, onError }) {
  const [parentId, setParentId] = useState('');
  const [editing, setEditing] = useState(null);
  const [values, setValues] = useState(NEW_LINK);
  const available = parents.filter((p) => !student.parents.some((x) => x.id === p.id));
  const name = `${student.prenom} ${student.nom}`;
  const reset = () => { setParentId(''); setEditing(null); setValues(NEW_LINK); };

  async function save() {
    if (!values.lien_parente) return onError(`Choisissez le lien de parenté pour ${name}.`);
    try {
      if (editing) await updateLink(student.id, editing, values);
      else await linkParent(student.id, { parentId: Number(parentId), ...values });
      onError('');
      reset();
      onLinked();
    } catch (err) {
      onError(err.message);
    }
  }

  return (
    <span className="link-row">
      {student.parents.map((p) => (
        <button key={p.id} type="button" className="link-button" aria-label={`Modifier les droits de ${p.nom} pour ${name}`}
          onClick={() => { setParentId(''); setEditing(p.id); setValues(Object.fromEntries(Object.keys(NEW_LINK).map((k) => [k, p[k] ?? NEW_LINK[k]]))); }}>
          Droits de {p.nom}
        </button>
      ))}
      {!editing && available.length > 0 && (
        <select aria-label={`Parent à lier à ${name}`} value={parentId} onChange={(e) => setParentId(e.target.value)}>
          <option value="">Lier un parent…</option>
          {available.map((p) => (
            <option key={p.id} value={p.id}>{p.prenom} {p.nom}</option>
          ))}
        </select>
      )}
      {(parentId || editing) && (
        <>
          <LinkFields name={editing ? `${student.parents.find((p) => p.id === editing)?.nom ?? 'parent'}, parent de ${name}` : name} values={values} onChange={setValues} />
          <button type="button" className="link-button" onClick={save} aria-label={editing ? `Enregistrer les droits pour ${name}` : `Lier le parent choisi à ${name}`}>
            {editing ? 'Enregistrer' : 'Lier'}
          </button>
          <button type="button" className="link-button" onClick={reset}>Annuler</button>
        </>
      )}
    </span>
  );
}

export default function ElevesPage() {
  const [q, setQ] = useState('');
  const [classeId, setClasseId] = useState('');
  const [adding, setAdding] = useState(false);
  const [actionError, setActionError] = useState('');
  const dq = useDebounced(q);

  const classes = useAsync(listClasses);
  const parents = useAsync(listParents);
  const students = useAsync(() => listEleves({ q: dq || undefined, classeId: classeId || undefined }), [dq, classeId]);

  const refresh = () => {
    students.reload();
    parents.reload();
  };

  async function changeClass(student, value) {
    setActionError('');
    try {
      await affectEleve(student.id, Number(value));
      students.reload();
    } catch (err) {
      setActionError(err.message);
    }
  }

  const classList = classes.data?.items ?? [];

  return (
    <>
      <PageHeader title="Élèves et parents" subtitle="Inscriptions, affectation aux classes et liaison avec les responsables légaux.">
        {!adding && classList.length > 0 && (
          <button type="button" className="btn btn-primary" onClick={() => setAdding(true)}>
            Nouvel élève
          </button>
        )}
      </PageHeader>
      {classes.data && classList.length === 0 && (
        <p className="empty-state">Créez d’abord une classe (page « Classes et affectations ») pour pouvoir inscrire un élève.</p>
      )}

      {adding && (
        <NewStudentForm
          classes={classList}
          onClose={() => setAdding(false)}
          onDone={() => {
            setAdding(false);
            refresh();
          }}
        />
      )}

      <div className="filters">
        <div className="field">
          <label htmlFor="e-q">Rechercher un élève</label>
          <div className="field-control">
            <input id="e-q" type="search" placeholder="Nom ou prénom" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
        </div>
        <SelectField label="Classe" name="classe" id="e-classe" value={classeId} onChange={(e) => setClasseId(e.target.value)} options={classOptions(classList)} placeholder="Toutes" />
      </div>

      {actionError && (
        <div className="alert" role="alert">
          {actionError}
        </div>
      )}

      <DataState loading={students.loading} error={students.error} onRetry={students.reload}>
        {students.data && (
          <div className="table-wrap">
            <table className="table">
              <caption className="sr-only">Liste des élèves</caption>
              <thead>
                <tr>
                  <th scope="col">Élève</th>
                  <th scope="col">Classe</th>
                  <th scope="col">Parents / responsables</th>
                  <th scope="col">
                    <span className="sr-only">Liaison</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {students.data.items.map((s) => (
                  <tr key={s.id}>
                    <td>
                      {s.prenom} {s.nom}
                    </td>
                    <td>
                      <select aria-label={`Classe de ${s.prenom} ${s.nom}`} value={String(s.classeId)} onChange={(e) => changeClass(s, e.target.value)}>
                        {classList.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.nom}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td>{s.parents.length ? s.parents.map((p) => p.nom).join(', ') : <span className="muted">Aucun</span>}</td>
                    <td>
                      <ParentLink student={s} parents={parents.data?.items ?? []} onLinked={refresh} onError={setActionError} />
                    </td>
                  </tr>
                ))}
                {students.data.items.length === 0 && (
                  <tr>
                    <td colSpan={4} className="empty">
                      Aucun élève ne correspond à ces filtres.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </DataState>

      <section className="panel spaced" aria-labelledby="parents-title">
        <h2 id="parents-title">Parents et enfants</h2>
        <DataState loading={parents.loading} error={parents.error} onRetry={parents.reload}>
          {parents.data && (
            <ul className="plain-list">
              {parents.data.items.map((p) => (
                <li key={p.id}>
                  <strong>
                    {p.prenom} {p.nom}
                  </strong>{' '}
                  <span className="muted">{p.email}</span>
                  <br />
                  {p.enfants.length ? `Enfants : ${p.enfants.map((e) => e.nom).join(', ')}` : <span className="muted">Aucun enfant lié</span>}
                </li>
              ))}
            </ul>
          )}
        </DataState>
      </section>
    </>
  );
}
