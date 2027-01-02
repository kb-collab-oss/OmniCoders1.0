
import React, { useState, useEffect } from 'react';
import {
  FaGraduationCap, FaTachometerAlt, FaUsers, FaCog,
  FaSignOutAlt, FaCheck, FaTimes, FaUserShield,
  FaClipboardList, FaSave, FaSearch, FaSpinner,
  FaEnvelope, FaCalendarAlt, FaInbox, FaClock,
  FaCheckCircle, FaTimesCircle, FaInfoCircle, FaSchool,
  FaListAlt, FaPhone, FaBook, FaFilter, FaUndo
} from 'react-icons/fa';
import toast from 'react-hot-toast';
import api from '../api';

export default function SuperAdminDashboard({ onLogout }) {
  const [requests, setRequests] = useState([]);
  const [users, setUsers] = useState([]);
  const [settings, setSettings] = useState({});
  const [activeTab, setActiveTab] = useState('dashboard');
  const [isLoading, setIsLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [roleFilter, setRoleFilter] = useState('all');
  const [etablissementFilter, setEtablissementFilter] = useState('all');
  const [rejectModal, setRejectModal] = useState({
    open: false, id: null, motif: ''
  });
  const [detailModal, setDetailModal] = useState({
    open: false, req: null
  });
  const [auditLogs, setAuditLogs] = useState([]);

  // Informations utilisateur
  const email = localStorage.getItem('email') || 'super@ecole.test';
  const nom = localStorage.getItem('nom') || '';
  const prenom = localStorage.getItem('prenom') || '';
  const displayName = prenom && nom
    ? `${prenom} ${nom}`
    : 'Super Administrateur';
  const initials = (prenom?.[0] || 'S') + (nom?.[0] || 'A');

  useEffect(() => {
    loadData();
  }, []);

  async function loadData() {
    setIsLoading(true);

    try {
      const [reqRes, setRes, usersRes] = await Promise.all([
        api.get('/admin-requests'),
        api.get('/settings'),
        api.get('/admin-users'),
      ]);

      setRequests(Array.isArray(reqRes.data) ? reqRes.data : []);
      setUsers(Array.isArray(usersRes.data) ? usersRes.data : []);

      const obj = {};
      (setRes.data || []).forEach((p) => {
        obj[p.cle] = p.valeur;
      });

      setSettings(obj);
    } catch (err) {
      console.error(
        'Erreur loadData:',
        err.response?.status,
        err.response?.data || err.message
      );

      toast.error(
        err.response?.data?.error ||
        'Erreur de chargement des données',
        { id: 'load-data-error' }
      );
    } finally {
      setIsLoading(false);
    }
  }

  async function approve(id) {
    try {
      const res = await api.put(`/admin-requests/${id}/approve`);
      const temp = res.data.mot_de_passe_temporaire;

      const msg = temp
        ? `Approuvé ✅ Mot de passe temporaire : ${temp}`
        : `Approuvé ✅ L'utilisateur peut se connecter avec son mot de passe choisi.`;

      toast.success(msg, { duration: 8000 });
      setDetailModal({ open: false, req: null });
      loadData();
    } catch (err) {
      toast.error(
        err.response?.data?.error ||
        "Erreur lors de l'approbation"
      );
    }
  }

  async function handleReject() {
    if (!rejectModal.motif.trim()) {
      return toast.error('Veuillez saisir un motif');
    }

    try {
      await api.put(
        `/admin-requests/${rejectModal.id}/reject`,
        { motif: rejectModal.motif }
      );

      toast.success('Demande refusée');
      setRejectModal({ open: false, id: null, motif: '' });
      setDetailModal({ open: false, req: null });
      loadData();
    } catch (err) {
      toast.error(
        err.response?.data?.error ||
        'Erreur lors du refus'
      );
    }
  }

  async function saveSettings(e) {
    e.preventDefault();

    try {
      await api.put('/settings', { parametres: settings });
      toast.success('Paramètres sauvegardés !');
    } catch (err) {
      toast.error('Erreur lors de la sauvegarde');
    }
  }

  async function loadAudit() {
    try {
      const res = await api.get('/audit-logs?limit=100');
      setAuditLogs(res.data.logs || []);
    } catch (err) {
      toast.error('Erreur chargement journal');
    }
  }

  async function refreshUsers() {
    try {
      const res = await api.get('/admin-users');
      setUsers(Array.isArray(res.data) ? res.data : []);
      toast.success('Liste des utilisateurs actualisée');
    } catch (err) {
      toast.error('Erreur de chargement des utilisateurs');
    }
  }

  // Statistiques des demandes
  const pending = requests.filter(
    (r) => r.statut === 'en_attente'
  ).length;

  const approved = requests.filter(
    (r) => r.statut === 'approuvee'
  ).length;

  const rejected = requests.filter(
    (r) => r.statut === 'refusee'
  ).length;

  // Filtrage des demandes
  const filteredRequests = requests.filter((r) => {
    const s = searchTerm.toLowerCase();

    const matchSearch =
      !s ||
      r.nom?.toLowerCase().includes(s) ||
      r.prenom?.toLowerCase().includes(s) ||
      r.email?.toLowerCase().includes(s);

    const matchStatus =
      statusFilter === 'all' ||
      r.statut === statusFilter;

    return matchSearch && matchStatus;
  });

  // Liste des rôles présents dans les utilisateurs
  const availableRoles = [
    ...new Set(
      users
        .map((user) => user.role)
        .filter(Boolean)
    )
  ].sort();

  // Liste des établissements présents dans les utilisateurs
  const availableEtablissements = [
    ...new Set(
      users
        .map((user) => user.etablissement_id)
        .filter((id) => id !== null && id !== undefined)
    )
  ].sort((a, b) => Number(a) - Number(b));

  // Filtrage des utilisateurs par rôle et établissement
  const filteredUsers = users.filter((user) => {
    const matchRole =
      roleFilter === 'all' ||
      user.role === roleFilter;

    const matchEtablissement =
      etablissementFilter === 'all' ||
      String(user.etablissement_id) === etablissementFilter;

    return matchRole && matchEtablissement;
  });

  function resetUserFilters() {
    setRoleFilter('all');
    setEtablissementFilter('all');
  }

  function goRequests(filter = 'all') {
    setStatusFilter(filter);
    setActiveTab('requests');
  }

  function goSettings() {
    setActiveTab('settings');
  }

  if (isLoading) {
    return (
      <div style={{
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        height: '100vh',
        backgroundColor: 'var(--bg-color)'
      }}>
        <FaSpinner
          className="spin"
          size={40}
          color="var(--primary)"
        />
        <style>{`
          .spin {
            animation: spin 1s linear infinite;
          }
          @keyframes spin {
            100% { transform: rotate(360deg); }
          }
        `}</style>
      </div>
    );
  }

  return (
    <div className="dashboard-layout">

      {/* SIDEBAR */}
      <aside className="sidebar">
        <div style={{
          padding: '24px 20px',
          display: 'flex',
          alignItems: 'center',
          gap: '12px'
        }}>
          <div style={{
            backgroundColor: 'var(--primary)',
            color: 'white',
            borderRadius: '8px',
            width: '40px',
            height: '40px',
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center'
          }}>
            <FaGraduationCap size={24} />
          </div>

          <div>
            <h1 style={{
              fontSize: '18px',
              fontWeight: 'bold',
              color: 'var(--primary)'
            }}>
              ÉduConnect
            </h1>
            <span style={{
              fontSize: '12px',
              color: 'var(--text-muted)'
            }}>
              Super-Admin
            </span>
          </div>
        </div>

        <nav className="sidebar-nav" style={{
          flex: 1,
          padding: '0 10px',
          display: 'flex',
          flexDirection: 'column',
          gap: '4px'
        }}>
          <NavItem
            icon={<FaTachometerAlt />}
            label="Tableau de bord"
            active={activeTab === 'dashboard'}
            onClick={() => setActiveTab('dashboard')}
          />

          <NavItem
            icon={<FaUsers />}
            label="Demandes"
            active={activeTab === 'requests'}
            onClick={() => goRequests('all')}
            badge={pending > 0 ? pending : null}
          />

          <NavItem
            icon={<FaUsers />}
            label="Utilisateurs"
            active={activeTab === 'users'}
            onClick={() => setActiveTab('users')}
          />

          <NavItem
            icon={<FaCog />}
            label="Paramétrage"
            active={activeTab === 'settings'}
            onClick={goSettings}
          />

          <NavItem
            icon={<FaListAlt />}
            label="Journal"
            active={activeTab === 'audit'}
            onClick={() => {
              setActiveTab('audit');
              loadAudit();
            }}
          />
        </nav>

        <div style={{
          padding: '20px',
          borderTop: '1px solid var(--border-color)'
        }}>
          <div style={{
            fontSize: '12px',
            color: 'var(--text-muted)',
            marginBottom: '8px',
            wordBreak: 'break-all'
          }}>
            {email}
          </div>

          <button
            onClick={onLogout}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              background: 'none',
              border: 'none',
              color: '#ef4444',
              cursor: 'pointer',
              fontSize: '14px',
              fontWeight: '500'
            }}
          >
            <FaSignOutAlt /> Déconnexion
          </button>
        </div>
      </aside>

      {/* MAIN */}
      <main style={{
        flex: 1,
        display: 'flex',
        flexDirection: 'column',
        backgroundColor: 'var(--bg-color)',
        overflowX: 'hidden'
      }}>
        <header className="header-topbar" style={{
          backgroundColor: 'white',
          borderBottom: '1px solid var(--border-color)',
          padding: '16px 32px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center'
        }}>
          <div>
            <h2 style={{
              fontSize: '20px',
              fontWeight: 'bold',
              color: 'var(--primary)'
            }}>
              Espace Super-Administrateur
            </h2>

            <p style={{
              fontSize: '13px',
              color: 'var(--text-muted)'
            }}>
              {settings.nom_etablissement ||
                "Configuration d'École OmniCoders"}
            </p>
          </div>

          <div style={{
            display: 'flex',
            gap: '12px',
            alignItems: 'center'
          }}>
            <div style={{
              textAlign: 'right',
              fontSize: '13px',
              lineHeight: 1.3
            }}>
              <div style={{ fontWeight: 600 }}>
                {displayName}
              </div>
              <div style={{
                color: 'var(--text-muted)',
                fontSize: '11px'
              }}>
                {email}
              </div>
            </div>

            <div
              title={displayName}
              style={{
                width: '40px',
                height: '40px',
                backgroundColor: 'var(--primary)',
                color: 'white',
                borderRadius: '50%',
                display: 'flex',
                justifyContent: 'center',
                alignItems: 'center',
                fontWeight: 'bold'
              }}
            >
              {initials}
            </div>
          </div>
        </header>

        <div className="content-padding" style={{
          padding: '32px',
          display: 'flex',
          flexDirection: 'column',
          gap: '24px',
          overflowY: 'auto'
        }}>

          {/* DASHBOARD */}
          {activeTab === 'dashboard' && (
            <>
              <div style={{
                backgroundColor: 'var(--primary)',
                borderRadius: '12px',
                padding: '32px',
                color: 'white',
                display: 'flex',
                flexWrap: 'wrap',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '20px',
                backgroundImage:
                  'linear-gradient(135deg, #1e1b4b 0%, #312e81 100%)'
              }}>
                <div>
                  <h2 style={{
                    fontSize: '24px',
                    margin: '0 0 8px 0'
                  }}>
                    Bienvenue, {displayName}
                  </h2>

                  <p style={{
                    color: '#e2e8f0',
                    fontSize: '14px'
                  }}>
                    {settings.nom_etablissement
                      ? <>
                          Établissement{' '}
                          <strong>{settings.nom_etablissement}</strong>
                          {' '}— année {settings.annee_scolaire || '—'}
                        </>
                      : 'Gérez les accès et la configuration de votre établissement.'}
                  </p>
                </div>

                <FaUserShield
                  size={56}
                  style={{ opacity: 0.25 }}
                />
              </div>

              <div className="stats-grid">
                <StatCard
                  icon={<FaClock size={24} color="var(--accent-orange)" />}
                  title="En attente"
                  value={pending}
                  bgColor="#fffbeb"
                  onClick={() => goRequests('en_attente')}
                />

                <StatCard
                  icon={<FaCheckCircle size={24} color="var(--secondary)" />}
                  title="Approuvées"
                  value={approved}
                  bgColor="#f0fdfa"
                  onClick={() => goRequests('approuvee')}
                />

                <StatCard
                  icon={<FaTimesCircle size={24} color="#ef4444" />}
                  title="Refusées"
                  value={rejected}
                  bgColor="#fef2f2"
                  onClick={() => goRequests('refusee')}
                />

                <StatCard
                  icon={<FaCog size={24} color="var(--accent-purple)" />}
                  title="Paramètres"
                  value={Object.keys(settings).length}
                  bgColor="#f5f3ff"
                  onClick={goSettings}
                />
              </div>

              <div className="main-grid">
                <div className="card">
                  <div style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    marginBottom: '20px'
                  }}>
                    <h3 style={{
                      fontSize: '16px',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px'
                    }}>
                      <FaInbox color="var(--secondary)" />
                      Dernières demandes
                    </h3>

                    <button
                      onClick={() => goRequests('all')}
                      style={{
                        background: 'none',
                        border: 'none',
                        fontSize: '13px',
                        color: 'var(--accent-blue)',
                        fontWeight: '500',
                        cursor: 'pointer'
                      }}
                    >
                      Voir tout →
                    </button>
                  </div>

                  {requests.length === 0 ? (
                    <EmptyState
                      icon={<FaInbox size={40} />}
                      title="Aucune demande pour le moment"
                      subtitle="Les demandes de compte soumises depuis la page publique apparaîtront ici."
                    />
                  ) : (
                    requests.slice(0, 3).map((req) => (
                      <RequestRow
                        key={req.id}
                        req={req}
                        onClick={() =>
                          setDetailModal({ open: true, req })
                        }
                        onApprove={approve}
                        onReject={(id) =>
                          setRejectModal({
                            open: true,
                            id,
                            motif: ''
                          })
                        }
                      />
                    ))
                  )}
                </div>

                <div className="card" style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '16px'
                }}>
                  <h3 style={{
                    fontSize: '16px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px'
                  }}>
                    <FaSchool color="var(--accent-purple)" />
                    État de l'établissement
                  </h3>

                  <InfoTile
                    label="Nom"
                    value={settings.nom_etablissement}
                  />
                  <InfoTile
                    label="Devise"
                    value={settings.devise}
                  />
                  <InfoTile
                    label="Année scolaire"
                    value={settings.annee_scolaire}
                  />

                  <button
                    onClick={goSettings}
                    className="btn btn-outline"
                    style={{
                      justifyContent: 'center',
                      marginTop: 'auto'
                    }}
                  >
                    Modifier le paramétrage
                  </button>
                </div>
              </div>
            </>
          )}

          {/* DEMANDES */}
          {activeTab === 'requests' && (
            <div className="card">
              <div style={{
                display: 'flex',
                flexWrap: 'wrap',
                gap: '15px',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: '20px'
              }}>
                <h3 style={{
                  fontSize: '18px',
                  color: 'var(--primary)'
                }}>
                  Demandes de compte
                </h3>

                <div style={{
                  display: 'flex',
                  gap: '12px',
                  alignItems: 'center',
                  flexWrap: 'wrap'
                }}>
                  <div style={{ position: 'relative' }}>
                    <FaSearch style={{
                      position: 'absolute',
                      top: '12px',
                      left: '12px',
                      color: 'var(--text-muted)'
                    }} />

                    <input
                      type="text"
                      placeholder="Rechercher nom, prénom, email..."
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      style={{
                        padding: '10px 10px 10px 36px',
                        borderRadius: '8px',
                        border: '1px solid var(--border-color)',
                        outline: 'none',
                        minWidth: '260px'
                      }}
                    />
                  </div>

                  <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                    style={{
                      padding: '10px',
                      borderRadius: '8px',
                      border: '1px solid var(--border-color)'
                    }}
                  >
                    <option value="all">Tous</option>
                    <option value="en_attente">En attente</option>
                    <option value="approuvee">Approuvées</option>
                    <option value="refusee">Refusées</option>
                  </select>
                </div>
              </div>

              {filteredRequests.length === 0 ? (
                <EmptyState
                  icon={<FaInbox size={40} />}
                  title="Aucune demande à afficher"
                  subtitle="Modifiez votre recherche ou le filtre de statut."
                />
              ) : (
                <div style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '8px'
                }}>
                  {filteredRequests.map((req) => (
                    <RequestRow
                      key={req.id}
                      req={req}
                      onClick={() =>
                        setDetailModal({ open: true, req })
                      }
                      onApprove={approve}
                      onReject={(id) =>
                        setRejectModal({
                          open: true,
                          id,
                          motif: ''
                        })
                      }
                    />
                  ))}
                </div>
              )}
            </div>
          )}

          {/* UTILISATEURS */}
          {activeTab === 'users' && (
            <div className="card">
              <div style={{
                display: 'flex',
                flexWrap: 'wrap',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '15px',
                marginBottom: '20px'
              }}>
                <div>
                  <h3 style={{
                    fontSize: '18px',
                    color: 'var(--primary)'
                  }}>
                    Tous les utilisateurs
                  </h3>

                  <p style={{
                    fontSize: '13px',
                    color: 'var(--text-muted)',
                    marginTop: '5px'
                  }}>
                    {filteredUsers.length} utilisateur(s) affiché(s)
                    sur {users.length}
                  </p>
                </div>

                <button
                  className="btn btn-outline"
                  onClick={refreshUsers}
                >
                  Actualiser
                </button>
              </div>

              {/* FILTRES */}
              <div style={{
                backgroundColor: '#f8fafc',
                border: '1px solid var(--border-color)',
                borderRadius: '10px',
                padding: '18px',
                marginBottom: '20px'
              }}>
                <div style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  marginBottom: '15px',
                  color: 'var(--primary)',
                  fontWeight: 600
                }}>
                  <FaFilter />
                  Filtrer les utilisateurs
                </div>

                <div style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'flex-end',
                  gap: '15px'
                }}>
                  {/* FILTRE ROLE */}
                  <div style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '7px',
                    flex: 1,
                    minWidth: '200px'
                  }}>
                    <label style={{
                      fontSize: '13px',
                      fontWeight: 600,
                      color: 'var(--text-main)'
                    }}>
                      Rôle
                    </label>

                    <select
                      value={roleFilter}
                      onChange={(e) => setRoleFilter(e.target.value)}
                      style={{
                        padding: '11px 12px',
                        borderRadius: '8px',
                        border: '1px solid var(--border-color)',
                        backgroundColor: 'white',
                        fontSize: '13px',
                        width: '100%'
                      }}
                    >
                      <option value="all">Tous les rôles</option>

                      {availableRoles.map((role) => (
                        <option key={role} value={role}>
                          {roleLabel(role)}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* FILTRE ETABLISSEMENT */}
                  <div style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '7px',
                    flex: 1,
                    minWidth: '200px'
                  }}>
                    <label style={{
                      fontSize: '13px',
                      fontWeight: 600,
                      color: 'var(--text-main)'
                    }}>
                      Établissement
                    </label>

                    <select
                      value={etablissementFilter}
                      onChange={(e) =>
                        setEtablissementFilter(e.target.value)
                      }
                      style={{
                        padding: '11px 12px',
                        borderRadius: '8px',
                        border: '1px solid var(--border-color)',
                        backgroundColor: 'white',
                        fontSize: '13px',
                        width: '100%'
                      }}
                    >
                      <option value="all">
                        Tous les établissements
                      </option>

                      {availableEtablissements.map((id) => (
                        <option key={id} value={String(id)}>
                          Établissement #{id}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* REINITIALISER */}
                  <button
                    type="button"
                    className="btn btn-outline"
                    onClick={resetUserFilters}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                      height: '40px'
                    }}
                  >
                    <FaUndo />
                    Réinitialiser
                  </button>
                </div>
              </div>

              {/* TABLEAU */}
              {users.length === 0 ? (
                <EmptyState
                  icon={<FaUsers size={40} />}
                  title="Aucun utilisateur"
                  subtitle="Aucun compte enregistré dans la base de données."
                />
              ) : filteredUsers.length === 0 ? (
                <EmptyState
                  icon={<FaSearch size={40} />}
                  title="Aucun résultat"
                  subtitle="Aucun utilisateur ne correspond aux filtres sélectionnés."
                />
              ) : (
                <div style={{ overflowX: 'auto' }}>
                  <table style={{
                    width: '100%',
                    borderCollapse: 'collapse',
                    fontSize: '13px'
                  }}>
                    <thead>
                      <tr style={{
                        textAlign: 'left',
                        borderBottom: '2px solid var(--border-color)'
                      }}>
                        <th style={{ padding: '12px' }}>ID</th>
                        <th style={{ padding: '12px' }}>Email</th>
                        <th style={{ padding: '12px' }}>Rôle</th>
                        <th style={{ padding: '12px' }}>
                          Établissement
                        </th>
                        <th style={{ padding: '12px' }}>Statut</th>
                      </tr>
                    </thead>

                    <tbody>
                      {filteredUsers.map((user) => (
                        <tr
                          key={user.id}
                          style={{
                            borderBottom: '1px solid var(--border-color)'
                          }}
                        >
                          <td style={{ padding: '12px' }}>
                            {user.id}
                          </td>

                          <td style={{ padding: '12px' }}>
                            {user.email}
                          </td>

                          <td style={{ padding: '12px' }}>
                            <span style={{
                              padding: '4px 9px',
                              borderRadius: '12px',
                              backgroundColor: '#eff6ff',
                              color: '#1d4ed8',
                              fontWeight: 600,
                              fontSize: '12px'
                            }}>
                              {roleLabel(user.role)}
                            </span>
                          </td>

                          <td style={{ padding: '12px' }}>
                            {user.etablissement_id
                              ? `Établissement #${user.etablissement_id}`
                              : '—'}
                          </td>

                          <td style={{ padding: '12px' }}>
                            <span style={{
                              color: user.actif ? '#059669' : '#dc2626',
                              fontWeight: 600
                            }}>
                              {user.actif ? 'Actif' : 'Désactivé'}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* PARAMETRAGE */}
          {activeTab === 'settings' && (
            <div className="card" style={{ maxWidth: '820px' }}>
              <h3 style={{
                fontSize: '18px',
                marginBottom: '8px',
                color: 'var(--primary)'
              }}>
                Paramètres de l'établissement
              </h3>

              <p style={{
                fontSize: '13px',
                color: 'var(--text-muted)',
                marginBottom: '24px'
              }}>
                Ces valeurs sont stockées dans{' '}
                <code>parametre_etablissement</code> pour votre établissement.
              </p>

              <form
                onSubmit={saveSettings}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '16px'
                }}
              >
                {Object.keys(settings).length === 0 && (
                  <EmptyState
                    icon={<FaCog size={40} />}
                    title="Aucun paramètre"
                    subtitle="Aucune clé n'est définie pour cet établissement."
                  />
                )}

                {Object.keys(settings).map((cle) => (
                  <div
                    key={cle}
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '6px'
                    }}
                  >
                    <label style={{
                      fontSize: '14px',
                      fontWeight: '500',
                      color: 'var(--text-main)',
                      textTransform: 'capitalize'
                    }}>
                      {cle.replace(/_/g, ' ')}
                    </label>

                    <input
                      value={settings[cle]}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          [cle]: e.target.value
                        })
                      }
                      style={{
                        padding: '10px 14px',
                        borderRadius: '8px',
                        border: '1px solid var(--border-color)',
                        fontSize: '14px',
                        outline: 'none'
                      }}
                    />
                  </div>
                ))}

                <button
                  type="submit"
                  className="btn btn-primary"
                  style={{
                    marginTop: '10px',
                    alignSelf: 'flex-start'
                  }}
                >
                  <FaSave /> Enregistrer
                </button>
              </form>
            </div>
          )}

          {/* JOURNAL */}
          {activeTab === 'audit' && (
            <div className="card">
              <div style={{
                display: 'flex',
                justifyContent: 'space-between',
                marginBottom: '16px'
              }}>
                <h3 style={{
                  fontSize: '18px',
                  color: 'var(--primary)'
                }}>
                  Journal d'audit
                </h3>

                <button
                  onClick={loadAudit}
                  className="btn btn-outline"
                >
                  Actualiser
                </button>
              </div>

              {auditLogs.length === 0 ? (
                <EmptyState
                  icon={<FaInbox size={40} />}
                  title="Aucune entrée"
                  subtitle="Le journal est vide pour cet établissement."
                />
              ) : (
                <div style={{ overflowX: 'auto' }}>
                  <table style={{
                    width: '100%',
                    borderCollapse: 'collapse',
                    fontSize: '13px'
                  }}>
                    <thead>
                      <tr style={{
                        borderBottom: '2px solid var(--border-color)',
                        textAlign: 'left'
                      }}>
                        <th style={{ padding: '8px' }}>Date</th>
                        <th style={{ padding: '8px' }}>Rôle</th>
                        <th style={{ padding: '8px' }}>Action</th>
                        <th style={{ padding: '8px' }}>Ressource</th>
                        <th style={{ padding: '8px' }}>Code</th>
                        <th style={{ padding: '8px' }}>Décision</th>
                        <th style={{ padding: '8px' }}>IP</th>
                      </tr>
                    </thead>

                    <tbody>
                      {auditLogs.map((log) => (
                        <tr
                          key={log.id}
                          style={{
                            borderBottom: '1px solid var(--border-color)'
                          }}
                        >
                          <td style={{
                            padding: '8px',
                            whiteSpace: 'nowrap'
                          }}>
                            {formatDate(log.cree_le)}
                          </td>

                          <td style={{ padding: '8px' }}>
                            {log.role}
                          </td>

                          <td style={{
                            padding: '8px',
                            fontWeight: 500
                          }}>
                            {log.action}
                          </td>

                          <td style={{ padding: '8px' }}>
                            {log.ressource}
                            {log.ressource_id
                              ? ` #${log.ressource_id}`
                              : ''}
                          </td>

                          <td style={{ padding: '8px' }}>
                            {log.code_statut}
                          </td>

                          <td style={{ padding: '8px' }}>
                            <span style={{
                              padding: '2px 8px',
                              borderRadius: '10px',
                              fontSize: '11px',
                              backgroundColor:
                                log.decision === 'autorise'
                                  ? '#d1fae5'
                                  : '#fee2e2',
                              color:
                                log.decision === 'autorise'
                                  ? '#065f46'
                                  : '#991b1b'
                            }}>
                              {log.decision?.toUpperCase()}
                            </span>
                          </td>

                          <td style={{
                            padding: '8px',
                            fontSize: '11px',
                            color: 'var(--text-muted)'
                          }}>
                            {log.ip || '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      </main>

      {/* MODALE REFUS */}
      {rejectModal.open && (
        <Modal
          onClose={() =>
            setRejectModal({
              open: false,
              id: null,
              motif: ''
            })
          }
        >
          <h3 style={{
            fontSize: '18px',
            color: '#ef4444',
            marginBottom: '8px'
          }}>
            Refuser la demande
          </h3>

          <p style={{
            fontSize: '14px',
            color: 'var(--text-muted)',
            marginBottom: '16px'
          }}>
            Indiquez le motif de refus. Il sera enregistré dans{' '}
            <code>demande_compte.motif_refus</code>.
          </p>

          <textarea
            rows="3"
            placeholder="Ex : Informations incomplètes, doublon d'email..."
            value={rejectModal.motif}
            onChange={(e) =>
              setRejectModal({
                ...rejectModal,
                motif: e.target.value
              })
            }
            style={{
              width: '100%',
              padding: '10px',
              borderRadius: '8px',
              border: '1px solid var(--border-color)',
              outline: 'none',
              resize: 'none',
              fontFamily: 'inherit',
              marginBottom: '16px'
            }}
          />

          <div style={{
            display: 'flex',
            justifyContent: 'flex-end',
            gap: '10px'
          }}>
            <button
              onClick={() =>
                setRejectModal({
                  open: false,
                  id: null,
                  motif: ''
                })
              }
              className="btn btn-outline"
            >
              Annuler
            </button>

            <button
              onClick={handleReject}
              className="btn"
              style={{
                backgroundColor: '#ef4444',
                color: 'white'
              }}
            >
              <FaTimes /> Confirmer le refus
            </button>
          </div>
        </Modal>
      )}

      {/* MODALE DETAIL DEMANDE */}
      {detailModal.open && detailModal.req && (() => {
        const r = detailModal.req;

        return (
          <Modal
            onClose={() =>
              setDetailModal({ open: false, req: null })
            }
            wide
          >
            <div style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'flex-start',
              marginBottom: '20px'
            }}>
              <div>
                <h2 style={{
                  fontSize: '20px',
                  color: 'var(--primary)',
                  marginBottom: '4px'
                }}>
                  {r.prenom} {r.nom}
                </h2>

                <p style={{
                  fontSize: '13px',
                  color: 'var(--text-muted)'
                }}>
                  Demande #{r.id}
                </p>
              </div>

              <StatusBadge status={r.statut} big />
            </div>

            <div style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '12px'
            }}>
              <DetailRow
                icon={<FaEnvelope />}
                label="Email"
                value={r.email}
              />

              <DetailRow
                icon={<FaUserShield />}
                label="Rôle demandé"
                value={r.role_demande}
              />

              {r.date_naissance && (
                <DetailRow
                  icon={<FaCalendarAlt />}
                  label="Date de naissance"
                  value={r.date_naissance}
                />
              )}

              {r.telephone && (
                <DetailRow
                  icon={<FaPhone />}
                  label="Téléphone"
                  value={r.telephone}
                />
              )}

              {r.specialites && (
                <DetailRow
                  icon={<FaBook />}
                  label="Spécialités"
                  value={r.specialites}
                />
              )}

              <DetailRow
                icon={<FaCalendarAlt />}
                label="Créée le"
                value={formatDate(r.cree_le)}
              />

              {r.statut !== 'en_attente' && (
                <>
                  <DetailRow
                    icon={<FaClock />}
                    label="Traitée le"
                    value={formatDate(r.traite_le)}
                  />

                  <DetailRow
                    icon={<FaInfoCircle />}
                    label="Traitée par"
                    value={r.traite_par_email || '—'}
                  />
                </>
              )}

              {r.statut === 'refusee' && (
                <div style={{
                  padding: '12px',
                  backgroundColor: '#fef2f2',
                  borderRadius: '8px',
                  border: '1px solid #fecaca'
                }}>
                  <div style={{
                    fontSize: '12px',
                    fontWeight: 600,
                    color: '#991b1b',
                    marginBottom: '4px'
                  }}>
                    Motif de refus
                  </div>

                  <div style={{
                    fontSize: '14px',
                    color: '#7f1d1d'
                  }}>
                    {r.motif_refus || '(non précisé)'}
                  </div>
                </div>
              )}
            </div>

            {r.statut === 'en_attente' && (
              <div style={{
                display: 'flex',
                justifyContent: 'flex-end',
                gap: '12px',
                marginTop: '24px',
                paddingTop: '20px',
                borderTop: '1px solid var(--border-color)'
              }}>
                <button
                  onClick={() =>
                    setRejectModal({
                      open: true,
                      id: r.id,
                      motif: ''
                    })
                  }
                  className="btn btn-outline"
                  style={{
                    color: '#ef4444',
                    borderColor: '#fca5a5'
                  }}
                >
                  <FaTimes /> Refuser
                </button>

                <button
                  onClick={() => approve(r.id)}
                  className="btn btn-primary"
                >
                  <FaCheck /> Approuver
                </button>
              </div>
            )}
          </Modal>
        );
      })()}
    </div>
  );
}

/* SOUS-COMPOSANTS */

function roleLabel(role) {
  const labels = {
    eleve: 'Élève',
    parent: 'Parent',
    enseignant: 'Enseignant',
    administration: 'Administration',
    super_admin: 'Super-administrateur'
  };

  return labels[role] || role;
}

function NavItem({ icon, label, active, onClick, badge }) {
  return (
    <button
      onClick={onClick}
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '10px 12px',
        borderRadius: '8px',
        border: 'none',
        cursor: 'pointer',
        backgroundColor: active ? '#eff6ff' : 'transparent',
        color: active ? 'var(--accent-blue)' : 'var(--text-muted)',
        fontWeight: active ? '600' : '500',
        fontSize: '14px',
        textAlign: 'left',
        transition: 'all 0.2s',
        width: '100%'
      }}
    >
      <div style={{
        display: 'flex',
        alignItems: 'center',
        gap: '12px'
      }}>
        <span style={{
          color: active
            ? 'var(--accent-blue)'
            : 'var(--text-muted)'
        }}>
          {icon}
        </span>
        {label}
      </div>

      {badge && (
        <span
          className="badge"
          style={{
            backgroundColor: 'var(--accent-orange)',
            color: 'white'
          }}
        >
          {badge}
        </span>
      )}
    </button>
  );
}

