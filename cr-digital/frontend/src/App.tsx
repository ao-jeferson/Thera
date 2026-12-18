import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BarChart3, CalendarClock, Contrast, Factory, Flame, LogIn, LogOut } from 'lucide-react';
import { useState } from 'react';
import { BrowserRouter, NavLink, Route, Routes } from 'react-router-dom';
import { AuthModal } from './features/auth/AuthModal';
import { DashboardSection } from './features/dashboard/DashboardSection';
import { PiapsSection } from './features/piaps/PiapsSection';
import { RituaisPage } from './pages/RituaisPage';
import { SalaReuniaoPage } from './pages/SalaReuniaoPage';
import { useAppStore } from './store/useAppStore';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 30_000, retry: 1 },
  },
});

export function App() {
  const { plantaId, setPlantaId, highContrast, toggleHighContrast, session, setSession } = useAppStore();
  const [authOpen, setAuthOpen] = useState(false);

  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <div className={`app-shell ${highContrast ? 'high-contrast' : ''}`}>
          <a href="#main-content" className="skip-link">
            Pular para o conteúdo principal
          </a>

          <header className="topbar">
            <div className="brand">
              <Factory size={24} aria-hidden="true" />
              <div>
                <h1>CR Digital</h1>
                <span>Excelência Operacional &amp; Rotinas N1–N5</span>
              </div>
            </div>

            <nav aria-label="Navegação principal" style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <NavLink to="/" end className={({ isActive }) => `btn ${isActive ? 'btn-primary' : 'btn-secondary'}`}>
                <BarChart3 size={16} aria-hidden="true" /> Dashboard
              </NavLink>
              <NavLink to="/rituais" className={({ isActive }) => `btn ${isActive ? 'btn-primary' : 'btn-secondary'}`}>
                <CalendarClock size={16} aria-hidden="true" /> Rituais (N1–N5)
              </NavLink>
              <NavLink to="/piaps" className={({ isActive }) => `btn ${isActive ? 'btn-primary' : 'btn-secondary'}`}>
                <Flame size={16} aria-hidden="true" /> Anomalias (PIAPS)
              </NavLink>
            </nav>

            <div className="topbar-controls">
              <label htmlFor="planta-select" className="sr-only">
                Selecionar planta industrial
              </label>
              <select
                id="planta-select"
                value={plantaId}
                onChange={(e) => setPlantaId(Number(e.target.value))}
                className="select-control"
              >
                {Array.from({ length: 12 }, (_, idx) => idx + 1).map((id) => (
                  <option key={id} value={id}>
                    Planta #{id} (PL-{String(id).padStart(2, '0')})
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={toggleHighContrast}
                className="btn btn-secondary"
                aria-pressed={highContrast}
                aria-label="Alternar modo de alto contraste"
              >
                <Contrast size={16} aria-hidden="true" />
                <span>Alto Contraste</span>
              </button>

              {session ? (
                <button
                  type="button"
                  onClick={() => setSession(null)}
                  className="btn btn-secondary"
                  aria-label={`Sair da conta ${session.usuarioNome}`}
                >
                  <LogOut size={16} aria-hidden="true" />
                  <span>{session.usuarioNome} ({session.nivelMaximo})</span>
                </button>
              ) : (
                <button type="button" onClick={() => setAuthOpen(true)} className="btn btn-primary">
                  <LogIn size={16} aria-hidden="true" />
                  <span>Entrar / Criar Conta</span>
                </button>
              )}
            </div>
          </header>

          {!session && (
            <div className="demo-banner" role="status">
              <span>
                <strong>Modo Demonstração (Somente Leitura):</strong> em produção, dados industriais exigem login SSO/JWT.
              </span>
              <button type="button" className="btn btn-secondary" style={{ minHeight: 34, padding: '4px 12px' }} onClick={() => setAuthOpen(true)}>
                Fazer Login
              </button>
            </div>
          )}

          <main id="main-content" className="main-grid">
            <Routes>
              <Route path="/" element={<DashboardSection />} />
              <Route path="/rituais" element={<RituaisPage />} />
              <Route path="/reunioes/:id" element={<SalaReuniaoPage />} />
              <Route path="/piaps" element={<PiapsSection />} />
            </Routes>
          </main>

          <AuthModal open={authOpen} onClose={() => setAuthOpen(false)} />
        </div>
      </BrowserRouter>
    </QueryClientProvider>
  );
}

export default App;
