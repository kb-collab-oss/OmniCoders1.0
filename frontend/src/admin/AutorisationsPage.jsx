import { useState } from 'react';
import { createAutorisation, getAutorisation, listAutorisations, listClasses } from '../services/adminService';
import TextField from '../components/TextField';
import useAsync from './useAsync';
import { Badge, DataState, PageHeader, SelectField, classOptions, csvCell, formatDate, today } from './ui';

const STATUTS = { signee: ['Signée', 'ok'], en_attente: ['En attente', 'warn'], refusee: ['Refusée', 'off'] };

function NewPermission({ classes, onDone, onClose }) {
  const [values, setValues] = useState({ titre: '', description: '', date_limite: '', classeId: '' });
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
    if (!values.titre.trim()) found.titre = 'Le titre est obligatoire.';
    if (!values.date_limite) found.date_limite = 'La date limite est obligatoire.';
    else if (values.date_limite < today()) found.date_limite = 'La date limite ne peut pas être passée.';
    if (!values.classeId) found.classeId = 'Choisissez la classe concernée.';
    setErrors(found);
    if (Object.keys(found).length) return;
    setSaving(true);
    try {
      await createAutorisation({ ...values, titre: values.titre.trim(), description: values.description.trim(), classeId: Number(values.classeId) });
      onDone();
    } catch (err) {
      setServerError(err.message);
      setSaving(false);
    }
  }

  return (
    <section className="panel" aria-labelledby="perm-new">
      <h2 id="perm-new">Nouvelle autorisation de sortie</h2>
      <form onSubmit={handleSubmit} noValidate className="inline-form">
        <TextField label="Titre" name="titre" value={values.titre} onChange={change} error={errors.titre} />
        <TextField label="Description" name="description" value={values.description} onChange={change} />
        <TextField label="Date limite de réponse" name="date_limite" type="date" value={values.date_limite} onChange={change} error={errors.date_limite} />
        <SelectField label="Classe concernée" name="classeId" id="perm-classe" value={values.classeId} onChange={change} placeholder="Choisir…" error={errors.classeId} options={classOptions(classes)} />
        <div className="form-actions">
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? 'Création…' : 'Envoyer aux parents'}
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

// BOM UTF-8 (\uFEFF) : sans lui, Excel sous Windows affiche mal les accents.
export const buildCsv = (a) =>
  `\uFEFF${[csvCell('Élèves autorisés'), ...a.eleves.filter((e) => e.statut === 'signee').map((e) => csvCell(e.nom))].join('\r\n')}`;

function exportCsv(a) {
  const blob = new Blob([buildCsv(a)], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `autorisations-${a.id}.csv`;
  link.click();
  // Libérer l'adresse tout de suite peut annuler le téléchargement sur certains navigateurs.
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function Detail({ id, onClose }) {
  const { data, loading, error, reload } = useAsync(() => getAutorisation(id), [id]);
  return (
    <section className="panel" aria-labelledby="perm-detail">
      <DataState loading={loading} error={error} onRetry={reload}>
        {data && (
          <>
            <div className="case-head">
              <h2 id="perm-detail">
                {data.titre}
              </h2>
              <button type="button" className="link-button" onClick={onClose}>
                Fermer
              </button>
            </div>
            <p>
              {data.description} Réponse avant le {formatDate(data.date_limite)}. {data.signees} signée{data.signees > 1 ? 's' : ''}, {data.refusees} refusée{data.refusees > 1 ? 's' : ''},{' '}
              {data.total - data.signees - data.refusees} en attente.
            </p>
            <ul className="plain-list">
              {data.eleves.map((e) => (
                <li key={e.id} className="reader">
                  <span>{e.nom}</span>
                  <Badge tone={(STATUTS[e.statut] ?? [])[1] ?? 'neutral'}>{(STATUTS[e.statut] ?? [])[0] ?? e.statut}</Badge>
                </li>
              ))}
            </ul>
            <button type="button" className="btn btn-outline" onClick={() => exportCsv(data)} disabled={data.signees === 0}>
              Exporter la liste des élèves autorisés (CSV)
            </button>
          </>
        )}
      </DataState>
    </section>
  );
}

export default function AutorisationsPage() {
  const classes = useAsync(listClasses);
  const { data, loading, error, reload } = useAsync(listAutorisations);
  const [adding, setAdding] = useState(false);
  const [openId, setOpenId] = useState(null);

  return (
    <>
      <PageHeader title="Autorisations de sortie" subtitle="Créez une autorisation et suivez les signatures des parents.">
        {!adding && (
          <button type="button" className="btn btn-primary" onClick={() => setAdding(true)}>
            Nouvelle autorisation
          </button>
        )}
      </PageHeader>

      {adding && <NewPermission classes={classes.data?.items ?? []} onClose={() => setAdding(false)} onDone={() => { setAdding(false); reload(); }} />}
      {openId && <Detail key={openId} id={openId} onClose={() => setOpenId(null)} />}

      <DataState loading={loading} error={error} onRetry={reload}>
        {data && (
          <div className="table-wrap">
            <table className="table">
              <caption className="sr-only">Autorisations de sortie</caption>
              <thead>
                <tr>
                  <th scope="col">Sortie</th>
                  <th scope="col">Date limite</th>
                  <th scope="col">Signatures</th>
                  <th scope="col">
                    <span className="sr-only">Détail</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((a) => (
                  <tr key={a.id}>
                    <td>
                      {a.titre}
                    </td>
                    <td>{formatDate(a.date_limite)}</td>
                    <td>
                      {a.signees} / {a.total}
                      {a.refusees > 0 && <span className="muted"> · {a.refusees} refus</span>}
                    </td>
                    <td className="cell-action">
                      <button type="button" className="link-button" onClick={() => setOpenId(a.id)} aria-label={`Voir les signatures de ${a.titre}`}>
                        Voir les signatures
                      </button>
                    </td>
                  </tr>
                ))}
                {data.items.length === 0 && (
                  <tr>
                    <td colSpan={4} className="empty">
                      Aucune autorisation de sortie pour le moment.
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
