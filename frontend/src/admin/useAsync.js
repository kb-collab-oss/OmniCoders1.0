import { useCallback, useEffect, useRef, useState } from 'react';

// Charge des données et gère chargement / erreur. `reload()` relance la requête.
// L'argument `deps` relance aussi la requête (ex. un filtre qui change). Les réponses périmées sont ignorées.
export default function useAsync(fn, deps = []) {
  const [state, setState] = useState({ data: null, error: null, loading: true });
  const run = useRef(0);
  const fnRef = useRef(fn);
  fnRef.current = fn;

  const load = useCallback(() => {
    const id = ++run.current;
    setState((s) => ({ ...s, loading: true, error: null }));
    fnRef
      .current()
      .then((data) => id === run.current && setState({ data, error: null, loading: false }))
      .catch((error) => id === run.current && setState({ data: null, error, loading: false }));
  }, []);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    load();
    // Au démontage (ou avant le prochain chargement), la réponse en cours est ignorée.
    return () => {
      run.current += 1;
    };
  }, deps);
  return { ...state, reload: load };
}

export function useDebounced(value, delay = 250) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(t);
  }, [value, delay]);
  return debounced;
}
