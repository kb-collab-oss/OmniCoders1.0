import { useState } from 'react';

const normaliser = (t) => String(t ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();

// Enseignants de la matière choisie, dont le nom ou le prénom commence par la saisie.
export function filtrerEnseignants(teachers, matiere, debut = '') {
  const cible = normaliser(matiere);
  const saisie = normaliser(debut);
  return teachers.filter((t) => {
    const enseigne = !cible || t.specialites === undefined || String(t.specialites ?? '').split(/[,;/]/).some((s) => normaliser(s) === cible);
    return enseigne && (!saisie || [t.nom, t.prenom].some((n) => normaliser(n).startsWith(saisie)));
  });
}

// Un seul champ : un clic ouvre la liste, les lettres tapées la filtrent.
export default function TeacherField({ id, teachers, matiere, value, onChange, error }) {
  const [saisie, setSaisie] = useState('');
  const [ouvert, setOuvert] = useState(false);
  const [actif, setActif] = useState(0);
  const liste = filtrerEnseignants(teachers, matiere, saisie);
  const nom = (t) => `${t.nom} ${t.prenom}`;
  const choisi = teachers.find((t) => String(t.id) === value);
  const envoyer = (v) => onChange({ target: { name: 'enseignantId', value: v } });
  const choisir = (t) => {
    envoyer(String(t.id));
    setSaisie('');
    setOuvert(false);
  };
  const clavier = (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      setOuvert(true);
      setActif((i) => Math.max(0, Math.min(liste.length - 1, i + (e.key === 'ArrowDown' ? 1 : -1))));
    } else if (e.key === 'Enter' && ouvert) {
      e.preventDefault();
      if (liste[actif]) choisir(liste[actif]);
    } else if (e.key === 'Escape') setOuvert(false);
  };
  return (
    <div className="field" style={{ position: 'relative' }}>
      <label htmlFor={id}>Enseignant</label>
      <input id={id} role="combobox" aria-expanded={ouvert} aria-controls={`${id}-liste`} aria-invalid={Boolean(error)}
        aria-activedescendant={ouvert && liste[actif] ? `${id}-${liste[actif].id}` : undefined}
        autoComplete="off" placeholder="Choisir…" value={choisi ? nom(choisi) : saisie}
        onClick={() => setOuvert(true)} onBlur={() => setOuvert(false)} onKeyDown={clavier}
        onChange={(e) => { setSaisie(e.target.value); setActif(0); setOuvert(true); envoyer(''); }} />
      {ouvert && (
        <ul id={`${id}-liste`} role="listbox" style={{ position: 'absolute', top: '100%', left: 0, right: 0, zIndex: 20, maxHeight: 220, overflowY: 'auto', margin: 0, padding: 0, listStyle: 'none', background: '#fff', color: '#0f172a', border: '1px solid #cbd5e1', borderRadius: 8 }}>
          {liste.length === 0 && <li style={{ padding: '8px 12px' }}>Aucun enseignant trouvé</li>}
          {liste.map((t, i) => (
            <li key={t.id} id={`${id}-${t.id}`} role="option" aria-selected={i === actif} style={{ padding: '8px 12px', cursor: 'pointer', background: i === actif ? '#e0e7ff' : undefined }}
              onMouseDown={(e) => { e.preventDefault(); choisir(t); }}>
              {nom(t)}
            </li>
          ))}
        </ul>
      )}
      {error && <p className="field-error">{error}</p>}
    </div>
  );
}
