import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { ROLE_LABELS } from '../auth/roles';
import Icon from '../components/Icons';
import Logo from '../components/Logo';

const ITEMS = [
  { to: '/admin', label: 'Tableau de bord', icon: 'dashboard', end: true },
  { to: '/admin/eleves', label: 'Élèves et parents', icon: 'student' },
  { to: '/admin/classes', label: 'Classes et affectations', icon: 'classes' },
  { to: '/admin/emploi-du-temps', label: 'Emploi du temps', icon: 'timetable' },
  { to: '/admin/notes', label: 'Notes publiées', icon: 'classes' },
  { to: '/admin/justificatifs', label: 'Justificatifs', icon: 'justify' },
  { to: '/admin/circulaires', label: 'Circulaires', icon: 'megaphone' },
  { to: '/admin/autorisations', label: 'Autorisations de sortie', icon: 'permission' },
  { to: '/admin/sanctions', label: 'Sanctions', icon: 'gavel' },
];

export default function AdminLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const name = [user.prenom, user.nom].filter(Boolean).join(' ') || user.email;

  function handleLogout() {
    logout();
    navigate('/', { replace: true });
  }

  return (
    <div className="admin">
      <aside className="admin-side">
        <Link to="/admin" className="brand" aria-label="Carnet de correspondance, tableau de bord">
          <Logo size={34} />
          <span className="brand-name">Carnet</span>
        </Link>
        <nav aria-label="Administration" className="admin-nav">
          {ITEMS.map((i) => (
            <NavLink key={i.to} to={i.to} end={i.end} className="admin-link">
              <Icon name={i.icon} />
              <span>{i.label}</span>
            </NavLink>
          ))}
        </nav>
        <div className="admin-user">
          <p className="admin-user-name">{name}</p>
          <p className="admin-user-role">{ROLE_LABELS[user.role] ?? user.role}</p>
          <button type="button" className="admin-logout" onClick={handleLogout}>
            <Icon name="logout" />
            <span>Se déconnecter</span>
          </button>
        </div>
      </aside>
      <main className="admin-main">
        <Outlet />
      </main>
    </div>
  );
}
