import { useState } from 'react';
import { FaGraduationCap, FaLock, FaEnvelope, FaShieldAlt } from 'react-icons/fa';
import toast from 'react-hot-toast';
import api from '../api';

export default function Login({ onLogin, onGoToRequest }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  // 2FA
  const [step, setStep] = useState('credentials'); // 'credentials' | '2fa'
  const [tempToken, setTempToken] = useState(null);
  const [totpCode, setTotpCode] = useState('');

  function stockerEtConnecter(data) {
    localStorage.setItem('token', data.token);
    localStorage.setItem('role', data.role);
    localStorage.setItem('email', data.email || '');
    localStorage.setItem('nom', data.nom || '');
    localStorage.setItem('prenom', data.prenom || '');
    localStorage.setItem('etablissement_id', data.etablissement_id || '');
    onLogin(data);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setIsLoading(true);

    try {
      const res = await api.post('/auth/login', { email, password });

      if (res.data.requires2FA) {
        setTempToken(res.data.tempToken);
        setStep('2fa');
        toast('Entrez le code à 6 chiffres de votre application 2FA', { icon: '🔐' });
        return;
      }

      toast.success('Connexion réussie ! Bienvenue.');
      stockerEtConnecter(res.data);
    } catch (err) {
      const errorMsg = err.response?.data?.error || 'Erreur de connexion au serveur';
      toast.error(errorMsg);
    } finally {
      setIsLoading(false);
    }
  }

  async function handleVerify2FA(e) {
    e.preventDefault();
    setIsLoading(true);

    try {
      const res = await api.post('/auth/2fa/verify', {
        tempToken,
        code: totpCode,
      });

      toast.success('2FA validée — bienvenue !');
      stockerEtConnecter(res.data);
    } catch (err) {
      const errorMsg = err.response?.data?.error || 'Code invalide';
      toast.error(errorMsg);
    } finally {
      setIsLoading(false);
    }
  }

  function handleRetour() {
    setStep('credentials');
    setTotpCode('');
    setTempToken(null);
  }

  return (
    <div style={{
      minHeight: '100vh',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: 'var(--primary)',
      backgroundImage: 'linear-gradient(135deg, #1e1b4b 0%, #312e81 100%)',
      padding: '20px',
    }}>
      <div className="card" style={{ width: '100%', maxWidth: '400px', padding: '40px' }}>

        <div style={{ textAlign: 'center', marginBottom: '32px' }}>
          <div style={{
            backgroundColor: 'var(--primary)',
            color: 'white',
            borderRadius: '12px',
            width: '56px',
            height: '56px',
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            margin: '0 auto 16px auto',
          }}>
            {step === '2fa' ? <FaShieldAlt size={28} /> : <FaGraduationCap size={32} />}
          </div>
          <h1 style={{ fontSize: '24px', fontWeight: 'bold', color: 'var(--primary)' }}>
            ÉduConnect
          </h1>
          <p style={{ fontSize: '14px', color: 'var(--text-muted)', marginTop: '4px' }}>
            {step === '2fa' ? 'Vérification en deux étapes' : 'Portail Super-Administrateur'}
          </p>
        </div>

        {step === 'credentials' ? (
          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <label style={{ fontSize: '13px', fontWeight: '600', color: 'var(--text-main)' }}>
                Adresse Email
              </label>
              <div style={{ position: 'relative' }}>
                <FaEnvelope style={{ position: 'absolute', top: '14px', left: '14px', color: 'var(--text-muted)' }} />
                <input
                  type="email"
                  placeholder="super@ecole.test"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  disabled={isLoading}
                  style={{
                    width: '100%',
                    padding: '12px 12px 12px 40px',
                    borderRadius: '8px',
                    border: '1px solid var(--border-color)',
                    fontSize: '14px',
                    outline: 'none',
                  }}
                />
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <label style={{ fontSize: '13px', fontWeight: '600', color: 'var(--text-main)' }}>
                Mot de passe
              </label>
              <div style={{ position: 'relative' }}>
                <FaLock style={{ position: 'absolute', top: '14px', left: '14px', color: 'var(--text-muted)' }} />
                <input
                  type="password"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  disabled={isLoading}
                  style={{
                    width: '100%',
                    padding: '12px 12px 12px 40px',
                    borderRadius: '8px',
                    border: '1px solid var(--border-color)',
                    fontSize: '14px',
                    outline: 'none',
                  }}
                />
              </div>
            </div>

            <button
              type="submit"
              className="btn btn-primary"
              disabled={isLoading}
              style={{
                marginTop: '8px',
                padding: '12px',
                fontSize: '15px',
                justifyContent: 'center',
                opacity: isLoading ? 0.7 : 1,
              }}
            >
              {isLoading ? 'Connexion en cours...' : 'Se connecter'}
            </button>

            <p style={{ textAlign: 'center', fontSize: '13px', color: 'var(--text-muted)', marginTop: '8px' }}>
              Pas encore de compte ?{' '}
              <button
                type="button"
                onClick={() => onGoToRequest?.()}
                style={{
                  background: 'none',
                  border: 'none',
                  color: 'var(--primary)',
                  fontWeight: '600',
                  cursor: 'pointer',
                  fontSize: '13px',
                }}
              >
                Demander un compte
              </button>
            </p>
          </form>
        ) : (
          <form onSubmit={handleVerify2FA} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <p style={{ textAlign: 'center', fontSize: '13px', color: 'var(--text-muted)' }}>
              Entrez le code à 6 chiffres généré par votre application
              d'authentification (Google Authenticator, Authy…)
            </p>

            <input
              type="text"
              inputMode="numeric"
              maxLength={6}
              placeholder="123456"
              value={totpCode}
              onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, ''))}
              required
              autoFocus
              disabled={isLoading}
              style={{
                padding: '14px',
                fontSize: '20px',
                textAlign: 'center',
                letterSpacing: '8px',
                borderRadius: '8px',
                border: '1px solid var(--border-color)',
                outline: 'none',
                fontFamily: 'monospace',
              }}
            />

            <button
              type="submit"
              className="btn btn-primary"
              disabled={isLoading || totpCode.length !== 6}
              style={{
                padding: '12px',
                justifyContent: 'center',
                fontSize: '15px',
                opacity: (isLoading || totpCode.length !== 6) ? 0.7 : 1,
              }}
            >
              {isLoading ? 'Vérification...' : 'Valider le code'}
            </button>

            <button
              type="button"
              onClick={handleRetour}
              disabled={isLoading}
              style={{
                background: 'none',
                border: 'none',
                color: 'var(--text-muted)',
                fontSize: '13px',
                cursor: 'pointer',
                alignSelf: 'center',
              }}
            >
              ← Retour
            </button>
          </form>
        )}
      </div>
    </div>
  );
}