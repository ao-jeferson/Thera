import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Contrast, Factory, LogIn, LogOut } from 'lucide-react';
import { useState } from 'react';
import { AuthModal } from './features/auth/AuthModal';
import { DashboardSection } from './features/dashboard/DashboardSection';
import { PiapsSection } from './features/piaps/PiapsSection';
import { ReunioesSection } from './features/reunioes/ReunioesSection';
import { TranscricaoSala } from './features/reunioes/TranscricaoSala';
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
                <span>Entrar (SSO / 2FA)</span>
              </button>
            )}
          </div>
        </header>

        <main id="main-content" className="main-grid">
          <DashboardSection />
          <ReunioesSection />
          <TranscricaoSala />
          <PiapsSection />
        </main>

        <AuthModal open={authOpen} onClose={() => setAuthOpen(false)} />
      </div>
    </QueryClientProvider>
  );
}

export default App;
