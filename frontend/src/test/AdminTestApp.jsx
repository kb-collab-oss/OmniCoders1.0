import { Route, Routes } from 'react-router-dom';
import ProtectedRoute from '../auth/ProtectedRoute';
import SiteLayout from '../components/SiteLayout';
import HomePage from '../pages/HomePage';
import LoginPage from '../pages/LoginPage';
import RegisterPage from '../pages/RegisterPage';
import AdminLayout from '../admin/AdminLayout';
import AdminDashboard from '../admin/AdminDashboard';
import ClassesPage from '../admin/ClassesPage';
import ElevesPage from '../admin/ElevesPage';
import TimetablePage from '../admin/TimetablePage';
import JustificatifsPage from '../admin/JustificatifsPage';
import CirculairesPage from '../admin/CirculairesPage';
import AutorisationsPage from '../admin/AutorisationsPage';
import SanctionsPage from '../admin/SanctionsPage';
import DashboardPage from '../pages/DashboardPage';
import { ForbiddenPage, NotFoundPage } from '../pages/StatusPages';

export default function App() {
  return (
    <Routes>
      {/* Connexion et inscription : écran partagé, sans navbar ni footer */}
      <Route path="/connexion" element={<LoginPage />} />
      <Route path="/inscription" element={<RegisterPage />} />
      {/* Administration : direction et super-admin. Le backend contrôle aussi les rôles (cette garde ne protège que l'affichage). */}
      <Route
        path="/admin"
        element={
          <ProtectedRoute roles={['administration', 'super_admin']}>
            <AdminLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<AdminDashboard />} />
        <Route path="eleves" element={<ElevesPage />} />
        <Route path="classes" element={<ClassesPage />} />
        <Route path="emploi-du-temps" element={<TimetablePage />} />
        <Route path="justificatifs" element={<JustificatifsPage />} />
        <Route path="circulaires" element={<CirculairesPage />} />
        <Route path="autorisations" element={<AutorisationsPage />} />
        <Route path="sanctions" element={<SanctionsPage />} />
      </Route>
      <Route element={<SiteLayout />}>
        <Route path="/" element={<HomePage />} />
        <Route
          path="/espace"
          element={
            <ProtectedRoute>
              <DashboardPage />
            </ProtectedRoute>
          }
        />
        <Route path="/acces-refuse" element={<ForbiddenPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
