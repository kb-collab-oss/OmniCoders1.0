import { useState } from 'react';
import { Toaster } from 'react-hot-toast';
import Login from './components/Login';
import SuperAdminDashboard from './components/SuperAdminDashboard';

export default function App() {
  // On vérifie si un token existe déjà dans le navigateur
  const [user, setUser] = useState(() => {
    const token = localStorage.getItem('token');
    const role = localStorage.getItem('role');
    return token && role ? { token, role } : null;
  });

  const handleLogin = (userData) => setUser(userData);

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('role');
    setUser(null); // Redirige automatiquement vers le Login
  };

  return (
    <>
      {/* Conteneur pour les notifications interactives */}
      <Toaster position="top-right" reverseOrder={false} />
      
      {!user ? (
        <Login onLogin={handleLogin} />
      ) : user.role === 'super_admin' ? (
        <SuperAdminDashboard onLogout={handleLogout} />
      ) : (
        <div style={{ padding: '50px', textAlign: 'center' }}>Rôle non pris en charge.</div>
      )}
    </>
  );
}