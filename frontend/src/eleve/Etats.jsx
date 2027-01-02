// Petits composants partagés : chargement, erreur, état vide.

export function Chargement({ texte = 'Chargement…' }) {
  return (
    <p className="ev-etat" role="status">
      {texte}
    </p>
  );
}

export function Erreur({ message, onRetry }) {
  return (
    <div className="ev-etat ev-etat-erreur" role="alert">
      <p>{message}</p>
      {onRetry && (
        <button type="button" className="ev-btn ev-btn-secondaire" onClick={onRetry}>
          Réessayer
        </button>
      )}
    </div>
  );
}

export function Vide({ children }) {
  return <p className="ev-etat ev-etat-vide">{children}</p>;
}

// Affiche chargement / erreur, puis les enfants quand les données sont prêtes.
export function Donnees({ requete, children }) {
  if (requete.chargement && !requete.donnees) return <Chargement />;
  if (requete.erreur) return <Erreur message={requete.erreur} onRetry={requete.recharger} />;
  return children(requete.donnees);
}
