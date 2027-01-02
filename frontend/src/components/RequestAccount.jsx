import { useState, useEffect } from 'react';
import {
  FaUserPlus, FaEnvelope, FaUser, FaLock,
  FaPhone, FaBirthdayCake, FaBook, FaPlus, FaTimes,
} from 'react-icons/fa';
import toast from 'react-hot-toast';
import api from '../api';

// Liste de spécialités courantes
const SPECIALITES_COMMUNES = [
  'Mathématiques',
  'Français',
  'Anglais',
  'Arabe',
  'Tamazight',
  'Physique-Chimie',
  'Sciences de la Vie et de la Terre',
  'Histoire-Géographie',
  'Philosophie',
  'Éducation Physique et Sportive',
  'Arts Plastiques',
  'Musique',
  'Technologie',
  'Informatique',
  'Économie',
];

// ---- Validateurs ----
// Nom / Prénom : lettres (accents), espaces, apostrophes, tirets, 2-50 caractères
const REGEX_NOM = /^[A-Za-zÀ-ÖØ-öø-ÿ' -]{2,50}$/;
// Email standard
const REGEX_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
// Même liste que backend/src/utils/emailDomaine.js
const DOMAINES_AUTORISES = [
  'gmail.com', 'gmail.fr',
  'outlook.com', 'outlook.fr',
  'hotmail.com', 'hotmail.fr',
  'live.com', 'live.fr',
  'yahoo.com', 'yahoo.fr',
  'icloud.com',
];
// Mobile algérien : 0[5-7] + 8 chiffres = 10 chiffres
const REGEX_TEL_DZ = /^0[567]\d{8}$/;

function normaliserTel(tel) {
  return (tel || '').replace(/[\s.-]/g, '').replace(/[^\d]/g, '');
}

function estNomValide(nom) {
  return typeof nom === 'string' && REGEX_NOM.test(nom.trim());
}

function estEmailValide(email) {
  if (typeof email !== 'string' || !REGEX_EMAIL.test(email.trim())) return false;
  return DOMAINES_AUTORISES.includes(email.trim().toLowerCase().split('@')[1]);
}

function estTelAlgerienValide(tel) {
  return REGEX_TEL_DZ.test(normaliserTel(tel));
}

// Mêmes tranches d'âge que backend/src/utils/demandeValidation.js
const AGES = {
  eleve: { min: 5, max: 20 },
  parent: { min: 18, max: 100 },
  enseignant: { min: 18, max: 65 },
  administration: { min: 18, max: 65 },
};

// Retourne null si valide, sinon message d'erreur
function verifierDateNaissance(dateStr, ageMin, ageMax) {
  if (!dateStr) return 'La date de naissance est obligatoire';
  const d = new Date(`${dateStr}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return 'Date invalide';

  const today = new Date();
  if (d > today) return 'La date ne peut pas être dans le futur';

  let age = today.getUTCFullYear() - d.getUTCFullYear();
  const moisDiff = today.getUTCMonth() - d.getUTCMonth();
  if (moisDiff < 0 || (moisDiff === 0 && today.getUTCDate() < d.getUTCDate())) {
    age--;
  }
  if (age < ageMin) return `Vous devez avoir au moins ${ageMin} ans`;
  if (age > ageMax) return `Âge trop élevé (max ${ageMax} ans)`;
  return null;
}

export default function RequestAccount({ onBack }) {
  const [form, setForm] = useState({
    etablissement_code: '',
    nom: '',
    prenom: '',
    email: '',
    role_demande: 'parent',
    date_naissance: '',
    telephone: '',
    specialites: [],   // array
    password: '',
  });
  const [etablissements, setEtablissements] = useState([]);
  const [isLoadingEtabs, setIsLoadingEtabs] = useState(true);
  const [customSpecialite, setCustomSpecialite] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [errors, setErrors] = useState({});

  // Charge la liste des établissements
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await api.get('/etablissements/public/list');
        if (!cancelled) setEtablissements(res.data || []);
      } catch {
        if (!cancelled) toast.error("Impossible de charger les établissements");
      } finally {
        if (!cancelled) setIsLoadingEtabs(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  // Sélectionne le premier établissement par défaut
  useEffect(() => {
    if (etablissements.length > 0 && !form.etablissement_code) {
      setForm((f) => ({ ...f, etablissement_code: etablissements[0].code }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [etablissements]);

  function toggleSpecialite(s) {
    setForm((f) => {
      const list = f.specialites || [];
      if (list.includes(s)) return { ...f, specialites: list.filter((x) => x !== s) };
      return { ...f, specialites: [...list, s] };
    });
  }

  function ajouterSpecialiteCustom() {
    const s = customSpecialite.trim();
    if (!s) return;
    if (s.length > 60) return toast.error('Spécialité trop longue (max 60)');
    if (form.specialites.includes(s)) return toast.error('Déjà sélectionnée');
    setForm((f) => ({ ...f, specialites: [...(f.specialites || []), s] }));
    setCustomSpecialite('');
  }

  function validerFormulaire() {
    const e = {};

    if (!form.etablissement_code) e.etablissement_code = 'Sélectionnez un établissement';
    if (!estNomValide(form.nom)) e.nom = 'Nom invalide (2-50 lettres, sans chiffres)';
    if (!estNomValide(form.prenom)) e.prenom = 'Prénom invalide (2-50 lettres, sans chiffres)';
    if (!estEmailValide(form.email)) e.email = "Utilisez une adresse Gmail, Outlook, Hotmail, Live, Yahoo ou iCloud";

    const p = form.password;
    if (!p) {
      e.password = 'Le mot de passe est obligatoire';
    } else if (p.length < 8 || !/[a-zA-Z]/.test(p) || !/[0-9]/.test(p)) {
      e.password = 'Mot de passe : 8+ caractères, 1 lettre et 1 chiffre minimum';
    }

    const estEleve = form.role_demande === 'eleve';
    const { min, max } = AGES[form.role_demande];
    const dateErr = verifierDateNaissance(form.date_naissance, min, max);
    if (dateErr) e.date_naissance = dateErr;

    if (!form.telephone.trim()) {
      if (!estEleve) e.telephone = 'Le téléphone est obligatoire';
    } else if (!estTelAlgerienValide(form.telephone)) {
      e.telephone = 'Format algérien attendu (ex. 0550 12 34 56)';
    }

    if (form.role_demande === 'enseignant' && form.specialites.length === 0) {
      e.specialites = 'Sélectionnez au moins une spécialité';
    }

    setErrors(e);
    return Object.keys(e).length === 0;
  }

  async function handleSubmit(ev) {
    ev.preventDefault();
    if (!validerFormulaire()) {
      toast.error('Veuillez corriger les erreurs du formulaire');
      return;
    }

    setIsLoading(true);
    try {
      const payload = {
        etablissement_code: form.etablissement_code,
        nom: form.nom.trim(),
        prenom: form.prenom.trim(),
        email: form.email.trim().toLowerCase(),
        role_demande: form.role_demande,
      };

      payload.password = form.password;

      payload.date_naissance = form.date_naissance;
      if (form.telephone.trim()) payload.telephone = normaliserTel(form.telephone);

      // Spécialités : enseignant uniquement
      if (form.role_demande === 'enseignant') {
        payload.specialites = form.specialites.join(', ');
      }

      await api.post('/requests', payload);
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
    <div className="auth-split-page">
      <div className="auth-left-panel">
        <div className="auth-circle auth-circle-1" />
        <div className="auth-circle auth-circle-2" />
        <div className="auth-circle auth-circle-3" />
        <button type="button" onClick={onBack} className="auth-brand" style={{ background: 'none', border: 'none', cursor: 'pointer' }}>
          <span className="auth-brand-icon"><FaUserPlus size={18} /></span>
          <span>Carnet de correspondance</span>
        </button>
        <div className="auth-left-text">
          <h1>Demande envoyée</h1>
          <p>Votre demande a bien été transmise.</p>
        </div>
        <svg className="auth-wave" viewBox="0 0 1440 180" preserveAspectRatio="none">
          <path fill="rgba(255,255,255,0.10)" d="M0,80 C320,160 640,0 960,80 C1200,140 1340,100 1440,60 L1440,180 L0,180 Z" />
          <path fill="rgba(0,10,60,0.35)" d="M0,120 C360,40 720,170 1080,90 C1260,50 1360,90 1440,110 L1440,180 L0,180 Z" />
        </svg>
      </div>
      <div className="auth-right-panel">
        <div className="auth-form-box">
          <h2 className="auth-title">Demande envoyée</h2>
          <p className="auth-subtitle">Un administrateur va examiner votre demande. Vous pourrez vous connecter avec l'email
            et le mot de passe que vous avez choisis dès qu'elle sera approuvée.</p>
          <button type="button" onClick={onBack} className="auth-submit-btn">Retour à la connexion</button>
        </div>
      </div>
    </div>
    );
  }

  const isEnseignant = form.role_demande === 'enseignant';
  const isEleve = form.role_demande === 'eleve';
  const ages = AGES[form.role_demande];

  return (
    <div className="auth-split-page">
      <div className="auth-left-panel">
        <div className="auth-circle auth-circle-1" />
        <div className="auth-circle auth-circle-2" />
        <div className="auth-circle auth-circle-3" />
        <button type="button" onClick={onBack} className="auth-brand" style={{ background: 'none', border: 'none', cursor: 'pointer' }}>
          <span className="auth-brand-icon"><FaUserPlus size={18} /></span>
          <span>Carnet de correspondance</span>
        </button>
        <div className="auth-left-text">
          <h1>Rejoignez votre établissement</h1>
          <p>Suivez les notes, les messages et la vie scolaire en un seul endroit.</p>
        </div>
        <svg className="auth-wave" viewBox="0 0 1440 180" preserveAspectRatio="none">
          <path fill="rgba(255,255,255,0.10)" d="M0,80 C320,160 640,0 960,80 C1200,140 1340,100 1440,60 L1440,180 L0,180 Z" />
          <path fill="rgba(0,10,60,0.35)" d="M0,120 C360,40 720,170 1080,90 C1260,50 1360,90 1440,110 L1440,180 L0,180 Z" />
        </svg>
      </div>
      <div className="auth-right-panel">
        <div className="auth-form-box">
          <h2 className="auth-title">Demander un compte</h2>
          <p className="auth-subtitle">Votre demande sera examinée avant l'activation du compte.</p>
          <form onSubmit={handleSubmit} noValidate className="auth-form request-form" style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>

          {/* Établissement : liste déroulante */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <label style={{ fontSize: '13px', fontWeight: '600' }}>Établissement</label>
            <div style={{ position: 'relative' }}>
              <select
                value={form.etablissement_code}
                onChange={(e) => setForm({ ...form, etablissement_code: e.target.value })}
                disabled={isLoadingEtabs}
                style={{
                  width: '100%', padding: '12px 12px 12px 40px', borderRadius: '8px',
                  border: errors.etablissement_code ? '1px solid #ef4444' : '1px solid var(--border-color)',
                  fontSize: '14px', outline: 'none', backgroundColor: 'white',
                }}
              >
                <option value="">
                  {isLoadingEtabs ? 'Chargement...' : '-- Sélectionnez un établissement --'}
                </option>
                {etablissements.map((e) => (
                  <option key={e.code} value={e.code}>{e.nom} ({e.code})</option>
                ))}
              </select>
            </div>
            {errors.etablissement_code && <span style={{ color: '#ef4444', fontSize: '12px' }}>{errors.etablissement_code}</span>}
          </div>

          <Field icon={<FaUser />} label="Nom" value={form.nom}
            onChange={(v) => setForm({ ...form, nom: v })} error={errors.nom} />
          <Field icon={<FaUser />} label="Prénom" value={form.prenom}
            onChange={(v) => setForm({ ...form, prenom: v })} error={errors.prenom} />
          <Field icon={<FaEnvelope />} label="Email" type="email" value={form.email}
            onChange={(v) => setForm({ ...form, email: v })} error={errors.email} />

          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <label style={{ fontSize: '13px', fontWeight: '600' }}>Rôle demandé</label>
            <select value={form.role_demande}
              onChange={(e) => setForm({ ...form, role_demande: e.target.value })}
              style={{ padding: '10px', borderRadius: '8px', border: '1px solid var(--border-color)', fontSize: '14px' }}>
              <option value="parent">Parent</option>
              <option value="eleve">Élève</option>
              <option value="enseignant">Enseignant</option>
              <option value="administration">Administration</option>
            </select>
          </div>

          <Field icon={<FaLock />}
            label="Mot de passe (8+ chars, 1 lettre, 1 chiffre)"
            type="password" value={form.password}
            onChange={(v) => setForm({ ...form, password: v })} error={errors.password} />

          <Field icon={<FaBirthdayCake />}
            label={`Date de naissance (${ages.min} à ${ages.max} ans)`}
            type="date" value={form.date_naissance}
            onChange={(v) => setForm({ ...form, date_naissance: v })}
            error={errors.date_naissance} />

          <Field icon={<FaPhone />}
            label={`Téléphone${isEleve ? ' (facultatif)' : ''}, ex. 0550 12 34 56`}
            type="tel" value={form.telephone}
            onChange={(v) => setForm({ ...form, telephone: v })}
            required={!isEleve} error={errors.telephone} />

          {isEnseignant && (
            <>
              {/* Spécialités multi-sélection */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <label style={{ fontSize: '13px', fontWeight: '600' }}>Spécialités</label>

                {form.specialites.length > 0 && (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                    {form.specialites.map((s) => (
                      <span key={s} style={{
                        display: 'inline-flex', alignItems: 'center', gap: '6px',
                        padding: '4px 10px', borderRadius: '16px',
                        backgroundColor: 'var(--primary)', color: 'white', fontSize: '12px',
                      }}>
                        {s}
                        <button type="button" onClick={() => toggleSpecialite(s)}
                          style={{ background: 'none', border: 'none', color: 'white', cursor: 'pointer', padding: 0, display: 'inline-flex' }}
                          title="Retirer">
                          <FaTimes size={10} />
                        </button>
                      </span>
                    ))}
                  </div>
                )}

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                  {SPECIALITES_COMMUNES.map((s) => {
                    const selected = form.specialites.includes(s);
                    return (
                      <button key={s} type="button" onClick={() => toggleSpecialite(s)} style={{
                        padding: '6px 12px', borderRadius: '16px', fontSize: '12px', cursor: 'pointer',
                        border: selected ? '1px solid var(--primary)' : '1px solid var(--border-color)',
                        backgroundColor: selected ? '#eef2ff' : 'white',
                        color: selected ? 'var(--primary)' : 'var(--text-main)',
                        fontWeight: selected ? '600' : '400',
                      }}>
                        {s}
                      </button>
                    );
                  })}
                </div>

                <div style={{ display: 'flex', gap: '6px', marginTop: '4px' }}>
                  <input type="text" placeholder="Ajouter une spécialité (ex. Robotique)"
                    value={customSpecialite}
                    onChange={(e) => setCustomSpecialite(e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); ajouterSpecialiteCustom(); } }}
                    maxLength={60}
                    style={{ flex: 1, padding: '10px', borderRadius: '8px', border: '1px solid var(--border-color)', fontSize: '13px', outline: 'none' }}
                  />
                  <button type="button" onClick={ajouterSpecialiteCustom} className="btn btn-outline"
                    style={{ padding: '0 14px', display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '12px' }}>
                    <FaPlus size={10} /> Ajouter
                  </button>
                </div>
                {errors.specialites && <span style={{ color: '#ef4444', fontSize: '12px' }}>{errors.specialites}</span>}
              </div>
            </>
          )}

          <button type="submit" className="auth-submit-btn" disabled={isLoading}
            >
            {isLoading ? 'Envoi en cours...' : 'Envoyer la demande'}
          </button>
          <button type="button" onClick={onBack}
            style={{ background: 'none', border: 'none', color: 'var(--text-muted)', fontSize: '13px', cursor: 'pointer' }}>
            ← Retour à la connexion
          </button>
        </form>
        </div>
      </div>
    </div>
  );
}

function Field({ label, type = 'text', value, onChange, required = true, error }) {
  return (
    <div className="auth-field">
      <label>
        {label}
        <input type={type} value={value} onChange={(e) => onChange(e.target.value)} required={required} aria-invalid={Boolean(error)} />
      </label>
      {error && <span className="field-msg">{error}</span>}
    </div>
  );
}