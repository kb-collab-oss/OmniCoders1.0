import { useState } from 'react';
import { createCirculaire, getCirculaire, listCirculaires, listClasses, remindCirculaire } from '../services/adminService';
import TextField from '../components/TextField';
import useAsync from './useAsync';
import { Badge, DataState, PageHeader, SelectField, classOptions, formatDate } from './ui';

function NewCircular({ classes, onDone, onClose }) {
  const [values, setValues] = useState({ titre: '', message: '', cible: 'tous', classeId: '' });
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [sending, setSending] = useState(false);

  const change = (e) => {
    setValues((v) => ({ ...v, [e.target.name]: e.target.value }));
    setErrors((er) => ({ ...er, [e.target.name]: undefined }));
    setServerError('');
  };

  async function handleSubmit(event) {
    event.preventDefault();
    const found = {};
    if (!values.titre.trim()) found.titre = 'Le titre est obligatoire.';
    if (!values.message.trim()) found.message = 'Le message est obligatoire.';
    if (values.cible === 'classe' && !values.classeId) found.classeId = 'Choisissez la classe.';
    setErrors(found);
    if (Object.keys(found).length) return;
    setSending(true);
    try {
      await createCirculaire({
        titre: values.titre.trim(),
        message: values.message.trim(),
        cible: values.cible === 'classe' ? { type: 'classe', classeId: Number(values.classeId) } : { type: 'tous' },
      });
      onDone();
    } catch (err) {
      setServerError(err.message);
      setSending(false);
    }
  }

  return (
    <section className="panel" aria-labelledby="circ-new">
      <h2 id="circ-new">Nouvelle circulaire</h2>
      <form onSubmit={handleSubmit} noValidate>
        <TextField label="Titre" name="titre" value={values.titre} onChange={change} error={errors.titre} />
        <div className="field">
          <label htmlFor="circ-message">Message</label>
          <div className="field-control">
            <textarea id="circ-message" name="message" rows={5} value={values.message} onChange={change} aria-invalid={errors.message ? 'true' : undefined} />
          </div>
          {errors.message && <p className="field-error">{errors.message}</p>}
        </div>
        <div className="inline-form">
          <SelectField label="Destinataires" name="cible" id="circ-cible" value={values.cible} onChange={change}
            options={[{ value: 'tous', label: 'Tout l’établissement' }, { value: 'classe', label: 'Une classe' }]} />
          {values.cible === 'classe' && (
            <SelectField label="Classe" name="classeId" id="circ-classe" value={values.classeId} onChange={change} placeholder="Choisir…" error={errors.classeId} options={classOptions(classes)} />
          )}
        </div>
        <div className="form-actions">
          <button type="submit" className="btn btn-primary" disabled={sending}>
            {sending ? 'Envoi…' : 'Diffuser la circulaire'}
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

function Tracking({ id, onClose }) {
  const { data, loading, error, reload } = useAsync(() => getCirculaire(id), [id]);
  const [notice, setNotice] = useState('');
  const [failure, setFailure] = useState('');
  const [reminding, setReminding] = useState(false);

  async function remind() {
    setReminding(true);
    setFailure('');
    setNotice('');
    try {
      const { relances } = await remindCirculaire(id);
      setNotice(`${relances} relance${relances > 1 ? 's' : ''} envoyée${relances > 1 ? 's' : ''}.`);
    } catch (err) {
      setFailure(err.message);
    } finally {
      setReminding(false);
    }
  }

  return (
    <section className="panel" aria-labelledby="track-title">
      <DataState loading={loading} error={error} onRetry={reload}>
        {data && (
          <>
            <div className="case-head">
              <h2 id="track-title">Accusés de lecture : {data.titre}</h2>
              <button type="button" className="link-button" onClick={onClose}>
                Fermer
              </button>
            </div>
            {(() => {
              const lus = data.lecteurs.filter((l) => l.lu).length;
              const total = data.lecteurs.length;
              return (
                <>
                  <p>
                    <strong>
                      {lus} lu{lus > 1 ? 's' : ''} sur {total}
                    </strong>
                  </p>
                  <div className="bar-track" role="img" aria-label={`${lus} lecteurs sur ${total}`}>
                    <span className="bar-fill" style={{ width: total ? `${(lus / total) * 100}%` : '0%' }} />
                  </div>
                  {lus < total && (
                    <p>
                      <button type="button" className="btn btn-outline" onClick={remind} disabled={reminding}>
                        Relancer ceux qui n’ont pas lu
                      </button>
                    </p>
                  )}
                </>
              );
            })()}
            {notice && (
              <div className="notice" role="status">
                {notice}
              </div>
            )}
            {failure && (
              <div className="alert" role="alert">
                {failure}
              </div>
            )}
            <ul className="plain-list">
              {[...data.lecteurs].sort((a, b) => Number(a.lu) - Number(b.lu)).map((l) => (
                <li key={l.id} className="reader">
                  <span>{l.nom}</span>
                  {l.lu ? <Badge tone="ok">Lu le {formatDate(l.luLe)}</Badge> : <Badge tone="warn">Pas encore lu</Badge>}
                </li>
              ))}
            </ul>
          </>
        )}
      </DataState>
    </section>
  );
}

export default function CirculairesPage() {
  const classes = useAsync(listClasses);
  const { data, loading, error, reload } = useAsync(listCirculaires);
  const [adding, setAdding] = useState(false);
  const [tracking, setTracking] = useState(null);

  return (
    <>
      <PageHeader title="Circulaires" subtitle="Diffusez une information aux familles et suivez qui l’a lue.">
        {!adding && (
          <button type="button" className="btn btn-primary" onClick={() => setAdding(true)}>
            Nouvelle circulaire
          </button>
        )}
      </PageHeader>

      {adding && (
        <NewCircular classes={classes.data?.items ?? []} onClose={() => setAdding(false)} onDone={() => { setAdding(false); reload(); }} />
      )}
      {tracking && <Tracking key={tracking} id={tracking} onClose={() => setTracking(null)} />}

      <DataState loading={loading} error={error} onRetry={reload}>
        {data && (
          <div className="table-wrap">
            <table className="table">
              <caption className="sr-only">Circulaires diffusées</caption>
              <thead>
                <tr>
                  <th scope="col">Titre</th>
                  <th scope="col">Date</th>
                  <th scope="col">Lecture</th>
                  <th scope="col">
                    <span className="sr-only">Suivi</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((c) => (
                  <tr key={c.id}>
                    <td>{c.titre}</td>
                    <td>{formatDate(c.date)}</td>
                    <td>
                      {c.lus} / {c.destinataires}
                    </td>
                    <td className="cell-action">
                      <button type="button" className="link-button" onClick={() => setTracking(c.id)} aria-label={`Suivre les lectures de ${c.titre}`}>
                        Suivre les lectures
                      </button>
                    </td>
                  </tr>
                ))}
                {data.items.length === 0 && (
                  <tr>
                    <td colSpan={4} className="empty">
                      Aucune circulaire diffusée pour le moment.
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
