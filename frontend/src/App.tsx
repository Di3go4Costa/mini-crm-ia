import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './auth/AuthContext';
import Layout from './components/Layout';
import KanbanPage from './pages/KanbanPage';
import LoginPage from './pages/LoginPage';

const AnalyticsPage = lazy(() => import('./pages/AnalyticsPage'));

export default function App() {
  const { user, loading } = useAuth();
  if (loading) return <p className="p-8 text-slate-500">Cargando…</p>;
  if (!user) return <LoginPage />;
  return (
    <Layout>
      <Suspense fallback={<p className="text-slate-500">Cargando…</p>}>
        <Routes>
          <Route path="/" element={<KanbanPage />} />
          <Route path="/metricas" element={<AnalyticsPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </Layout>
  );
}
