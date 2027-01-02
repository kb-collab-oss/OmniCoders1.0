import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthContext } from '../auth/AuthContext';
import '@fontsource-variable/bricolage-grotesque';
import '@fontsource-variable/figtree';
import '../styles/app.css';
import AdminLayout from './AdminLayout';
import AdminDashboard from './AdminDashboard';
import ClassesPage from './ClassesPage';
import ElevesPage from './ElevesPage';
import TimetablePage from './TimetablePage';
import JustificatifsPage from './JustificatifsPage';
import CirculairesPage from './CirculairesPage';
import AutorisationsPage from './AutorisationsPage';
import SanctionsPage from './SanctionsPage';
import NotesPage from './NotesPage';

// La session vient de l'application de l'équipe (connexion gérée dans App.jsx) : ce contexte ne fournit donc
// que ce dont l'administration a besoin (user, logout), sans login ni register.
export default function AdminApp({ user, onLogout }) {
  // Les styles de l'administration restent dans la page : on recharge à la déconnexion pour que
  // l'élève ou le parent qui se connecte ensuite n'hérite pas de ces styles.
  const logout = () => {
    onLogout();
    window.location.reload();
  };
  return (
    <AuthContext.Provider value={{ user, loading: false, logout }}>
      <BrowserRouter>
        <Routes>
          <Route path="/admin" element={<AdminLayout />}>
            <Route index element={<AdminDashboard />} />
            <Route path="eleves" element={<ElevesPage />} />
            <Route path="classes" element={<ClassesPage />} />
            <Route path="emploi-du-temps" element={<TimetablePage />} />
            <Route path="justificatifs" element={<JustificatifsPage />} />
            <Route path="circulaires" element={<CirculairesPage />} />
            <Route path="autorisations" element={<AutorisationsPage />} />
            <Route path="sanctions" element={<SanctionsPage />} />
            <Route path="notes" element={<NotesPage />} />
          </Route>
          <Route path="*" element={<Navigate to="/admin" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthContext.Provider>
  );
}
