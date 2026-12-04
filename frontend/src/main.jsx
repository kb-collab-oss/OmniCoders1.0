import React from 'react';
import ReactDOM from 'react-dom/client';

// Version minimale pour le build CI/CD
// Le vrai code (App.jsx, index.css) est dans la branche feature/frontend
ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <div style={{ padding: '50px', textAlign: 'center', fontFamily: 'sans-serif' }}>
      <h1>Carnet de Correspondance</h1>
      <p>Application en cours de construction...</p>
    </div>
  </React.StrictMode>
);