import { Alert, Box, Button, Card, CardContent, Chip, CssBaseline, Stack, ThemeProvider, Typography } from '@mui/material';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BarChart3, BookOpen, CalendarClock, Contrast, Factory, Flame, Lock, LogIn, LogOut, ShieldCheck } from 'lucide-react';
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
                  <span>Gestão de Rotinas N1–N5</span>
                </div>
              </div>

              {session && (
                <nav aria-label="Navegação principal" style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <NavLink to="/" end style={{ textDecoration: 'none' }}>
                    {({ isActive }) => (
                      <Button variant={isActive ? 'contained' : 'text'} color="primary" startIcon={<BarChart3 size={16} aria-hidden="true" />}>
                        Dashboard
                      </Button>
                    )}
                  </NavLink>
                  <NavLink to="/rituais" style={{ textDecoration: 'none' }}>
                    {({ isActive }) => (
                      <Button variant={isActive ? 'contained' : 'text'} color="primary" startIcon={<CalendarClock size={16} aria-hidden="true" />}>
                        Rituais
                      </Button>
                    )}
                  </NavLink>
                  <NavLink to="/piaps" style={{ textDecoration: 'none' }}>
                    {({ isActive }) => (
                      <Button variant={isActive ? 'contained' : 'text'} color="primary" startIcon={<Flame size={16} aria-hidden="true" />}>
                        PIAPS
                      </Button>
                    )}
                  </NavLink>
                  <NavLink to="/guia" style={{ textDecoration: 'none' }}>
                    {({ isActive }) => (
                      <Button variant={isActive ? 'contained' : 'text'} color="secondary" startIcon={<BookOpen size={16} aria-hidden="true" />}>
                        Como Usar
                      </Button>
                    )}
                  </NavLink>
                </nav>
              )}

              <div className="topbar-controls">
                {session && (
                  <>
                    <label htmlFor="planta-select" className="sr-only">
                      Selecionar planta industrial
                    </label>
                    <select
                      id="planta-select"
                      value={plantaId}
                      onChange={(e) => setPlantaId(Number(e.target.value))}
                      className="select-control"
                    >
                      {Array.from({ length: session.nivelMaximo === 'N1' ? 1 : 12 }, (_, idx) => idx + 1).map((id) => (
                        <option key={id} value={id}>
                          Planta #{id} (PL-{String(id).padStart(2, '0')})
                        </option>
                      ))}
                    </select>
                  </>
                )}

                <Button
                  variant="outlined"
                  color="inherit"
                  onClick={toggleHighContrast}
                  aria-pressed={highContrast}
                  aria-label="Alternar modo de alto contraste"
                  startIcon={<Contrast size={16} aria-hidden="true" />}
                >
                  Contraste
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

            <main id="main-content" className="main-grid">
              {!session ? (
                <Box sx={{ maxWidth: 680, mx: 'auto', mt: 4 }}>
                  <Card variant="outlined" sx={{ p: 3 }}>
                    <CardContent>
                      <Stack spacing={2.5} sx={{ alignItems: 'flex-start' }}>
                        <Chip icon={<Lock size={14} aria-hidden="true" />} label="Ambiente Corporativo Protegido" color="primary" variant="outlined" />
                        <Typography variant="h4" sx={{ fontWeight: 700 }}>
                          Bem-vindo ao CR Digital
                        </Typography>
                        <Typography variant="body1" color="text.secondary">
                          Plataforma de gestão de rotinas industriais (N1–N5), indicadores em tempo real (OEE, Delay, Speed Loss, Waste),
                          salas de reunião síncronas e tratativa de anomalias (PIAPS).
                        </Typography>
                        <Alert severity="info" sx={{ width: '100%' }}>
                          Por segurança, os dados das plantas fabris só são exibidos após autenticação via <strong>SSO (SAML, Google, GitHub)</strong> ou conta local.
                        </Alert>
                        <Button
                          variant="contained"
                          size="large"
                          color="primary"
                          onClick={abrirAuthModal}
                          startIcon={<ShieldCheck size={18} aria-hidden="true" />}
                        >
                          Entrar ou Criar Conta Agora
                        </Button>
                      </Stack>
                    </CardContent>
                  </Card>
                </Box>
              ) : (
                <Routes>
                  <Route path="/" element={<DashboardSection />} />
                  <Route path="/rituais" element={<RituaisPage />} />
                  <Route path="/reunioes/:id" element={<SalaReuniaoPage />} />
                  <Route path="/piaps" element={<PiapsSection />} />
                  <Route path="/guia" element={<GuiaUsoPage />} />
                </Routes>
              )}
            </main>

            <AuthModal open={authOpen} onClose={() => setAuthOpen(false)} />
          </div>
        </BrowserRouter>
      </QueryClientProvider>
    </ThemeProvider>
  );
}

export default App;
