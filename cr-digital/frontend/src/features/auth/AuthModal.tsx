import { Alert, Box, Button, Dialog, DialogContent, DialogTitle, Divider, IconButton, Stack, Tab, Tabs, TextField, Typography } from '@mui/material';
import { KeyRound, ShieldCheck, UserPlus, X } from 'lucide-react';
import { useState } from 'react';
import { api } from '../../api/client';
import { useAppStore } from '../../store/useAppStore';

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
  const [totpCode, setTotpCode] = useState('');
  const [needs2Fa, setNeeds2Fa] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [loadingProvider, setLoadingProvider] = useState<string | null>(null);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErro(null);
    setLoadingProvider('LOCAL');
    try {
      const res = await api.login(email, password, needs2Fa ? totpCode : undefined);
      if (res.requiresTwoFactor) {
        setNeeds2Fa(true);
      } else if (res.accessToken && res.refreshToken) {
        setSession({
          accessToken: res.accessToken,
          refreshToken: res.refreshToken,
          usuarioNome: res.usuarioNome ?? email,
          nivelMaximo: res.nivelMaximo ?? 'N1',
          tenantId: res.tenantId,
        });
        onClose();
      }
    } catch (err) {
      setErro((err as Error).message);
    } finally {
      setLoadingProvider(null);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setErro(null);
    setLoadingProvider('REGISTER');
    try {
      const res = await api.register(nome, email, password, plantaId, nivelMaximo);
      if (res.accessToken && res.refreshToken) {
        setSession({
          accessToken: res.accessToken,
          refreshToken: res.refreshToken,
          usuarioNome: res.usuarioNome,
          nivelMaximo: res.nivelMaximo,
          tenantId: res.tenantId,
        });
        onClose();
      }
    } catch (err) {
      setErro((err as Error).message);
    } finally {
      setLoadingProvider(null);
    }
  };

  const handleSso = async (provider: 'GOOGLE' | 'GITHUB' | 'SAML') => {
    setErro(null);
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
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="xs" aria-labelledby="auth-modal-title">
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

          <Box>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
              <strong>Primeiro acesso via SSO?</strong> Sua conta é criada automaticamente ao entrar pelo provedor:
            </Typography>
            <Stack spacing={1}>
              <Button
                variant="outlined"
                color="primary"
                fullWidth
                startIcon={<ShieldCheck size={16} aria-hidden="true" />}
                onClick={() => handleSso('SAML')}
                disabled={loadingProvider !== null}
              >
                {loadingProvider === 'SAML' ? 'Conectando SAML...' : 'Entrar / Criar com SAML Corporativo'}
              </Button>
              <Button
                variant="outlined"
                color="secondary"
                fullWidth
                onClick={() => handleSso('GOOGLE')}
                disabled={loadingProvider !== null}
              >
                {loadingProvider === 'GOOGLE' ? 'Conectando Google...' : 'Entrar / Criar com Google'}
              </Button>
              <Button
                variant="outlined"
                color="inherit"
                fullWidth
                onClick={() => handleSso('GITHUB')}
                disabled={loadingProvider !== null}
              >
                {loadingProvider === 'GITHUB' ? 'Conectando GitHub...' : 'Entrar / Criar com GitHub'}
              </Button>
            </Stack>
          </Box>

          <Divider>ou acesso local</Divider>

          <Tabs
            value={aba}
            onChange={(_, v) => { setAba(v); setErro(null); }}
            variant="fullWidth"
            aria-label="Modo de acesso local"
          >
            <Tab value="login" label="Entrar (Local)" />
            <Tab value="register" label="Criar Conta" />
          </Tabs>

          {aba === 'login' ? (
            <Box component="form" onSubmit={handleLogin}>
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
                  <TextField
                    label="Código 2FA (Authenticator)"
                    slotProps={{ htmlInput: { inputMode: 'numeric', maxLength: 6 } }}
                    required
                    fullWidth
                    size="small"
                    value={totpCode}
                    onChange={(e) => setTotpCode(e.target.value)}
                  />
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
            </Box>
          ) : (
            <Box component="form" onSubmit={handleRegister}>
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
                <Button
                  type="submit"
                  variant="contained"
                  color="primary"
                  fullWidth
                  startIcon={<UserPlus size={16} aria-hidden="true" />}
                  disabled={loadingProvider !== null}
                >
                  Criar Conta e Entrar
                </Button>
              </Stack>
            </Box>
          )}
        </Stack>
      </DialogContent>
    </Dialog>
  );
}
