import { Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, Divider, IconButton, Stack, Tab, Tabs, TextField, Typography } from '@mui/material';
import { KeyRound, Mail, ShieldCheck, UserPlus, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { api } from '../../api/client';
import { useAppStore } from '../../store/useAppStore';

const GOOGLE_CLIENT_ID = (import.meta.env.VITE_GOOGLE_CLIENT_ID ?? '').trim();
const GITHUB_CLIENT_ID = (import.meta.env.VITE_GITHUB_CLIENT_ID ?? '').trim();

declare global {
  interface Window {
    google?: {
      accounts?: {
        id?: {
          initialize: (opts: { client_id: string; callback: (r: { credential?: string }) => void }) => void;
          prompt: () => void;
        };
      };
    };
  }
}

interface Props {
  open: boolean;
  onClose: () => void;
}

export function AuthModal({ open, onClose }: Props) {
  const { setSession, plantaId } = useAppStore();
  const [aba, setAba] = useState<'login' | 'register'>('login');
  const [nome, setNome] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [nivelMaximo, setNivelMaximo] = useState('N2');
  const [canal2Fa, setCanal2Fa] = useState<'NONE' | 'TOTP' | 'EMAIL'>('NONE');
  const [totpCode, setTotpCode] = useState('');
  const [needs2Fa, setNeeds2Fa] = useState(false);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [loadingProvider, setLoadingProvider] = useState<string | null>(null);
  const [providerNaoConfigurado, setProviderNaoConfigurado] = useState<'GOOGLE' | 'GITHUB' | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const code = params.get('code');
    const provider = params.get('provider');
    if (provider === 'github' && code) {
      window.history.replaceState({}, '', window.location.pathname);
      setLoadingProvider('GITHUB');
      api
        .ssoGitHub(code, `${window.location.origin}/?provider=github`)
        .then((res) => {
          setSession({
            accessToken: res.accessToken,
            refreshToken: res.refreshToken,
            usuarioNome: res.usuarioNome,
            nivelMaximo: res.nivelMaximo,
            tenantId: res.tenantId,
          });
          onClose();
        })
        .catch((err) => setErro(`Falha ao autenticar com GitHub: ${(err as Error).message}`))
        .finally(() => setLoadingProvider(null));
    }
  }, [onClose, setSession]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErro(null);
    setInfoMsg(null);
    setLoadingProvider('LOCAL');
    try {
      const res = await api.login(email, password, needs2Fa ? totpCode : undefined);
      if (res.requiresTwoFactor) {
        setNeeds2Fa(true);
        setInfoMsg('2FA ativo! Informe o código do Authenticator ou clique em "Enviar código por E-mail".');
      } else if (res.accessToken && res.refreshToken) {
        setSession({
          accessToken: res.accessToken,
          refreshToken: res.refreshToken,
          usuarioNome: res.usuarioNome ?? email,
          nivelMaximo: res.nivelMaximo ?? 'N1',
          tenantId: res.tenantId,
        });
        setNeeds2Fa(false);
        setTotpCode('');
        setEmail('');
        setPassword('');
        onClose();
      }
    } catch (err) {
      setErro((err as Error).message);
    } finally {
      setLoadingProvider(null);
    }
  };

  const handleEnviarOtpEmail = async () => {
    setErro(null);
    try {
      const res = await api.sendEmailOtp(email);
      setInfoMsg(`Código enviado para ${email} (Dev OTP: ${res.codigo_dev})`);
    } catch (err) {
      setErro((err as Error).message);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setErro(null);
    setInfoMsg(null);
    setLoadingProvider('REGISTER');
    try {
      const res = await api.register(nome, email, password, plantaId, nivelMaximo);
      if (res.accessToken && res.refreshToken) {
        if (canal2Fa === 'EMAIL') {
          await api.enableEmail2Fa(res.accessToken);
        } else if (canal2Fa === 'TOTP') {
          await api.setupTotp(res.accessToken);
        }

        setSession({
          accessToken: res.accessToken,
          refreshToken: res.refreshToken,
          usuarioNome: res.usuarioNome,
          nivelMaximo: res.nivelMaximo,
          tenantId: res.tenantId,
        });
        setAba('login');
        setNome('');
        setEmail('');
        setPassword('');
        onClose();
      }
    } catch (err) {
      setErro((err as Error).message);
    } finally {
      setLoadingProvider(null);
    }
  };

  const carregarGoogleGis = () =>
    new Promise<void>((resolve, reject) => {
      if (window.google?.accounts?.id) {
        resolve();
        return;
      }
      const script = document.createElement('script');
      script.src = 'https://accounts.google.com/gsi/client';
      script.async = true;
      script.onload = () => resolve();
      script.onerror = () => reject(new Error('Falha ao carregar Google Identity Services.'));
      document.head.appendChild(script);
    });

  const handleSso = async (provider: 'GOOGLE' | 'GITHUB' | 'SAML') => {
    setErro(null);
    setInfoMsg(null);

    if (provider === 'GOOGLE') {
      if (!GOOGLE_CLIENT_ID) {
        setProviderNaoConfigurado('GOOGLE');
        return;
      }
      setLoadingProvider('GOOGLE');
      try {
        await carregarGoogleGis();
        window.google?.accounts?.id?.initialize({
          client_id: GOOGLE_CLIENT_ID,
          callback: async (resp) => {
            if (!resp.credential) {
              setErro('Google não retornou credencial válida.');
              setLoadingProvider(null);
              return;
            }
            try {
              const res = await api.ssoGoogle(resp.credential);
              setSession({
                accessToken: res.accessToken,
                refreshToken: res.refreshToken,
                usuarioNome: res.usuarioNome,
                nivelMaximo: res.nivelMaximo,
                tenantId: res.tenantId,
              });
              onClose();
            } catch (err) {
              setErro(`Falha ao autenticar com Google: ${(err as Error).message}`);
            } finally {
              setLoadingProvider(null);
            }
          },
        });
        window.google?.accounts?.id?.prompt();
      } catch (err) {
        setErro((err as Error).message);
        setLoadingProvider(null);
      }
      return;
    }

    if (provider === 'GITHUB') {
      if (!GITHUB_CLIENT_ID) {
        setProviderNaoConfigurado('GITHUB');
        return;
      }
      const redirectUri = encodeURIComponent(`${window.location.origin}/?provider=github`);
      window.location.href = `https://github.com/login/oauth/authorize?client_id=${encodeURIComponent(GITHUB_CLIENT_ID)}&scope=read:user%20user:email&redirect_uri=${redirectUri}`;
      return;
    }

    setLoadingProvider(provider);
    try {
      const emailSso = email.trim() || `usuario.${provider.toLowerCase()}@planta.com`;
      const nomeSso = nome.trim() || `Usuário ${provider}`;
      const res = await api.ssoDemo(provider, emailSso, nomeSso);
      setSession({
        accessToken: res.accessToken,
        refreshToken: res.refreshToken,
        usuarioNome: res.usuarioNome,
        nivelMaximo: res.nivelMaximo,
        tenantId: res.tenantId,
      });
      onClose();
    } catch (err) {
      setErro(`Falha ao autenticar com ${provider}: ${(err as Error).message}`);
    } finally {
      setLoadingProvider(null);
    }
  };

  return (
    <>
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm" aria-labelledby="auth-modal-title">
      <DialogTitle id="auth-modal-title" sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span>Acesso CR Digital (SSO / 2FA)</span>
        <IconButton onClick={onClose} aria-label="Fechar modal de login" size="small">
          <X size={18} aria-hidden="true" />
        </IconButton>
      </DialogTitle>

      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          {erro && (
            <Alert severity="error" role="alert" aria-live="assertive">
              {erro}
            </Alert>
          )}
          {infoMsg && (
            <Alert severity="info" role="status" aria-live="polite">
              {infoMsg}
            </Alert>
          )}

          <Box>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
              <strong>Primeiro acesso via SSO?</strong> Sua conta é criada automaticamente ao entrar pelo provedor:
            </Typography>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
              <Button
                variant="outlined"
                color="primary"
                fullWidth
                startIcon={<ShieldCheck size={16} aria-hidden="true" />}
                onClick={() => handleSso('SAML')}
                disabled={loadingProvider !== null}
              >
                {loadingProvider === 'SAML' ? 'Conectando...' : 'SAML'}
              </Button>
              <Button
                variant="outlined"
                color="secondary"
                fullWidth
                onClick={() => handleSso('GOOGLE')}
                disabled={loadingProvider !== null}
              >
                {loadingProvider === 'GOOGLE' ? 'Conectando...' : 'Google'}
              </Button>
              <Button
                variant="outlined"
                color="inherit"
                fullWidth
                onClick={() => handleSso('GITHUB')}
                disabled={loadingProvider !== null}
              >
                {loadingProvider === 'GITHUB' ? 'Conectando...' : 'GitHub'}
              </Button>
            </Stack>
          </Box>

          <Divider>ou acesso local</Divider>

          <Tabs
            value={aba}
            onChange={(_, v) => { setAba(v); setErro(null); setInfoMsg(null); }}
            variant="fullWidth"
            aria-label="Modo de acesso local"
          >
            <Tab value="login" label="Entrar (Local)" />
            <Tab value="register" label="Criar Conta" />
          </Tabs>

          {aba === 'login' ? (
            <form onSubmit={handleLogin}>
              <Stack spacing={1.5}>
                <TextField
                  label="E-mail corporativo"
                  type="email"
                  required
                  fullWidth
                  size="small"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
                <TextField
                  label="Senha"
                  type="password"
                  required
                  fullWidth
                  size="small"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                {needs2Fa && (
                  <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                    <TextField
                      label="Código 2FA (TOTP ou E-mail)"
                      slotProps={{ htmlInput: { inputMode: 'numeric', maxLength: 6 } }}
                      required
                      fullWidth
                      size="small"
                      value={totpCode}
                      onChange={(e) => setTotpCode(e.target.value)}
                    />
                    <Button
                      type="button"
                      variant="outlined"
                      size="small"
                      startIcon={<Mail size={15} aria-hidden="true" />}
                      onClick={handleEnviarOtpEmail}
                      sx={{ whiteSpace: 'nowrap' }}
                    >
                      Enviar E-mail
                    </Button>
                  </Stack>
                )}
                <Button
                  type="submit"
                  variant="contained"
                  color="primary"
                  fullWidth
                  startIcon={<KeyRound size={16} aria-hidden="true" />}
                  disabled={loadingProvider !== null}
                >
                  {needs2Fa ? 'Validar 2FA e Entrar' : 'Entrar'}
                </Button>
              </Stack>
            </form>
          ) : (
            <form onSubmit={handleRegister}>
              <Stack spacing={1.5}>
                <TextField
                  label="Nome completo"
                  required
                  fullWidth
                  size="small"
                  value={nome}
                  onChange={(e) => setNome(e.target.value)}
                />
                <TextField
                  label="E-mail corporativo"
                  type="email"
                  required
                  fullWidth
                  size="small"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
                <TextField
                  label="Senha (mín. 8 caracteres)"
                  type="password"
                  slotProps={{ htmlInput: { minLength: 8 } }}
                  required
                  fullWidth
                  size="small"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
                  <TextField
                    select
                    label="Nível Hierárquico"
                    slotProps={{ select: { native: true } }}
                    fullWidth
                    size="small"
                    value={nivelMaximo}
                    onChange={(e) => setNivelMaximo(e.target.value)}
                  >
                    <option value="N1">N1 - Operação</option>
                    <option value="N2">N2 - Coordenação</option>
                    <option value="N3">N3 - Gerência (Permite Override)</option>
                    <option value="N4">N4 - Gerência Geral</option>
                  </TextField>

                  <TextField
                    select
                    label="2º Fator (2FA)"
                    slotProps={{ select: { native: true } }}
                    fullWidth
                    size="small"
                    value={canal2Fa}
                    onChange={(e) => setCanal2Fa(e.target.value as 'NONE' | 'TOTP' | 'EMAIL')}
                  >
                    <option value="NONE">Opcional (Desativado)</option>
                    <option value="TOTP">TOTP (Authenticator)</option>
                    <option value="EMAIL">E-mail (Código 6 dígitos)</option>
                  </TextField>
                </Stack>
                <Button
                  type="submit"
                  variant="contained"
                  color="primary"
                  fullWidth
                  aria-label="Criar Conta e Entrar"
                  startIcon={<UserPlus size={16} aria-hidden="true" />}
                  disabled={loadingProvider !== null}
                >
                  {loadingProvider === 'REGISTER' ? 'Criando conta...' : 'Criar Conta e Entrar'}
                </Button>
              </Stack>
            </form>
          )}
        </Stack>
      </DialogContent>
    </Dialog>

    <Dialog
      open={providerNaoConfigurado !== null}
      onClose={() => setProviderNaoConfigurado(null)}
      maxWidth="xs"
      fullWidth
      aria-labelledby="sso-unconfigured-title"
    >
      <DialogTitle id="sso-unconfigured-title">
        {providerNaoConfigurado === 'GOOGLE' ? 'Google SSO não configurado' : 'GitHub SSO não configurado'}
      </DialogTitle>
      <DialogContent>
        <Typography variant="body2" color="text.secondary">
          {providerNaoConfigurado === 'GOOGLE'
            ? 'Para entrar ou criar conta com uma conta Google real, configure VITE_GOOGLE_CLIENT_ID (frontend) e GOOGLE_CLIENT_ID (backend) no arquivo .env.'
            : 'Para entrar ou criar conta com GitHub OAuth real, configure VITE_GITHUB_CLIENT_ID (frontend) e GITHUB_CLIENT_ID / GITHUB_CLIENT_SECRET (backend) no arquivo .env.'}
        </Typography>
        <Alert severity="info" sx={{ mt: 2 }}>
          Você pode continuar normalmente usando o <strong>Acesso Local (com 2FA)</strong> ou o provedor <strong>SAML</strong>.
        </Alert>
      </DialogContent>
      <DialogActions>
        <Button variant="contained" onClick={() => setProviderNaoConfigurado(null)}>
          Entendi
        </Button>
      </DialogActions>
    </Dialog>
  </>
  );
}
