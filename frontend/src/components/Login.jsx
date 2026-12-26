import { useState } from 'react';
import { FaGraduationCap, FaLock, FaEnvelope } from 'react-icons/fa';
import toast from 'react-hot-toast';
import api from '../api';

export default function Login({ onLogin, onGoToRequest }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setIsLoading(true);

    try {
      const res = await api.post('/auth/login', { email, password });
      
      // On stocke les infos
      localStorage.setItem('token', res.data.token);
      localStorage.setItem('role', res.data.role);
      localStorage.setItem('email', res.data.email || '');
      localStorage.setItem('nom', res.data.nom || '');
      localStorage.setItem('prenom', res.data.prenom || '');
      localStorage.setItem('etablissement_id', res.data.etablissement_id || '');
      
      // Notification de succès
      toast.success('Connexion réussie ! Bienvenue.');
      
      // On passe au dashboard
      onLogin(res.data);
    } catch (err) {
      const errorMsg = err.response?.data?.error || 'Erreur de connexion au serveur';
      toast.error(errorMsg);
    } finally {
      setIsLoading(false);
    }
  }

  return (
        <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: 'var(--primary)', backgroundImage: 'linear-gradient(135deg, #1e1b4b 0%, #312e81 100%)', padding: '20px' }}>
      <div className="card" style={{ width: '100%', maxWidth: '400px', padding: '40px' }}>
        
        <div style={{ textAlign: 'center', marginBottom: '32px' }}>
          <div style={{ backgroundColor: 'var(--primary)', color: 'white', borderRadius: '12px', width: '56px', height: '56px', display: 'flex', justifyContent: 'center', alignItems: 'center', margin: '0 auto 16px auto' }}>
            <FaGraduationCap size={32} />
          </div>
          <h1 style={{ fontSize: '24px', fontWeight: 'bold', color: 'var(--primary)' }}>ÉduConnect</h1>
          <p style={{ fontSize: '14px', color: 'var(--text-muted)', marginTop: '4px' }}>Portail Super-Administrateur</p>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <label style={{ fontSize: '13px', fontWeight: '600', color: 'var(--text-main)' }}>Adresse Email</label>
            <div style={{ position: 'relative' }}>
              <FaEnvelope style={{ position: 'absolute', top: '14px', left: '14px', color: 'var(--text-muted)' }} />
              <input
                type="email"
                placeholder="superadmin@ecole.dz"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                disabled={isLoading}
                style={{ width: '100%', padding: '12px 12px 12px 40px', borderRadius: '8px', border: '1px solid var(--border-color)', fontSize: '14px', outline: 'none' }}
              />
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <label style={{ fontSize: '13px', fontWeight: '600', color: 'var(--text-main)' }}>Mot de passe</label>
            <div style={{ position: 'relative' }}>
              <FaLock style={{ position: 'absolute', top: '14px', left: '14px', color: 'var(--text-muted)' }} />
              <input
                type="password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                disabled={isLoading}
                style={{ width: '100%', padding: '12px 12px 12px 40px', borderRadius: '8px', border: '1px solid var(--border-color)', fontSize: '14px', outline: 'none' }}
              />
            </div>
          </div>

          <button type="submit" className="btn btn-primary" disabled={isLoading} style={{ marginTop: '8px', padding: '12px', fontSize: '15px', justifyContent: 'center', opacity: isLoading ? 0.7 : 1 }}>
            {isLoading ? 'Connexion en cours...' : 'Se connecter'}
          </button>
          <p style={{ textAlign: 'center', fontSize: '13px', color: 'var(--text-muted)', marginTop: '16px' }}>
  Pas encore de compte ?{' '}
  <button type="button" onClick={() => onGoToRequest?.()} style={{ background: 'none', border: 'none', color: 'var(--primary)', fontWeight: '600', cursor: 'pointer' }}>
    Demander un compte
  </button>
</p>
        </form>
      </div>
    </div>
  );
}