import { useState } from 'react';
import { decideJustificatif, listJustificatifs } from '../services/adminService';
import useAsync from './useAsync';
import { Badge, DataState, PageHeader, formatDate } from './ui';

const STATUTS = { en_attente: ['En attente', 'warn'], justifiee: ['Justifiée', 'ok'], refusee: ['Refusée', 'off'] };

function Item({ j, onDone }) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function decide(statut) {
    setBusy(true);
    setError('');
    try {
      await decideJustificatif(j.id, { statut_justification: statut });
      onDone();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  const [label, tone] = STATUTS[j.statut] ?? [j.statut, 'neutral'];
  return (
    <li className="case">
      <div className="case-head">
        <p>
          <strong>{j.eleve}</strong> <span className="muted">({j.classe})</span>
        </p>
        <Badge tone={tone}>{label}</Badge>
      </div>
      <p>
        Absence du {formatDate(j.dateAbsence)} · transmis par {j.parent}
      </p>
      <p className="case-text">« {j.motif} »</p>

      {j.statut === 'en_attente' && (
        <div className="form-actions">
          <button type="button" className="btn btn-primary" disabled={busy} onClick={() => decide('justifiee')} aria-label={`Valider le justificatif de ${j.eleve}`}>
            Valider
          </button>
          <button type="button" className="btn btn-outline" disabled={busy} onClick={() => decide('refusee')} aria-label={`Refuser le justificatif de ${j.eleve}`}>
            Refuser
          </button>
        </div>
      )}
      {error && (
        <div className="alert" role="alert">
          {error}
        </div>
      )}
    </li>
  );
}

export default function JustificatifsPage() {
  const [statut, setStatut] = useState('en_attente');
  const { data, loading, error, reload } = useAsync(() => listJustificatifs({ statut: statut || undefined }), [statut]);

  return (
    <>
      <PageHeader title="Justificatifs d’absence" subtitle="Acceptez ou refusez les justificatifs envoyés par les parents." />
      <div className="tabs" role="group" aria-label="Filtrer par statut">
        {[['en_attente', 'En attente'], ['justifiee', 'Justifiées'], ['refusee', 'Refusées'], ['', 'Tous']].map(([value, label]) => (
          <button key={value} type="button" className={`tab ${statut === value ? 'tab-active' : ''}`} aria-pressed={statut === value} onClick={() => setStatut(value)}>
            {label}
          </button>
        ))}
      </div>
      <DataState loading={loading} error={error} onRetry={reload}>
        {data && (
          <ul className="cases">
            {data.items.map((j) => (
              <Item key={j.id} j={j} onDone={reload} />
            ))}
            {data.items.length === 0 && <li className="empty-state">Aucun justificatif dans cette liste.</li>}
          </ul>
        )}
      </DataState>
    </>
  );
}