function StatCard({ icon, title, value, bgColor, onClick }) {
  return (
    <div
      className="card clickable"
      onClick={onClick}
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: '16px',
        cursor: 'pointer'
      }}
    >
      <div style={{
        padding: '12px',
        backgroundColor: bgColor,
        borderRadius: '10px'
      }}>
        {icon}
      </div>

      <div>
        <p style={{
          fontSize: '12px',
          color: 'var(--text-muted)',
          fontWeight: '500'
        }}>
          {title}
        </p>

        <h3 style={{
          fontSize: '22px',
          fontWeight: 'bold'
        }}>
          {value}
        </h3>
      </div>
    </div>
  );
}

function InfoTile({ label, value }) {
  return (
    <div style={{
      backgroundColor: '#f8fafc',
      padding: '12px 14px',
      borderRadius: '8px',
      border: '1px solid var(--border-color)'
    }}>
      <p style={{
        fontSize: '12px',
        color: 'var(--text-muted)',
        marginBottom: '4px'
      }}>
        {label}
      </p>

      <p style={{
        fontSize: '15px',
        fontWeight: '600'
      }}>
        {value || (
          <span style={{
            color: '#cbd5e1',
            fontWeight: 400
          }}>
            Non défini
          </span>
        )}
      </p>
    </div>
  );
}

