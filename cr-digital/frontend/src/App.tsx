import { Alert, Button, Chip, CssBaseline, ThemeProvider } from '@mui/material';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BarChart3, BookOpen, CalendarClock, Contrast, Factory, Flame, LogIn, LogOut } from 'lucide-react';
import { useMemo, useState } from 'react';
import { BrowserRouter, NavLink, Route, Routes } from 'react-router-dom';
import { AuthModal } from './features/auth/AuthModal';
import { DashboardSection } from './features/dashboard/DashboardSection';
import { PiapsSection } from './features/piaps/PiapsSection';
import { GuiaUsoPage } from './pages/GuiaUsoPage';
import { RituaisPage } from './pages/RituaisPage';
import { SalaReuniaoPage } from './pages/SalaReuniaoPage';
import { useAppStore } from './store/useAppStore';
import { createCrTheme } from './theme';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 30_000, retry: 1 },
  },
});

export function App() {
  const { plantaId, setPlantaId, highContrast, toggleHighContrast, session, setSession } = useAppStore();
  const [authOpen, setAuthOpen] = useState(false);
  const theme = useMemo(() => createCrTheme(highContrast), [highContrast]);
  const abrirAuthModal = () => {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    setAuthOpen(true);
  };

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <QueryClientProvider client={queryClient}>
        <BrowserRouter>
          <div className={`app-shell ${highContrast ? 'high-contrast' : ''}`}>
            <a href="#main-content" className="skip-link">
              Pular para o conteúdo principal
            </a>

            <header className="topbar">
              <div className="brand">
                <Factory size={26} aria-hidden="true" color={highContrast ? '#facc15' : '#0f4c81'} />
                <div>
                  <h1>CR Digital</h1>
                  <span>Excelência Operacional &amp; Rotinas N1–N5</span>
                </div>
              </div>

              <nav aria-label="Navegação principal" style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <NavLink to="/" end style={{ textDecoration: 'none' }}>
                  {({ isActive }) => (
                    <Button variant={isActive ? 'contained' : 'outlined'} color="primary" startIcon={<BarChart3 size={16} aria-hidden="true" />}>
                      Dashboard
                    </Button>
                  )}
                </NavLink>
                <NavLink to="/rituais" style={{ textDecoration: 'none' }}>
                  {({ isActive }) => (
                    <Button variant={isActive ? 'contained' : 'outlined'} color="primary" startIcon={<CalendarClock size={16} aria-hidden="true" />}>
                      Rituais (N1–N5)
                    </Button>
                  )}
                </NavLink>
                <NavLink to="/piaps" style={{ textDecoration: 'none' }}>
                  {({ isActive }) => (
                    <Button variant={isActive ? 'contained' : 'outlined'} color="primary" startIcon={<Flame size={16} aria-hidden="true" />}>
                      Anomalias (PIAPS)
                    </Button>
                  )}
                </NavLink>
                <NavLink to="/guia" style={{ textDecoration: 'none' }}>
                  {({ isActive }) => (
                    <Button variant={isActive ? 'contained' : 'outlined'} color="secondary" startIcon={<BookOpen size={16} aria-hidden="true" />}>
                      Como Usar
                    </Button>
                  )}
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

                <Button
                  variant="outlined"
                  color="inherit"
                  onClick={toggleHighContrast}
                  aria-pressed={highContrast}
                  aria-label="Alternar modo de alto contraste"
                  startIcon={<Contrast size={16} aria-hidden="true" />}
                >
                  Alto Contraste
                </Button>

                {session ? (
                  <Button
                    variant="outlined"
                    color="success"
                    onClick={() => setSession(null)}
                    aria-label={`Sair da conta ${session.usuarioNome}`}
                    startIcon={<LogOut size={16} aria-hidden="true" />}
                  >
                    {session.usuarioNome} <Chip size="small" label={session.nivelMaximo} color="success" sx={{ ml: 1 }} />
                  </Button>
                ) : (
                  <Button
                    variant="contained"
                    color="primary"
                    onClick={abrirAuthModal}
                    startIcon={<LogIn size={16} aria-hidden="true" />}
                  >
                    Entrar / Criar Conta
                  </Button>
                )}
              </div>
            </header>

            {!session && (
              <Alert
                severity="info"
                sx={{ borderRadius: 0, justifyContent: 'space-between', alignItems: 'center' }}
                action={
                  <Button color="inherit" size="small" variant="outlined" onClick={abrirAuthModal}>
                    Fazer Login
                  </Button>
                }
              >
                <strong>Modo Demonstração (Somente Leitura):</strong> em produção, dados industriais exigem login SSO/JWT.
              </Alert>
            )}

            <main id="main-content" className="main-grid">
              <Routes>
                <Route path="/" element={<DashboardSection />} />
                <Route path="/rituais" element={<RituaisPage />} />
                <Route path="/reunioes/:id" element={<SalaReuniaoPage />} />
                <Route path="/piaps" element={<PiapsSection />} />
                <Route path="/guia" element={<GuiaUsoPage />} />
              </Routes>
            </main>

            <AuthModal open={authOpen} onClose={() => setAuthOpen(false)} />
          </div>
        </BrowserRouter>
      </QueryClientProvider>
    </ThemeProvider>
  );
}

export default App;
