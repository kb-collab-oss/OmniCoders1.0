import { useState } from 'react';
import { createAffectation, createClass, deleteAffectation, listAffectations, listClasses, listEnseignants, listMatieres } from '../services/adminService';
import TextField from '../components/TextField';
import Matieres, { matiereOptions } from './Matieres';
import TeacherField from './TeacherField';
import useAsync from './useAsync';
import { DataState, PageHeader, SelectField, anneeScolaire, classOptions } from './ui';

const NIVEAUX = ['6e', '5e', '4e', '3e', '2nde', '1re', 'Terminale'];

function NewClassForm({ onCreated, onClose }) {
  const [values, setValues] = useState({ nom: '', niveau: NIVEAUX[0], annee_scolaire: anneeScolaire(), enseignant_principal_id: '' });
  const teachers = useAsync(listEnseignants);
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
    if (!values.nom.trim()) {
      setErrors({ nom: 'Le nom de la classe est obligatoire.' });
      return;
    }
    setLoading(true);
    try {
      await createClass({ ...values, nom: values.nom.trim(), enseignant_principal_id: values.enseignant_principal_id ? Number(values.enseignant_principal_id) : null });
      onCreated();
    } catch (err) {
      setServerError(err.message);
      setLoading(false);
    }
  }

  return (
    <section className="panel" aria-labelledby="class-title">
      <h2 id="class-title">Nouvelle classe</h2>
      <form onSubmit={handleSubmit} noValidate className="inline-form">
        <TextField label="Année scolaire" name="annee_scolaire" value={values.annee_scolaire} onChange={change} />
        <TextField label="Nom de la classe" name="nom" placeholder="Ex. 6C" value={values.nom} onChange={change} error={errors.nom} />
        <div className="field">
          <label htmlFor="class-niveau">Niveau</label>
          <div className="field-control">
            <select id="class-niveau" name="niveau" value={values.niveau} onChange={change}>
              {NIVEAUX.map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
          </div>
        </div>
        <SelectField label="Professeur principal (facultatif)" name="enseignant_principal_id" id="class-principal" value={values.enseignant_principal_id}
          onChange={change} placeholder="Aucun" options={(teachers.data?.items ?? []).map((t) => ({ value: String(t.id), label: `${t.prenom} ${t.nom}` }))} />
        <div className="form-actions">
          <button type="submit" className="btn btn-primary" disabled={loading}>
            {loading ? 'Création…' : 'Créer la classe'}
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

function Assignments({ classes, matieres }) {
  const teachers = useAsync(listEnseignants);
  const list = useAsync(listAffectations);
  const [values, setValues] = useState({ enseignantId: '', classeId: '', matiereId: '', annee_scolaire: anneeScolaire() });
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [saving, setSaving] = useState(false);
  const [removing, setRemoving] = useState(null);

  const change = (e) => {
    setValues((v) => ({ ...v, [e.target.name]: e.target.value, ...(e.target.name === 'matiereId' && { enseignantId: '' }) }));
    setErrors((er) => ({ ...er, [e.target.name]: undefined }));
    setServerError('');
  };

  async function handleSubmit(event) {
    event.preventDefault();
    const found = {};
    if (!values.enseignantId) found.enseignantId = 'Choisissez un enseignant.';
    if (!values.classeId) found.classeId = 'Choisissez une classe.';
    if (!values.matiereId) found.matiereId = 'Choisissez une matière.';
    setErrors(found);
    if (Object.keys(found).length) return;
    setSaving(true);
    try {
      await createAffectation({ ...values, enseignantId: Number(values.enseignantId), classeId: Number(values.classeId), matiereId: Number(values.matiereId) });
      setValues((v) => ({ ...v, enseignantId: '', classeId: '', matiereId: '' }));
      list.reload();
    } catch (err) {
      setServerError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function remove(a) {
    if (!window.confirm(`Retirer ${a.enseignant} de ${a.classe} (${a.matiere}) ?`)) return;
    setRemoving(a.id);
    setServerError('');
    try {
      await deleteAffectation(a.id);
      list.reload();
    } catch (err) {
      setServerError(err.message);
    } finally {
      setRemoving(null);
    }
  }

  return (
    <section className="panel spaced" aria-labelledby="aff-title">
      <h2 id="aff-title">Affectations des enseignants</h2>
      <form onSubmit={handleSubmit} noValidate className="inline-form">
        
        <SelectField label="Classe" name="classeId" id="aff-classe" value={values.classeId} onChange={change} placeholder="Choisir…" error={errors.classeId} options={classOptions(classes)} />
        <SelectField label="Matière" name="matiereId" id="aff-matiere" value={values.matiereId} onChange={change} placeholder="Choisir…" error={errors.matiereId}
          options={matiereOptions(matieres)} />
        <TeacherField id="aff-ens" teachers={teachers.data?.items ?? []} matiere={(matieres ?? []).find((m) => String(m.id) === values.matiereId)?.libelle} value={values.enseignantId} onChange={change} error={errors.enseignantId} />
        <TextField label="Année scolaire" name="annee_scolaire" value={values.annee_scolaire} onChange={change} />
        <div className="form-actions">
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? 'Affectation…' : 'Affecter'}
          </button>
        </div>
      </form>
      {serverError && (
        <div className="alert" role="alert">
          {serverError}
        </div>
      )}
      <DataState loading={list.loading} error={list.error} onRetry={list.reload}>
        {list.data && (
          <div className="table-wrap">
            <table className="table">
              <caption className="sr-only">Affectations des enseignants</caption>
              <thead>
                <tr>
                  <th scope="col">Enseignant</th>
                  <th scope="col">Classe</th>
                  <th scope="col">Matière</th>
                  <th scope="col">
                    <span className="sr-only">Action</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {list.data.items.map((a) => (
                  <tr key={a.id}>
                    <td>{a.enseignant}</td>
                    <td>{a.classe}</td>
                    <td>{a.matiere}</td>
                    <td className="cell-action">
                      <button type="button" className="link-button" disabled={removing === a.id} onClick={() => remove(a)} aria-label={`Retirer ${a.enseignant} de ${a.classe} (${a.matiere})`}>
                        Retirer
                      </button>
                    </td>
                  </tr>
                ))}
                {list.data.items.length === 0 && (
                  <tr>
                    <td colSpan={4} className="empty">
                      Aucune affectation pour le moment.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </DataState>
    </section>
  );
}

export default function ClassesPage() {
  const { data, loading, error, reload } = useAsync(listClasses);
  const [adding, setAdding] = useState(false);
  const matieres = useAsync(listMatieres);

  return (
    <>
      <PageHeader title="Classes et affectations" subtitle="Niveaux, effectifs, professeurs principaux et enseignants par classe.">
        {!adding && (
          <button type="button" className="btn btn-primary" onClick={() => setAdding(true)}>
            Nouvelle classe
          </button>
        )}
      </PageHeader>

      {adding && (
        <NewClassForm
          onClose={() => setAdding(false)}
          onCreated={() => {
            setAdding(false);
            reload();
          }}
        />
      )}

      <DataState loading={loading} error={error} onRetry={reload}>
        {data && (
          <div className="table-wrap">
            <table className="table">
              <caption className="sr-only">Liste des classes</caption>
              <thead>
                <tr>
                  <th scope="col">Classe</th>
                  <th scope="col">Niveau</th>
                  <th scope="col">Effectif</th>
                  <th scope="col">Professeur principal</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((c) => (
                  <tr key={c.id}>
                    <td>
                      <strong>{c.nom}</strong>
                    </td>
                    <td>{c.niveau}</td>
                    <td>{c.effectif}</td>
                    <td>{c.professeurPrincipal || <span className="muted">Non affecté</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </DataState>

      <Matieres list={matieres} />
      {data && <Assignments classes={data.items} matieres={matieres.data?.items ?? []} />}
    </>
  );
}
