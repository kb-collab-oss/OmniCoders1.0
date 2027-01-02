import { lazy, Suspense, useState } from 'react';
import { Toaster } from 'react-hot-toast';
import Landing from './components/Landing';
import Login from './components/Login';
import SuperAdminDashboard from './components/SuperAdminDashboard';
import RequestAccount from './components/RequestAccount';
import EleveApp from './eleve/EleveApp';
import ErrorBoundary from './components/ErrorBoundary';

// Chargé à la demande : les styles de l'administration ne touchent pas les autres espaces au démarrage.
const AdminApp = lazy(() => import('./admin/AdminApp'));
const EnseignantApp = lazy(() => import('./enseignant/EnseignantApp'));

export default function App() {
  const [user, setUser] = useState(() => {
    const token = localStorage.getItem('token');
    const role = localStorage.getItem('role');
    if (!token || !role) return null;
    return {
      token,
      role,
      email: localStorage.getItem('email'),
      nom: localStorage.getItem('nom'),
      prenom: localStorage.getItem('prenom'),
      etablissement_id: localStorage.getItem('etablissement_id'),
    };
  });

  const [publicView, setPublicView] = useState('landing');

  const handleLogin = (userData) => setUser(userData);

  const handleLogout = () => {
    localStorage.clear();
    setUser(null);
    setPublicView('landing');
  };

  return (
    <>
      <Toaster position="top-right" reverseOrder={false} />

      {user ? (
        user.role === 'super_admin' ? (
          <SuperAdminDashboard onLogout={handleLogout} />
        ) : user.role === 'administration' ? (
          <ErrorBoundary>
            <Suspense fallback={<p>Chargement…</p>}>
              <AdminApp user={user} onLogout={handleLogout} />
            </Suspense>
          </ErrorBoundary>
        ) : user.role === 'enseignant' ? (
          <ErrorBoundary>
            <Suspense fallback={<p>Chargement…</p>}>
              <EnseignantApp user={user} onLogout={handleLogout} />
            </Suspense>
          </ErrorBoundary>
        ) : user.role === 'eleve' ? (
          <EleveApp onLogout={handleLogout} />
        ) : (
          <div style={{ padding: '50px', textAlign: 'center' }}>
            <h1>Rôle non pris en charge.</h1>
            <p style={{ color: '#64748b', marginTop: '8px' }}>
              Rôle détecté : <strong>{user.role}</strong>
            </p>
            <button
              onClick={handleLogout}
              className="btn btn-primary"
              style={{ marginTop: '20px', justifyContent: 'center' }}
            >
              Se déconnecter
            </button>
          </div>
        )
      ) : publicView === 'landing' ? (
        <Landing
          onLoginClick={() => setPublicView('login')}
          onRegisterClick={() => setPublicView('request')}
        />
      ) : publicView === 'login' ? (
        <Login
          onLogin={handleLogin}
          onGoToRequest={() => setPublicView('request')}
          onBackHome={() => setPublicView('landing')}
        />
      ) : (
        <RequestAccount onBack={() => setPublicView('login')} />
      )}
    </>
  );
}