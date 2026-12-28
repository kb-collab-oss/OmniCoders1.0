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

export const formatDate = (iso) =>
  iso ? new Date(iso).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' }) : '—';

export const formatDateTime = (iso) =>
  iso
    ? new Date(iso).toLocaleString('fr-FR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })
    : '—';

// Liste déroulante avec libellé (même apparence que TextField). `options` : [{value, label}].
export function SelectField({ label, name, value, onChange, options, error, placeholder, id }) {
  const fieldId = id || `sel-${name}`;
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
export const today = () => new Date().toISOString().slice(0, 10);
