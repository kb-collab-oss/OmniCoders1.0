import { useState } from 'react';
import { addCreneau, deleteCreneau, getEmploiDuTemps, listEnseignants, listClasses, listMatieres } from '../services/adminService';
import TextField from '../components/TextField';
import useAsync from './useAsync';
import { DataState, PageHeader, SelectField, classOptions } from './ui';
import { matiereOptions } from './Matieres';

const JOURS = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi'];
const EMPTY = { jour: 'dimanche', debut: '08:00', fin: '09:00', matiereId: '', enseignantId: '', salle: '' };

function SlotForm({ classeId, teachers, matieres, onAdded }) {
  const [values, setValues] = useState(EMPTY);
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
    const found = {};
    if (!values.matiereId) found.matiereId = 'Choisissez une matière.';
    if (!values.enseignantId) found.enseignantId = 'Choisissez un enseignant.';
    if (!values.salle.trim()) found.salle = 'Indiquez la salle.';
    if (!values.debut) found.debut = "Indiquez l'heure de début.";
    if (!values.fin) found.fin = "Indiquez l'heure de fin.";
    else if (values.debut && values.debut >= values.fin) found.fin = "L'heure de fin doit être après le début.";
    setErrors(found);
    if (Object.keys(found).length) return;
    setSaving(true);
    try {
      await addCreneau({ ...values, salle: values.salle.trim(), classeId: Number(classeId), matiereId: Number(values.matiereId), enseignantId: Number(values.enseignantId) });
      setValues((v) => ({ ...EMPTY, jour: v.jour }));
      onAdded();
    } catch (err) {
      setServerError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="panel" aria-labelledby="slot-title">
      <h2 id="slot-title">Ajouter un cours</h2>
      <form onSubmit={handleSubmit} noValidate className="inline-form">
        <SelectField label="Jour" name="jour" id="slot-jour" value={values.jour} onChange={change} options={JOURS.map((j) => ({ value: j.toLowerCase(), label: j }))} />
        <TextField label="Début" name="debut" type="time" value={values.debut} onChange={change} error={errors.debut} />
        <TextField label="Fin" name="fin" type="time" value={values.fin} onChange={change} error={errors.fin} />
        <SelectField label="Matière" name="matiereId" id="slot-matiere" value={values.matiereId} onChange={change} placeholder="Choisir…" error={errors.matiereId} options={matiereOptions(matieres)} />
        <SelectField label="Enseignant" name="enseignantId" id="slot-ens" value={values.enseignantId} onChange={change} placeholder="Choisir…" error={errors.enseignantId}
          options={teachers.map((t) => ({ value: String(t.id), label: `${t.prenom} ${t.nom}` }))} />
        <TextField label="Salle" name="salle" value={values.salle} onChange={change} error={errors.salle} />
        <div className="form-actions">
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? 'Ajout…' : 'Ajouter le cours'}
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

export default function TimetablePage() {
  const classes = useAsync(listClasses);
  const teachers = useAsync(listEnseignants);
  const matieres = useAsync(listMatieres);
  const [classeId, setClasseId] = useState('');
  const [message, setMessage] = useState({ type: '', text: '' });
  const [removing, setRemoving] = useState(null);
  const selected = classeId || (classes.data?.items[0] ? String(classes.data.items[0].id) : '');
  const edt = useAsync(() => (selected ? getEmploiDuTemps(selected) : Promise.resolve(null)), [selected]);

  async function remove(c, jour) {
    if (!window.confirm(`Supprimer le cours de ${c.matiere} du ${jour} à ${c.debut} ?`)) return;
    setRemoving(c.id);
    setMessage({ type: '', text: '' });
    try {
      await deleteCreneau(c.id);
      edt.reload();
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    } finally {
      setRemoving(null);
    }
  }

  return (
    <>
      <PageHeader title="Emploi du temps" subtitle="Construisez l’emploi du temps d’une classe, consultable par les élèves, les parents et les enseignants." />

      {(classes.error || teachers.error || matieres.error) && (
        <div className="alert" role="alert">
          Impossible de charger les classes, les enseignants ou les matières : {(classes.error || teachers.error || matieres.error).message}
        </div>
      )}
      {classes.data && classes.data.items.length === 0 && (
        <p className="empty-state">Créez d’abord une classe (page « Classes et affectations »).</p>
      )}

      <div className="filters">
        <SelectField label="Classe" name="classe" id="edt-classe" value={selected} onChange={(e) => { setClasseId(e.target.value); setMessage({ type: '', text: '' }); }} options={classOptions(classes.data?.items ?? [])} />
      </div>

      {message.text && (
        <div className={message.type === 'ok' ? 'notice' : 'alert'} role={message.type === 'ok' ? 'status' : 'alert'}>
          {message.text}
        </div>
      )}

      {selected && <SlotForm key={selected} classeId={selected} teachers={teachers.data?.items ?? []} matieres={matieres.data?.items ?? []} onAdded={edt.reload} />}

      <DataState loading={edt.loading} error={edt.error} onRetry={edt.reload}>
        {edt.data && (
          <div className="week">
            {JOURS.map((jour) => {
              const slots = edt.data.creneaux.filter((c) => c.jour === jour.toLowerCase());
              return (
                <section key={jour} className="day" aria-label={jour}>
                  <h3>{jour}</h3>
                  {slots.length === 0 && <p className="muted">Aucun cours</p>}
                  {slots.map((c) => (
                    <div key={c.id} className="slot">
                      <p className="slot-time">
                        {c.debut} – {c.fin}
                      </p>
                      <p>
                        <strong>{c.matiere}</strong>
                      </p>
                      <p className="muted">
                        {c.enseignant} · {c.salle}
                      </p>
                      <button type="button" className="link-button" disabled={removing === c.id} onClick={() => remove(c, jour)} aria-label={`Supprimer le cours de ${c.matiere} du ${jour} à ${c.debut}`}>
                        Supprimer
                      </button>
                    </div>
                  ))}
                </section>
              );
            })}
          </div>
        )}
      </DataState>
    </>
  );
}
