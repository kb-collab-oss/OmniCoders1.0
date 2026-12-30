import { useEffect, useState } from 'react';
import { FaUserGraduate, FaSignOutAlt, FaArrowLeft } from 'react-icons/fa';
import toast from 'react-hot-toast';
import api from '../api';

export default function ParentApp({ onLogout }) {
  const [children, setChildren] = useState([]);
  const [selected, setSelected] = useState(null);
  const [notes, setNotes] = useState([]);
  const [loading, setLoading] = useState(false);

  const nom = localStorage.getItem('nom') || '';
  const prenom = localStorage.getItem('prenom') || '';

  useEffect(() => {
    api.get('/parent/eleves')
      .then((res) => setChildren(res.data))
      .catch(() => toast.error('Impossible de charger les enfants'));
  }, []);

  async function ouvrirNotes(enfant) {
    setSelected(enfant);
    setLoading(true);
    setNotes([]);
    try {
      const res = await api.get(`/parent/eleves/${enfant.id}/notes`);
      setNotes(res.data);
    } catch {
      toast.error('Impossible de charger les notes');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div style={{ minHeight: '100vh', background: '#f1f5f9', padding: '24px' }}>
      <header style={{
        display: 'flex', justifyContent: 'space-between', alignItems: 'center',
        background: 'var(--primary)', color: 'white', padding: '16px 24px',
        borderRadius: '12px', marginBottom: '24px',
      }}>
        <div>
          <h1 style={{ fontSize: '20px', margin: 0 }}>Espace Parent</h1>
          <p style={{ fontSize: '13px', opacity: 0.8, margin: 0 }}>
            {prenom} {nom}
          </p>
        </div>
        <button onClick={onLogout} style={{
          background: 'rgba(255,255,255,0.15)', border: 'none', color: 'white',
          padding: '10px 16px', borderRadius: '8px', cursor: 'pointer',
          display: 'flex', alignItems: 'center', gap: '8px',
        }}>
          <FaSignOutAlt /> Déconnexion
        </button>
      </header>

      {!selected ? (
        <>
          <h2 style={{ fontSize: '18px', marginBottom: '16px' }}>Mes enfants</h2>
          {children.length === 0 ? (
            <p style={{ color: '#64748b' }}>Aucun enfant rattaché à ce compte.</p>
          ) : (
            <div style={{ display: 'grid', gap: '12px', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))' }}>
              {children.map((c) => (
                <button key={c.id} onClick={() => ouvrirNotes(c)} style={{
                  background: 'white', border: '1px solid #e2e8f0', borderRadius: '12px',
                  padding: '16px', textAlign: 'left', cursor: 'pointer',
                  display: 'flex', alignItems: 'center', gap: '12px',
                }}>
                  <FaUserGraduate size={28} color="var(--primary)" />
                  <div>
                    <div style={{ fontWeight: 600 }}>{c.prenom} {c.nom}</div>
                    <div style={{ fontSize: '12px', color: '#64748b' }}>
                      {c.classe || '—'} · {c.matricule}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </>
      ) : (
        <>
          <button onClick={() => setSelected(null)} style={{
            background: 'none', border: 'none', color: 'var(--primary)',
            cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px',
            marginBottom: '16px', fontWeight: 600,
          }}>
            <FaArrowLeft /> Retour
          </button>

          <h2 style={{ fontSize: '18px', marginBottom: '16px' }}>
            Notes de {selected.prenom} {selected.nom}
          </h2>

          {loading ? (
            <p>Chargement…</p>
          ) : notes.length === 0 ? (
            <p style={{ color: '#64748b' }}>Aucune note publiée.</p>
          ) : (
            <table style={{
              width: '100%', background: 'white', borderRadius: '12px',
              borderCollapse: 'collapse', overflow: 'hidden',
            }}>
              <thead style={{ background: '#e2e8f0' }}>
                <tr>
                  <th style={{ padding: '10px', textAlign: 'left' }}>Matière</th>
                  <th style={{ padding: '10px', textAlign: 'left' }}>Date</th>
                  <th style={{ padding: '10px', textAlign: 'left' }}>Note</th>
                  <th style={{ padding: '10px', textAlign: 'left' }}>Appréciation</th>
                </tr>
              </thead>
              <tbody>
                {notes.map((n, i) => (
                  <tr key={i} style={{ borderTop: '1px solid #e2e8f0' }}>
                    <td style={{ padding: '10px' }}>{n.matiere}</td>
                    <td style={{ padding: '10px' }}>
                      {n.date_evaluation ? new Date(n.date_evaluation).toLocaleDateString('fr-FR') : '—'}
                    </td>
                    <td style={{ padding: '10px' }}>
                      {n.valeur}/{n.bareme}
                    </td>
                    <td style={{ padding: '10px' }}>{n.appreciation || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </>
      )}
    </div>
  );
}