import { Alert, Box, Button, Card, CardContent, Chip, CssBaseline, Stack, ThemeProvider, Typography } from '@mui/material';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BarChart3, BookOpen, CalendarClock, Factory, Flame, Lock, LogIn, LogOut, Moon, ShieldCheck, Sun, Video } from 'lucide-react';
import { useMemo, useState } from 'react';
import { BrowserRouter, Link, NavLink, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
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

function AppLayout() {
  const { plantaId, setPlantaId, darkMode, toggleDarkMode, session, setSession, timerAtivo, pilarAtivo, resetTimer } = useAppStore();
  const [authOpen, setAuthOpen] = useState(false);
  const [confirmarLogout, setConfirmarLogout] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  const abrirAuthModal = () => {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    setAuthOpen(true);
  };

  const tentarSair = () => {
    const emSalaOuTimer = location.pathname.startsWith('/reunioes/') || timerAtivo;
    if (emSalaOuTimer) {
      setConfirmarLogout(true);
      return;
    }
    setSession(null);
    navigate('/');
  };

  const confirmarSaidaSessao = () => {
    resetTimer();
    setConfirmarLogout(false);
    setSession(null);
    navigate('/');
  };

  return (
          <div className={`app-shell ${darkMode ? 'dark-mode' : ''}`}>
            <a href="#main-content" className="skip-link">
              Pular para o conteúdo principal
            </a>

            {/* Sidebar lateral moderna quando autenticado */}
            {session && (
              <aside className="sidebar" aria-label="Menu lateral">
                <Stack spacing={3}>
                  <Link to="/" className="brand-link" aria-label="Ir para a Home Dashboard">
                    <div className="brand">
                      <Factory size={26} aria-hidden="true" color={darkMode ? '#90caf9' : '#0f4c81'} />
                      <div>
                        <h1>CR Digital</h1>
                        <span>Rotinas N1–N5</span>
                      </div>
                    </div>
                  </Link>

                  <nav aria-label="Navegação principal" style={{ display: 'grid', gap: 6 }}>
                    <NavLink to="/" end style={{ textDecoration: 'none' }}>
                      {({ isActive }) => (
                        <Button fullWidth sx={{ justifyContent: 'flex-start' }} variant={isActive ? 'contained' : 'text'} color="primary" startIcon={<BarChart3 size={17} aria-hidden="true" />}>
                          Dashboard
                        </Button>
                      )}
                    </NavLink>
                    <NavLink to="/rituais" style={{ textDecoration: 'none' }}>
                      {({ isActive }) => (
                        <Button fullWidth sx={{ justifyContent: 'flex-start' }} variant={isActive ? 'contained' : 'text'} color="primary" startIcon={<CalendarClock size={17} aria-hidden="true" />}>
                          Rituais
                        </Button>
                      )}
                    </NavLink>
                    <NavLink to="/piaps" style={{ textDecoration: 'none' }}>
                      {({ isActive }) => (
                        <Button fullWidth sx={{ justifyContent: 'flex-start' }} variant={isActive ? 'contained' : 'text'} color="primary" startIcon={<Flame size={17} aria-hidden="true" />}>
                          PIAPS
                        </Button>
                      )}
                    </NavLink>
                    <NavLink to="/guia" style={{ textDecoration: 'none' }}>
                      {({ isActive }) => (
                        <Button fullWidth sx={{ justifyContent: 'flex-start' }} variant={isActive ? 'contained' : 'text'} color="secondary" startIcon={<BookOpen size={17} aria-hidden="true" />}>
                          Como Usar
                        </Button>
                      )}
                    </NavLink>
                  </nav>
                </Stack>

                <Box sx={{ p: 1.5, borderRadius: 2, bgcolor: 'action.hover' }}>
                  <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                    Operação Multi-Tenant
                  </Typography>
                  <Typography variant="body2" sx={{ fontWeight: 700 }}>
                    Nível {session.nivelMaximo} · Ativo
                  </Typography>
                </Box>
              </aside>
            )}

            <div className="main-area">
              <header className="topbar">
                {!session ? (
                  <Link to="/" className="brand-link" aria-label="Ir para a Home Dashboard">
                    <div className="brand">
                      <Factory size={26} aria-hidden="true" color={darkMode ? '#90caf9' : '#0f4c81'} />
                      <div>
                        <h1>CR Digital</h1>
                        <span>Gestão de Rotinas N1–N5</span>
                      </div>
                    </div>
                  </Link>
                ) : (
                  <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 12 }}>
                    <div className="plant-switcher" role="region" aria-label="Planta industrial selecionada">
                      <Factory size={22} aria-hidden="true" color={darkMode ? '#90caf9' : '#0f4c81'} />
                      <div>
                        <label htmlFor="planta-select" className="plant-switcher-label">
                          Planta Atual
                        </label>
                        <select
                          id="planta-select"
                          aria-label="Selecionar planta industrial"
                          value={plantaId}
                          onChange={(e) => setPlantaId(Number(e.target.value))}
                        >
                          {Array.from({ length: session.nivelMaximo === 'N1' ? 1 : 12 }, (_, idx) => idx + 1).map((id) => (
                            <option key={id} value={id}>
                              Planta #{id} (PL-{String(id).padStart(2, '0')})
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="user-context-strip" aria-label="Informações da sessão do usuário">
                      <span className="pill">Perfil: {session.nivelMaximo}</span>
                      <span className="pill">Tenant: {session.tenantId}</span>
                      {timerAtivo && <span className="pill pill-top3">Pauta ativa: {pilarAtivo}</span>}
                    </div>
                  </div>
                )}

                <div className="topbar-controls">
                  <Button
                    variant="outlined"
                    color="inherit"
                    onClick={toggleDarkMode}
                    aria-pressed={darkMode}
                    aria-label={darkMode ? 'Alternar para tema claro' : 'Alternar para tema escuro'}
                    startIcon={darkMode ? <Sun size={16} aria-hidden="true" /> : <Moon size={16} aria-hidden="true" />}
                  >
                    {darkMode ? 'Tema Claro' : 'Tema Escuro'}
                  </Button>

                  {session ? (
                    <Button
                      variant="outlined"
                      color="success"
                      onClick={tentarSair}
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
                  <Box sx={{ maxWidth: 920, mx: 'auto', mt: 2, display: 'grid', gap: 3 }}>
                    <div className="hero-card">
                      <Stack spacing={2} sx={{ alignItems: 'flex-start' }}>
                        <Chip
                          icon={<Lock size={14} aria-hidden="true" />}
                          label="Plataforma Industrial Multi-Tenant"
                          sx={{ bgcolor: 'rgba(255,255,255,0.18)', color: '#ffffff', fontWeight: 600 }}
                        />
                        <Typography variant="h3" sx={{ fontWeight: 800, letterSpacing: '-0.02em' }}>
                          Excelência Operacional em Tempo Real
                        </Typography>
                        <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
                          <Chip icon={<BarChart3 size={14} aria-hidden="true" />} label="OEE · Delay · Speed Loss · Waste" sx={{ bgcolor: 'rgba(255,255,255,0.14)', color: '#ffffff' }} />
                          <Chip icon={<Video size={14} aria-hidden="true" />} label="War Room N1–N5 · SignalR" sx={{ bgcolor: 'rgba(255,255,255,0.14)', color: '#ffffff' }} />
                          <Chip icon={<ShieldCheck size={14} aria-hidden="true" />} label="SSO SAML / GitHub · 2FA" sx={{ bgcolor: 'rgba(255,255,255,0.14)', color: '#ffffff' }} />
                        </Stack>
                        <Button
                          variant="contained"
                          size="large"
                          onClick={abrirAuthModal}
                          startIcon={<ShieldCheck size={18} aria-hidden="true" />}
                          sx={{ bgcolor: '#ffffff', color: '#0f4c81', '&:hover': { bgcolor: '#f1f5f9' } }}
                        >
                          Entrar ou Criar Conta Agora
                        </Button>
                      </Stack>
                    </div>

                    <div className="kpi-grid">
                      <Card variant="outlined">
                        <CardContent>
                          <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center', mb: 1 }}>
                            <span className="kpi-icon-badge"><BarChart3 size={18} aria-hidden="true" /></span>
                            <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                              KPIs &amp; Semáforos
                            </Typography>
                          </Stack>
                          <Typography variant="body2" color="text.secondary">
                            Série de 10 períodos, Mapa de Atenção e Override N3+.
                          </Typography>
                        </CardContent>
                      </Card>
                      <Card variant="outlined">
                        <CardContent>
                          <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center', mb: 1 }}>
                            <span className="kpi-icon-badge"><Video size={18} aria-hidden="true" /></span>
                            <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                              War Room estilo Teams
                            </Typography>
                          </Stack>
                          <Typography variant="body2" color="text.secondary">
                            Link público, cronômetro ao vivo, ata PDF/MD e tradução.
                          </Typography>
                        </CardContent>
                      </Card>
                      <Card variant="outlined">
                        <CardContent>
                          <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center', mb: 1 }}>
                            <span className="kpi-icon-badge"><ShieldCheck size={18} aria-hidden="true" /></span>
                            <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                              SSO &amp; 2FA Integrados
                            </Typography>
                          </Stack>
                          <Typography variant="body2" color="text.secondary">
                            SAML, Google, GitHub, JWT e 2º fator TOTP ou E-mail.
                          </Typography>
                        </CardContent>
                      </Card>
                    </div>

                    <Alert severity="info">
                      Por segurança, os dados das plantas fabris ficam ocultos até a autenticação.
                    </Alert>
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

              <footer className="app-footer" role="contentinfo">
                <span>
                  <strong>CR Digital</strong> · Gestão Operacional N1–N5
                </span>
                <span>
                  {session
                    ? `Planta #${plantaId} (PL-${String(plantaId).padStart(2, '0')}) · ${session.usuarioNome} (${session.nivelMaximo})`
                    : 'Acesso protegido · SSO & 2FA'}
                </span>
              </footer>
            </div>

            <AuthModal open={authOpen} onClose={() => setAuthOpen(false)} />

            {confirmarLogout && (
              <div className="modal-backdrop" role="presentation">
                <div className="modal" role="dialog" aria-modal="true" aria-labelledby="logout-confirm-title">
                  <header className="modal-header">
                    <h2 id="logout-confirm-title">Confirmar saída da sessão?</h2>
                  </header>
                  <p className="subtitle">
                    Você está em uma sala de reunião ou com cronômetro ativo. Ao sair, a sessão atual será encerrada.
                  </p>
                  <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
                    <button type="button" className="btn btn-secondary" onClick={() => setConfirmarLogout(false)}>
                      Continuar na sessão
                    </button>
                    <button type="button" className="btn btn-primary" onClick={confirmarSaidaSessao}>
                      Sair mesmo assim
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
  );
}

export function App() {
  const darkMode = useAppStore((s) => s.darkMode);
  const theme = useMemo(() => createCrTheme(darkMode), [darkMode]);

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <QueryClientProvider client={queryClient}>
        <BrowserRouter>
          <AppLayout />
        </BrowserRouter>
      </QueryClientProvider>
    </ThemeProvider>
  );
}

export default App;
