import React, { useState, useEffect } from 'react';
import { 
  FaGraduationCap, FaTachometerAlt, FaUsers, FaCog, 
  FaSignOutAlt, FaCheck, FaTimes, FaUserShield, 
  FaClipboardList, FaSave, FaBell, FaSearch, FaSpinner
} from 'react-icons/fa';
import toast from 'react-hot-toast';
import api from '../api';

export default function SuperAdminDashboard({ onLogout }) {
  const [requests, setRequests] = useState([]);
  const [settings, setSettings] = useState({});
  const [activeTab, setActiveTab] = useState('dashboard');
  const [isLoading, setIsLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [rejectModal, setRejectModal] = useState({ open: false, id: null, motif: '' });

  useEffect(() => {
    loadData();
  }, []);

  async function loadData() {
    setIsLoading(true);
    try {
      const [reqRes, setRes] = await Promise.all([
  api.get('/admin-requests'),   // ← était /admin/requests
  api.get('/settings')          // ← était /admin/settings
]);
      setRequests(reqRes.data);
      const settingsObj = {};
      setRes.data.forEach((p) => (settingsObj[p.cle] = p.valeur));
      setSettings(settingsObj);
    } catch (err) {
      toast.error("Erreur de chargement des données");
    } finally {
      setIsLoading(false);
    }
  }

  async function approve(id) {
    try {
      await api.put(`/admin-requests/${id}/approve`);
      toast.success('Demande approuvée avec succès !');
      loadData();
    } catch (err) {
      toast.error('Erreur lors de l\'approbation');
    }
  }

  async function handleReject() {
    if (!rejectModal.motif) return toast.error("Veuillez saisir un motif");
    try {
      await api.put(`/admin-requests/${rejectModal.id}/reject`, { motif: rejectModal.motif });
      toast.success('Demande refusée');
      setRejectModal({ open: false, id: null, motif: '' });
      loadData();
    } catch (err) {
      toast.error('Erreur lors du refus');
    }
  }

  async function saveSettings(e) {
    e.preventDefault();
    try {
      await api.put('/settings', { parametres: settings });   // ← était /admin/settings
      toast.success('Paramètres de l\'établissement sauvegardés !');
    } catch (err) {
      toast.error('Erreur lors de la sauvegarde');
    }
  }

  const filteredRequests = requests.filter(r => 
    r.nom.toLowerCase().includes(searchTerm.toLowerCase()) || 
    r.email.toLowerCase().includes(searchTerm.toLowerCase())
  );
  const pendingRequests = requests.filter(r => r.statut === 'en_attente').length;
  const approvedRequests = requests.filter(r => r.statut === 'approuvee').length;

  if (isLoading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh', backgroundColor: 'var(--bg-color)' }}>
        <FaSpinner className="spin" size={40} color="var(--primary)" />
        <style>{`.spin { animation: spin 1s linear infinite; } @keyframes spin { 100% { transform: rotate(360deg); } }`}</style>
      </div>
    );
  }

  return (
    <div className="dashboard-layout">
      
      {/* ================= SIDEBAR (Devient menu horizontal sur mobile) ================= */}
      <aside className="sidebar">
        <div style={{ padding: '24px 20px', display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div style={{ backgroundColor: 'var(--primary)', color: 'white', borderRadius: '8px', width: '40px', height: '40px', display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
            <FaGraduationCap size={24} />
          </div>
          <div>
            <h1 style={{ fontSize: '18px', fontWeight: 'bold', color: 'var(--primary)' }}>ÉduConnect</h1>
            <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Super-Admin</span>
          </div>
        </div>

        <nav className="sidebar-nav" style={{ flex: 1, padding: '0 10px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
          <NavItem icon={<FaTachometerAlt />} label="Tableau de bord" active={activeTab === 'dashboard'} onClick={() => setActiveTab('dashboard')} />
          <NavItem icon={<FaUsers />} label="Demandes" active={activeTab === 'requests'} onClick={() => setActiveTab('requests')} badge={pendingRequests > 0 ? pendingRequests : null} />
          <NavItem icon={<FaCog />} label="Paramétrage" active={activeTab === 'settings'} onClick={() => setActiveTab('settings')} />
        </nav>

        <div style={{ padding: '20px' }}>
          <button onClick={onLogout} style={{ display: 'flex', alignItems: 'center', gap: '10px', background: 'none', border: 'none', color: '#ef4444', cursor: 'pointer', fontSize: '14px', fontWeight: '500' }}>
            <FaSignOutAlt /> Déconnexion
          </button>
        </div>
      </aside>

      {/* ================= MAIN CONTENT ================= */}
      <main style={{ flex: 1, display: 'flex', flexDirection: 'column', backgroundColor: 'var(--bg-color)', overflowX: 'hidden' }}>
        
        <header className="header-topbar" style={{ backgroundColor: 'white', borderBottom: '1px solid var(--border-color)', padding: '16px 32px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <h2 style={{ fontSize: '20px', fontWeight: 'bold', color: 'var(--primary)' }}>Espace Super-Administrateur</h2>
            <p style={{ fontSize: '13px', color: 'var(--text-muted)' }}>Configuration d'École OmniCoders</p>
          </div>
          <div style={{ display: 'flex', gap: '16px', alignItems: 'center' }}>
            <div style={{ width: '36px', height: '36px', backgroundColor: '#e2e8f0', borderRadius: '50%', display: 'flex', justifyContent: 'center', alignItems: 'center', fontWeight: 'bold', color: 'var(--primary)' }}>SA</div>
          </div>
        </header>

        <div className="content-padding" style={{ padding: '32px', display: 'flex', flexDirection: 'column', gap: '24px', overflowY: 'auto' }}>
          
          {activeTab === 'dashboard' && (
            <>
              {/* Bannière (S'adapte aussi) */}
              <div style={{ backgroundColor: 'var(--primary)', borderRadius: '12px', padding: '32px', color: 'white', display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '20px', backgroundImage: 'linear-gradient(135deg, #1e1b4b 0%, #312e81 100%)' }}>
                <div>
                  <h2 style={{ fontSize: '24px', margin: '0 0 8px 0' }}>Bienvenue, Super-Admin</h2>
                  <p style={{ color: '#e2e8f0', fontSize: '14px' }}>Gérez les accès et la configuration de votre établissement.</p>
                </div>
                <FaUserShield size={56} style={{ opacity: 0.2 }} />
              </div>

              {/* Statistiques (Utilise la classe stats-grid) */}
              <div className="stats-grid">
                <StatCard icon={<FaClipboardList size={24} color="var(--accent-orange)" />} title="En attente" value={pendingRequests} bgColor="#fffbeb" />
                <StatCard icon={<FaCheck size={24} color="var(--secondary)" />} title="Approuvées" value={approvedRequests} bgColor="#f0fdfa" />
                <StatCard icon={<FaCog size={24} color="var(--accent-purple)" />} title="Paramètres" value={Object.keys(settings).length} bgColor="#f5f3ff" />
                <StatCard icon={<FaUsers size={24} color="var(--accent-blue)" />} title="Établissement" value="1" bgColor="#eff6ff" />
              </div>

              {/* Grille principale (Utilise la classe main-grid) */}
              <div className="main-grid">
                <div className="card">
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '20px' }}>
                    <h3 style={{ fontSize: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}><FaUsers color="var(--secondary)" /> Dernières demandes</h3>
                    <button onClick={() => setActiveTab('requests')} style={{ background: 'none', border: 'none', fontSize: '13px', color: 'var(--accent-blue)', fontWeight: '500', cursor: 'pointer' }}>Voir tout</button>
                  </div>
                  {requests.slice(0, 3).map(req => (
                    <RequestRow key={req.id} req={req} onApprove={approve} onReject={(id) => setRejectModal({ open: true, id, motif: '' })} />
                  ))}
                  {requests.length === 0 && <p style={{ color: 'var(--text-muted)', fontSize: '14px' }}>Aucune demande.</p>}
                </div>

                <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                  <h3 style={{ fontSize: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}><FaCog color="var(--accent-purple)" /> État de l'établissement</h3>
                  <div style={{ backgroundColor: '#f8fafc', padding: '16px', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
                    <p style={{ fontSize: '13px', color: 'var(--text-muted)', marginBottom: '4px' }}>Nom</p>
                    <h4 style={{ fontSize: '15px', fontWeight: '600' }}>{settings.nom_etablissement}</h4>
                  </div>
                  <div style={{ backgroundColor: '#f8fafc', padding: '16px', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
                    <p style={{ fontSize: '13px', color: 'var(--text-muted)', marginBottom: '4px' }}>Devise</p>
                    <h4 style={{ fontSize: '15px', fontWeight: '600' }}>{settings.devise}</h4>
                  </div>
                  <button onClick={() => setActiveTab('settings')} className="btn btn-outline" style={{ justifyContent: 'center', marginTop: 'auto' }}>Modifier le paramétrage</button>
                </div>
              </div>
            </>
          )}

          {activeTab === 'requests' && (
            <div className="card">
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '15px', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
                <h3 style={{ fontSize: '18px', color: 'var(--primary)' }}>Toutes les demandes</h3>
                <div style={{ position: 'relative' }}>
                  <FaSearch style={{ position: 'absolute', top: '12px', left: '12px', color: 'var(--text-muted)' }} />
                  <input type="text" placeholder="Rechercher..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} style={{ padding: '10px 10px 10px 36px', borderRadius: '8px', border: '1px solid var(--border-color)', outline: 'none' }} />
                </div>
              </div>
              {filteredRequests.map(req => (
                <RequestRow key={req.id} req={req} onApprove={approve} onReject={(id) => setRejectModal({ open: true, id, motif: '' })} />
              ))}
              {filteredRequests.length === 0 && <p style={{ color: 'var(--text-muted)' }}>Aucune demande trouvée.</p>}
            </div>
          )}

          {activeTab === 'settings' && (
            <div className="card" style={{ maxWidth: '800px' }}>
              <h3 style={{ fontSize: '18px', marginBottom: '20px', color: 'var(--primary)' }}>Paramétrage</h3>
              <form onSubmit={saveSettings} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                {Object.keys(settings).map((cle) => (
                  <div key={cle} style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    <label style={{ fontSize: '14px', fontWeight: '500', color: 'var(--text-main)', textTransform: 'capitalize' }}>{cle.replace(/_/g, ' ')}</label>
                    <input value={settings[cle]} onChange={(e) => setSettings({ ...settings, [cle]: e.target.value })} style={{ padding: '10px 14px', borderRadius: '8px', border: '1px solid var(--border-color)', fontSize: '14px', outline: 'none' }} />
                  </div>
                ))}
                <button type="submit" className="btn btn-primary" style={{ marginTop: '10px', alignSelf: 'flex-start' }}><FaSave /> Enregistrer</button>
              </form>
            </div>
          )}
        </div>
      </main>

      {/* MODALE DE REFUS (Responsive) */}
      {rejectModal.open && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.5)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1000, padding: '20px' }}>
          <div className="card" style={{ width: '100%', maxWidth: '400px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <h3 style={{ fontSize: '18px', color: '#ef4444' }}>Refuser la demande</h3>
            <p style={{ fontSize: '14px', color: 'var(--text-muted)' }}>Veuillez indiquer le motif de refus.</p>
            <textarea rows="3" placeholder="Ex: Informations incomplètes..." value={rejectModal.motif} onChange={(e) => setRejectModal({ ...rejectModal, motif: e.target.value })} style={{ padding: '10px', borderRadius: '8px', border: '1px solid var(--border-color)', outline: 'none', resize: 'none', fontFamily: 'inherit' }} />
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', flexWrap: 'wrap' }}>
              <button onClick={() => setRejectModal({ open: false, id: null, motif: '' })} className="btn btn-outline">Annuler</button>
              <button onClick={handleReject} className="btn" style={{ backgroundColor: '#ef4444', color: 'white' }}>Confirmer</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// --- SOUS-COMPOSANTS ---
function NavItem({ icon, label, active, onClick, badge }) {
  return (
    <button onClick={onClick} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 12px', borderRadius: '8px', border: 'none', cursor: 'pointer', backgroundColor: active ? '#eff6ff' : 'transparent', color: active ? 'var(--accent-blue)' : 'var(--text-muted)', fontWeight: active ? '600' : '500', fontSize: '14px', textAlign: 'left', transition: 'all 0.2s', width: '100%' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
        <span style={{ color: active ? 'var(--accent-blue)' : 'var(--text-muted)' }}>{icon}</span>
        {label}
      </div>
      {badge && <span className="badge" style={{ backgroundColor: 'var(--accent-orange)', color: 'white' }}>{badge}</span>}
    </button>
  );
}

function StatCard({ icon, title, value, bgColor }) {
  return (
    <div className="card" style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
      <div style={{ padding: '12px', backgroundColor: bgColor, borderRadius: '10px' }}>{icon}</div>
      <div>
        <p style={{ fontSize: '12px', color: 'var(--text-muted)', fontWeight: '500' }}>{title}</p>
        <h3 style={{ fontSize: '20px', fontWeight: 'bold' }}>{value}</h3>
      </div>
    </div>
  );
}

function RequestRow({ req, onApprove, onReject }) {
  const isPending = req.statut === 'en_attente';
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '15px', justifyContent: 'space-between', alignItems: 'center', padding: '16px', borderBottom: '1px solid var(--border-color)', backgroundColor: '#f8fafc', borderRadius: '8px', marginBottom: '8px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
        <div style={{ backgroundColor: 'white', border: '1px solid var(--border-color)', width: '48px', height: '48px', borderRadius: '50%', display: 'flex', justifyContent: 'center', alignItems: 'center', fontWeight: 'bold', color: 'var(--primary)', flexShrink: 0 }}>
          {req.prenom[0]}{req.nom[0]}
        </div>
        <div>
          <h4 style={{ fontSize: '14px', fontWeight: '600' }}>{req.prenom} {req.nom}</h4>
          <p style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{req.email} • Rôle : <strong>{req.role_demande}</strong></p>
        </div>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
        <span className="badge" style={{ backgroundColor: isPending ? '#fef3c7' : (req.statut === 'approuvee' ? '#d1fae5' : '#fee2e2'), color: isPending ? '#92400e' : (req.statut === 'approuvee' ? '#065f46' : '#991b1b') }}>
          {req.statut.toUpperCase()}
        </span>
        {isPending && (
          <div style={{ display: 'flex', gap: '8px' }}>
            <button onClick={() => onApprove(req.id)} className="btn btn-primary" style={{ padding: '6px 12px', fontSize: '12px', backgroundColor: 'var(--secondary)' }}><FaCheck /> Approuver</button>
            <button onClick={() => onReject(req.id)} className="btn btn-outline" style={{ padding: '6px 12px', fontSize: '12px', color: '#ef4444', borderColor: '#fca5a5' }}><FaTimes /> Refuser</button>
          </div>
        )}
      </div>
    </div>
  );
}