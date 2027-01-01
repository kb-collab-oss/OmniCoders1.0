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

// La session vient de l'application de l'équipe (connexion gérée dans App.jsx).
export default function AdminApp({ user, onLogout }) {
  return (
    <AuthContext.Provider value={{ user, loading: false, logout: onLogout }}>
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
            <Route path="*" element={<NotFoundPage />} />
          </Route>
          <Route path="*" element={<Navigate to="/admin" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthContext.Provider>
  );
}
