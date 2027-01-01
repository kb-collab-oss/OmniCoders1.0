import { useState } from 'react';
import { FaEye, FaEyeSlash, FaBookOpen, FaShieldAlt } from 'react-icons/fa';
import toast from 'react-hot-toast';
import api from '../api';

export default function Login({ onLogin, onGoToRequest, onBackHome }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const [step, setStep] = useState('credentials');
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
      toast.error(err.response?.data?.error || 'Erreur de connexion au serveur');
    } finally {
      setIsLoading(false);
    }
  }

  async function handleVerify2FA(e) {
    e.preventDefault();
    setIsLoading(true);
    try {
      const res = await api.post('/auth/2fa/verify', { tempToken, code: totpCode });
      toast.success('2FA validée — bienvenue !');
      stockerEtConnecter(res.data);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Code invalide');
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
    <div className="auth-split-page">
      <div className="auth-left-panel">
        <div className="auth-circle auth-circle-1" />
        <div className="auth-circle auth-circle-2" />
        <div className="auth-circle auth-circle-3" />

        <button
          type="button"
          onClick={() => onBackHome?.()}
          className="auth-brand"
          style={{ background: 'none', border: 'none', cursor: onBackHome ? 'pointer' : 'default' }}
        >
          <span className="auth-brand-icon">
            {step === '2fa' ? <FaShieldAlt size={18} /> : <FaBookOpen size={18} />}
          </span>
          <span>Carnet de correspondance</span>
        </button>

        <div className="auth-left-text">
          <h1>{step === '2fa' ? 'Vérification en deux étapes' : 'Bon retour parmi nous'}</h1>
          <p>
            {step === '2fa'
              ? "Entrez le code généré par votre application d'authentification."
              : 'Retrouvez les notes, les messages et le suivi de votre établissement.'}
          </p>
        </div>

        <svg className="auth-wave" viewBox="0 0 1440 180" preserveAspectRatio="none">
          <path fill="rgba(255,255,255,0.10)" d="M0,80 C320,160 640,0 960,80 C1200,140 1340,100 1440,60 L1440,180 L0,180 Z" />
          <path fill="rgba(0,10,60,0.35)" d="M0,120 C360,40 720,170 1080,90 C1260,50 1360,90 1440,110 L1440,180 L0,180 Z" />
        </svg>
      </div>

      <div className="auth-right-panel">
        <div className="auth-form-box">
          {step === 'credentials' ? (
            <>
              <h2 className="auth-title">Connexion</h2>
              <p className="auth-subtitle">
                Accédez au carnet de correspondance de votre établissement.
              </p>

              <form onSubmit={handleSubmit} className="auth-form">
                <div className="auth-field">
                  <label htmlFor="email">Adresse e-mail</label>
                  <input id="email" type="email" value={email}
                    onChange={(e) => setEmail(e.target.value)} required disabled={isLoading} autoComplete="email" />
                </div>

                <div className="auth-field">
                  <label htmlFor="password">Mot de passe</label>
                  <div className="auth-password-wrap">
                    <input id="password" type={showPassword ? 'text' : 'password'} value={password}
                      onChange={(e) => setPassword(e.target.value)} required disabled={isLoading} autoComplete="current-password" />
                    <button type="button" className="auth-show-btn" onClick={() => setShowPassword((v) => !v)} tabIndex={-1}>
                      {showPassword ? <><FaEyeSlash size={13} /> Masquer</> : <><FaEye size={13} /> Afficher</>}
                    </button>
                  </div>
                </div>

                <button type="submit" className="auth-submit-btn" disabled={isLoading}>
                  {isLoading ? 'Connexion en cours...' : 'Se connecter'}
                </button>
              </form>

              <p className="auth-footer-text">
                Pas encore de compte ?{' '}
                <button type="button" onClick={() => onGoToRequest?.()} className="auth-link-btn">
                  Créer mon compte
                </button>
              </p>
            </>
          ) : (
            <>
              <h2 className="auth-title">Vérification</h2>
              <p className="auth-subtitle">
                Entrez le code à 6 chiffres généré par votre application d'authentification.
              </p>

              <form onSubmit={handleVerify2FA} className="auth-form">
                <div className="auth-field">
                  <label htmlFor="totp">Code de sécurité (2FA)</label>
                  <input id="totp" type="text" inputMode="numeric" maxLength={6} placeholder="123456"
                    value={totpCode} onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, ''))}
                    required autoFocus disabled={isLoading}
                    style={{ textAlign: 'center', letterSpacing: '8px', fontSize: '20px', fontFamily: 'monospace' }} />
                </div>

                <button type="submit" className="auth-submit-btn" disabled={isLoading || totpCode.length !== 6}>
                  {isLoading ? 'Vérification...' : 'Valider le code'}
                </button>

                <button type="button" onClick={handleRetour} className="auth-back-link" disabled={isLoading}>
                  ← Retour à la connexion
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}