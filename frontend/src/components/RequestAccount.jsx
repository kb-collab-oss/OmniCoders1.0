import { useState } from 'react';
import { FaUserPlus, FaEnvelope, FaUser, FaIdCard } from 'react-icons/fa';
import toast from 'react-hot-toast';
import api from '../api';

export default function RequestAccount({ onBack }) {
  const [form, setForm] = useState({
    etablissement_code: 'OLIV-01',
    nom: '',
    prenom: '',
    email: '',
    role_demande: 'parent',
  });
  const [isLoading, setIsLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setIsLoading(true);
    try {
      await api.post('/requests', form);
      toast.success('Demande envoyée !');
      setSuccess(true);
    } catch (err) {
      toast.error(err.response?.data?.error || "Erreur lors de l'envoi");
    } finally {
      setIsLoading(false);
    }
  }

  if (success) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'linear-gradient(135deg, #1e1b4b 0%, #312e81 100%)', padding: '20px' }}>
        <div className="card" style={{ width: '100%', maxWidth: '420px', padding: '40px', textAlign: 'center' }}>
          <h2 style={{ color: 'var(--primary)', marginBottom: '12px' }}>Demande envoyée ✅</h2>
          <p style={{ color: 'var(--text-muted)', fontSize: '14px' }}>
            Un administrateur va examiner votre demande. Vous recevrez votre mot de passe temporaire après approbation.
          </p>
          <button onClick={onBack} className="btn btn-primary" style={{ marginTop: '20px', justifyContent: 'center' }}>
            Retour à la connexion
          </button>
        </div>
      </div>
    );
  }

  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'linear-gradient(135deg, #1e1b4b 0%, #312e81 100%)', padding: '20px' }}>
      <div className="card" style={{ width: '100%', maxWidth: '440px', padding: '40px' }}>
        <div style={{ textAlign: 'center', marginBottom: '24px' }}>
          <div style={{ backgroundColor: 'var(--primary)', color: 'white', borderRadius: '12px', width: '56px', height: '56px', display: 'flex', justifyContent: 'center', alignItems: 'center', margin: '0 auto 16px auto' }}>
            <FaUserPlus size={28} />
          </div>
          <h1 style={{ fontSize: '22px', fontWeight: 'bold', color: 'var(--primary)' }}>Demander un compte</h1>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <Field icon={<FaIdCard />} label="Code établissement" value={form.etablissement_code} onChange={(v) => setForm({ ...form, etablissement_code: v })} />
          <Field icon={<FaUser />} label="Nom" value={form.nom} onChange={(v) => setForm({ ...form, nom: v })} />
          <Field icon={<FaUser />} label="Prénom" value={form.prenom} onChange={(v) => setForm({ ...form, prenom: v })} />
          <Field icon={<FaEnvelope />} label="Email" type="email" value={form.email} onChange={(v) => setForm({ ...form, email: v })} />

          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <label style={{ fontSize: '13px', fontWeight: '600' }}>Rôle demandé</label>
            <select value={form.role_demande} onChange={(e) => setForm({ ...form, role_demande: e.target.value })}
              style={{ padding: '10px', borderRadius: '8px', border: '1px solid var(--border-color)', fontSize: '14px' }}>
              <option value="parent">Parent</option>
              <option value="eleve">Élève</option>
              <option value="enseignant">Enseignant</option>
              <option value="administration">Administration</option>
            </select>
          </div>

          <button type="submit" className="btn btn-primary" disabled={isLoading} style={{ marginTop: '8px', padding: '12px', justifyContent: 'center' }}>
            {isLoading ? 'Envoi en cours...' : 'Envoyer la demande'}
          </button>
          <button type="button" onClick={onBack} style={{ background: 'none', border: 'none', color: 'var(--text-muted)', fontSize: '13px', cursor: 'pointer' }}>
            ← Retour à la connexion
          </button>
        </form>
      </div>
    </div>
  );
}

function Field({ icon, label, type = 'text', value, onChange }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
      <label style={{ fontSize: '13px', fontWeight: '600' }}>{label}</label>
      <div style={{ position: 'relative' }}>
        <span style={{ position: 'absolute', top: '13px', left: '14px', color: 'var(--text-muted)' }}>{icon}</span>
        <input type={type} value={value} onChange={(e) => onChange(e.target.value)} required
          style={{ width: '100%', padding: '12px 12px 12px 40px', borderRadius: '8px', border: '1px solid var(--border-color)', fontSize: '14px', outline: 'none' }} />
      </div>
    </div>
  );
}