import { useState } from 'react';
import { createMatiere, updateMatiere } from '../services/adminService';
import TextField from '../components/TextField';
import { DataState } from './ui';

const EMPTY = { libelle: '', coefficient: '1', niveau: '' };

export const matiereOptions = (items) => items.map((m) => ({ value: String(m.id), label: m.niveau ? `${m.libelle} (${m.niveau})` : m.libelle }));

export default function Matieres({ list }) {
  const [values, setValues] = useState(EMPTY);
  const [editId, setEditId] = useState(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const change = (e) => { setValues((v) => ({ ...v, [e.target.name]: e.target.value })); setError(''); };
  const reset = () => { setValues(EMPTY); setEditId(null); setError(''); };

  async function submit(event) {
    event.preventDefault();
    const payload = { libelle: values.libelle.trim(), coefficient: Number(values.coefficient), niveau: values.niveau.trim() || null };
    if (!payload.libelle) return setError('Indiquez le libellé de la matière.');
    if (!Number.isFinite(payload.coefficient) || payload.coefficient < 0.01 || payload.coefficient > 99.99) {
      return setError('Le coefficient doit être compris entre 0,01 et 99,99.');
    }
    setSaving(true);
    try {
      await (editId ? updateMatiere(editId, payload) : createMatiere(payload));
      reset();
      list.reload();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="panel spaced" aria-labelledby="mat-title">
      <h2 id="mat-title">Matières</h2>
      <form onSubmit={submit} noValidate className="inline-form">
        <TextField label="Libellé" name="libelle" value={values.libelle} onChange={change} />
        <TextField label="Coefficient" name="coefficient" type="number" value={values.coefficient} onChange={change} />
        <TextField label="Niveau (facultatif)" name="niveau" value={values.niveau} onChange={change} />
        <div className="form-actions">
          <button type="submit" className="btn btn-primary" disabled={saving}>{editId ? 'Enregistrer la matière' : 'Ajouter la matière'}</button>
          {editId && <button type="button" className="btn btn-outline" onClick={reset}>Annuler</button>}
        </div>
      </form>
      {error && <div className="alert" role="alert">{error}</div>}
      <DataState loading={list.loading} error={list.error} onRetry={list.reload}>
      <ul className="plain-list">
        {(list.data?.items ?? []).map((m) => (
          <li key={m.id} className="reader">
            <span>{m.libelle} · coefficient {m.coefficient}{m.niveau ? ` · ${m.niveau}` : ''}</span>
            <button type="button" className="link-button" aria-label={`Modifier la matière ${m.libelle}`}
              onClick={() => { setEditId(m.id); setValues({ libelle: m.libelle, coefficient: String(m.coefficient), niveau: m.niveau ?? '' }); }}>
              Modifier
            </button>
          </li>
        ))}
        {list.data?.items.length === 0 && <li className="muted">Aucune matière pour le moment.</li>}
      </ul>
      </DataState>
    </section>
  );
}
