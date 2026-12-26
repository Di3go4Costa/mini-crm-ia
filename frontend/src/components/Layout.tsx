import type { ReactNode } from 'react';
import { NavLink } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';

const link = ({ isActive }: { isActive: boolean }) =>
  `rounded-lg px-3 py-2 text-sm font-medium ${isActive ? 'bg-indigo-600 text-white' : 'text-slate-300 hover:bg-slate-800'}`;

export default function Layout({ children }: { children: ReactNode }) {
  const { user, logout } = useAuth();
  return (
    <div className="min-h-screen md:flex">
      <aside className="flex flex-wrap items-center gap-2 bg-slate-900 p-3 md:sticky md:top-0 md:h-screen md:w-56 md:flex-col md:items-stretch">
        <strong className="mr-2 text-white md:mb-4">Embudo CRM</strong>
        <nav className="flex gap-1 md:flex-col">
          <NavLink to="/" end className={link}>Tablero</NavLink>
          <NavLink to="/metricas" className={link}>Métricas</NavLink>
        </nav>
        <div className="ml-auto flex items-center gap-2 text-xs text-slate-400 md:ml-0 md:mt-auto md:flex-col md:items-start">
          <span>{user?.fullName} · {user?.role === 'ADMIN' ? 'Admin' : 'Agente'}</span>
          <button className="underline hover:text-white" onClick={() => void logout()}>Cerrar sesión</button>
        </div>
      </aside>
      <main className="min-w-0 flex-1 p-4 md:p-6">{children}</main>
    </div>
  );
}
