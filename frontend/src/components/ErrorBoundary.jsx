import { Component } from 'react';

// Affiche un message au lieu d'une page blanche si un morceau de l'interface ne peut pas se charger
// (par exemple un fichier chargé à la demande quand le réseau coupe).
export default class ErrorBoundary extends Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div role="alert" style={{ padding: '2rem', textAlign: 'center' }}>
        <p>Cette page n’a pas pu se charger. Vérifiez votre connexion puis réessayez.</p>
        <button type="button" onClick={() => window.location.reload()}>
          Recharger la page
        </button>
      </div>
    );
  }
}