function RequestRow({ req, onClick, onApprove, onReject }) {
  const isPending = req.statut === 'en_attente';

  return (
    <div
      className="clickable"
      onClick={onClick}
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        gap: '15px',
        justifyContent: 'space-between',
        alignItems: 'center',
        padding: '16px',
        borderBottom: '1px solid var(--border-color)',
        backgroundColor: '#f8fafc',
        borderRadius: '8px',
        marginBottom: '8px',
        cursor: 'pointer'
      }}
    >
      <div style={{
        display: 'flex',
        alignItems: 'center',
        gap: '16px',
        flex: 1,
        minWidth: 0
      }}>
        <div style={{
          backgroundColor: 'white',
          border: '1px solid var(--border-color)',
          width: '44px',
          height: '44px',
          borderRadius: '50%',
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          fontWeight: 'bold',
          color: 'var(--primary)',
          flexShrink: 0
        }}>
          {(req.prenom?.[0] || '?')}
          {(req.nom?.[0] || '?')}
        </div>

        <div style={{ minWidth: 0 }}>
          <h4 style={{
            fontSize: '14px',
            fontWeight: '600'
          }}>
            {req.prenom} {req.nom}
          </h4>

          <p style={{
            fontSize: '12px',
            color: 'var(--text-muted)',
            overflow: 'hidden',
            textOverflow: 'ellipsis'
          }}>
            {req.email} • <strong>{req.role_demande}</strong>
          </p>
        </div>
      </div>

      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '12px',
          flexWrap: 'wrap'
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <StatusBadge status={req.statut} />

        {isPending && (
          <div style={{
            display: 'flex',
            gap: '8px'
          }}>
            <button
              onClick={() => onApprove(req.id)}
              className="btn btn-primary"
              style={{
                padding: '6px 12px',
                fontSize: '12px'
              }}
            >
              <FaCheck /> Approuver
            </button>

            <button
              onClick={() => onReject(req.id)}
              className="btn btn-outline"
              style={{
                padding: '6px 12px',
                fontSize: '12px',
                color: '#ef4444',
                borderColor: '#fca5a5'
              }}
            >
              <FaTimes /> Refuser
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function StatusBadge({ status, big }) {
  const map = {
    en_attente: {
      bg: '#fef3c7',
      color: '#92400e',
      label: 'En attente',
      icon: <FaClock />
    },
    approuvee: {
      bg: '#d1fae5',
      color: '#065f46',
      label: 'Approuvée',
      icon: <FaCheckCircle />
    },
    refusee: {
      bg: '#fee2e2',
      color: '#991b1b',
      label: 'Refusée',
      icon: <FaTimesCircle />
    }
  };

  const s = map[status] || {
    bg: '#e2e8f0',
    color: '#334155',
    label: status
  };

  return (
    <span
      className="badge"
      style={{
        backgroundColor: s.bg,
        color: s.color,
        display: 'inline-flex',
        alignItems: 'center',
        gap: '6px',
        padding: big ? '6px 12px' : '2px 8px',
        fontSize: big ? '13px' : '12px'
      }}
    >
      {big && s.icon} {s.label.toUpperCase()}
    </span>
  );
}

function EmptyState({ icon, title, subtitle }) {
  return (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      padding: '40px 20px',
      color: 'var(--text-muted)',
      textAlign: 'center'
    }}>
      <div style={{
        marginBottom: '12px',
        opacity: 0.5
      }}>
        {icon}
      </div>

      <h4 style={{
        fontSize: '15px',
        color: 'var(--text-main)',
        marginBottom: '4px'
      }}>
        {title}
      </h4>

      <p style={{ fontSize: '13px' }}>
        {subtitle}
      </p>
    </div>
  );
}

function Modal({ children, onClose, wide }) {
  return (
    <div
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(0,0,0,0.5)',
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        zIndex: 1000,
        padding: '20px'
      }}
    >
      <div
        className="card"
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: wide ? '520px' : '420px'
        }}
      >
        {children}
      </div>
    </div>
  );
}

function DetailRow({ icon, label, value }) {
  return (
    <div style={{
      display: 'flex',
      alignItems: 'center',
      gap: '12px',
      padding: '8px 0',
      borderBottom: '1px solid var(--border-color)'
    }}>
      <span style={{
        color: 'var(--text-muted)',
        width: '20px'
      }}>
        {icon}
      </span>

      <span style={{
        fontSize: '13px',
        color: 'var(--text-muted)',
        width: '120px'
      }}>
        {label}
      </span>

      <span style={{
        fontSize: '14px',
        fontWeight: 500,
        wordBreak: 'break-all'
      }}>
        {value}
      </span>
    </div>
  );
}

function formatDate(iso) {
  if (!iso) return '—';

  try {
    return new Date(iso).toLocaleString('fr-FR', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  } catch {
    return iso;
  }
}
