import { getStats } from '../services/adminService';
import useAsync from './useAsync';
import { DataState, PageHeader, formatDateTime } from './ui';

const KPIS = [
  { key: 'eleves', label: 'Élèves' },
  { key: 'enseignants', label: 'Enseignants' },
  { key: 'parents', label: 'Parents' },
  { key: 'tauxActivationParents', label: 'Parents ayant activé leur compte', suffix: ' %' },
  { key: 'absencesSemaine', label: 'Absences cette semaine' },
];

export default function AdminDashboard() {
  const { data, loading, error, reload } = useAsync(getStats);

  return (
    <>
      <PageHeader title="Tableau de bord" subtitle="Vue d’ensemble de l’établissement." />
      <DataState loading={loading} error={error} onRetry={reload}>
        {data && (
          <>
            <ul className="kpi-grid">
              {KPIS.map((k) => (
                <li key={k.key} className="kpi">
                  <p className="kpi-value">
                    {data[k.key]}
                    {k.suffix}
                  </p>
                  <p className="kpi-label">{k.label}</p>
                </li>
              ))}
            </ul>

            <div className="two-cols">
              <section className="panel" aria-labelledby="abs-title">
                <h2 id="abs-title">Taux d’absentéisme par classe</h2>
                <ul className="bars">
                  {data.absenteisme.map((c) => (
                    <li key={c.classe}>
                      <span className="bar-label">{c.classe}</span>
                      <span className="bar-track">
                        <span className="bar-fill" style={{ width: `${Math.min(c.taux * 8, 100)}%` }} />
                      </span>
                      <span className="bar-value">{String(c.taux).replace('.', ',')} %</span>
                    </li>
                  ))}
                </ul>
              </section>

              <section className="panel" aria-labelledby="act-title">
                <h2 id="act-title">Activité récente</h2>
                <ul className="activity">
                  {data.activite.map((a) => (
                    <li key={a.id}>
                      <p>
                        <strong>{a.acteur}</strong> — {a.cible}
                      </p>
                      <p className="muted">{formatDateTime(a.date)}</p>
                    </li>
                  ))}
                </ul>
              </section>
            </div>
          </>
        )}
      </DataState>
    </>
  );
}
