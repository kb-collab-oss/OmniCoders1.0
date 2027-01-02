import { useId } from 'react';

// Petits éléments d'interface partagés par les écrans d'administration.
export function PageHeader({ title, subtitle, children }) {
  return (
    <header className="page-head">
      <div>
        <h1>{title}</h1>
        {subtitle && <p className="page-sub">{subtitle}</p>}
      </div>
      {children && <div className="page-actions">{children}</div>}
    </header>
  );
}

// Affiche chargement / erreur à la place du contenu.
export function DataState({ loading, error, onRetry, children }) {
  if (loading) return <p className="status-message" role="status">Chargement…</p>;
  if (error) {
    return (
      <div className="alert" role="alert">
        {error.message}{' '}
        {onRetry && (
          <button type="button" className="link-button" onClick={onRetry}>
            Réessayer
          </button>
        )}
      </div>
    );
  }
  return children;
}

export function Badge({ tone = 'neutral', children }) {
  return <span className={`badge badge-${tone}`}>{children}</span>;
}

// « 2026-12-10 » est lu comme une date locale (et non minuit UTC) pour ne pas décaler d'un jour.
function parseDate(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso));
  const d = m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : new Date(iso);
  return Number.isNaN(d.getTime()) ? null : d;
}

export const formatDate = (iso) => {
  const d = iso ? parseDate(iso) : null;
  return d ? d.toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' }) : '—';
};

export const formatDateTime = (iso) => {
  const d = iso ? new Date(iso) : null;
  return d && !Number.isNaN(d.getTime())
    ? d.toLocaleString('fr-FR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })
    : '—';
};

// Liste déroulante avec libellé (même apparence que TextField). `options` : [{value, label}].
export function SelectField({ label, name, value, onChange, options, error, placeholder, id }) {
  const autoId = useId();
  const fieldId = id || autoId;
  return (
    <div className="field">
      <label htmlFor={fieldId}>{label}</label>
      <div className="field-control">
        <select
          id={fieldId}
          name={name}
          value={value}
          onChange={onChange}
          aria-invalid={error ? 'true' : undefined}
          aria-describedby={error ? `${fieldId}-error` : undefined}
        >
          {placeholder && <option value="">{placeholder}</option>}
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </div>
      {error && (
        <p id={`${fieldId}-error`} className="field-error">
          {error}
        </p>
      )}
    </div>
  );
}

export const classOptions = (classes) => classes.map((c) => ({ value: String(c.id), label: c.nom }));
const two = (n) => String(n).padStart(2, '0');
// Date du jour dans le fuseau de l'utilisateur (toISOString donnerait la date UTC, donc la veille après minuit à UTC+1).
export const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
};

// Année scolaire en cours : de septembre à août (« 2026-2027 » en janvier 2027).
export const anneeScolaire = (d = new Date()) => {
  const debut = d.getMonth() >= 8 ? d.getFullYear() : d.getFullYear() - 1;
  return `${debut}-${debut + 1}`;
};

// Cellule CSV : guillemets doublés, et apostrophe devant =, +, -, @, tabulation ou retour chariot
// pour qu'Excel n'exécute pas une valeur comme une formule.
export function csvCell(value) {
  let text = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return `"${text.replaceAll('"', '""')}"`;
}
