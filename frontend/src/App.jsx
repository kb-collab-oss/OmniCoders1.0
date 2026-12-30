import { useState } from 'react';
import { Toaster } from 'react-hot-toast';
import Login from './components/Login';
import SuperAdminDashboard from './components/SuperAdminDashboard';
import RequestAccount from './components/RequestAccount';
import ParentApp from './parent/ParentApp';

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

  // State pour basculer entre Login et RequestAccount (page publique)
  const [showRequest, setShowRequest] = useState(false);

  const handleLogin = (userData) => setUser(userData);

  const handleLogout = () => {
    localStorage.clear();
    setUser(null);
    setShowRequest(false);
  };

  return (
    <>
      <Toaster position="top-right" reverseOrder={false} />

      {showRequest ? (
        <RequestAccount onBack={() => setShowRequest(false)} />
      ) : !user ? (
        <Login
          onLogin={handleLogin}
          onGoToRequest={() => setShowRequest(true)}
        />
      ) : user.role === 'super_admin' ? (
        <SuperAdminDashboard onLogout={handleLogout} />
      ) : user.role === 'parent' ? (
        <ParentApp onLogout={handleLogout} />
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
      )}
    </>
  );
}