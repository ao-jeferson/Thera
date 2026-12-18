import { useState } from 'react';
import { KeyRound, ShieldCheck, X } from 'lucide-react';
import { api } from '../../api/client';
import { useAppStore } from '../../store/useAppStore';

interface Props {
  open: boolean;
  onClose: () => void;
}

export function AuthModal({ open, onClose }: Props) {
  const setSession = useAppStore((s) => s.setSession);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [totpCode, setTotpCode] = useState('');
  const [needs2Fa, setNeeds2Fa] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  if (!open) return null;

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErro(null);
    setLoading(true);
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
      setLoading(false);
    }
  };

  const handleSso = async (provider: 'GOOGLE' | 'GITHUB' | 'SAML') => {
    setErro(null);
    setLoading(true);
    try {
      const res = await api.ssoDemo(provider, `usuario.${provider.toLowerCase()}@planta.com`, `Usuário ${provider}`);
      setSession({
        accessToken: res.accessToken,
        refreshToken: res.refreshToken,
        usuarioNome: res.usuarioNome,
        nivelMaximo: res.nivelMaximo,
        tenantId: res.tenantId,
      });
      onClose();
    } catch (err) {
      setErro((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-backdrop" role="presentation">
      <div
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="auth-modal-title"
      >
        <header className="modal-header">
          <h2 id="auth-modal-title">Acesso CR Digital (SSO / 2FA)</h2>
          <button type="button" className="btn btn-secondary" onClick={onClose} aria-label="Fechar modal de login">
            <X size={18} aria-hidden="true" />
          </button>
        </header>

        <div className="sso-buttons">
          <button type="button" className="btn btn-secondary" onClick={() => handleSso('SAML')} disabled={loading}>
            <ShieldCheck size={16} aria-hidden="true" /> Entrar com SAML Corporativo
          </button>
          <button type="button" className="btn btn-secondary" onClick={() => handleSso('GOOGLE')} disabled={loading}>
            Entrar com Google
          </button>
          <button type="button" className="btn btn-secondary" onClick={() => handleSso('GITHUB')} disabled={loading}>
            Entrar com GitHub
          </button>
        </div>

        <form onSubmit={handleLogin} className="auth-form">
          <div className="field">
            <label htmlFor="auth-email">E-mail corporativo</label>
            <input
              id="auth-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="auth-pass">Senha</label>
            <input
              id="auth-pass"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
          {needs2Fa && (
            <div className="field">
              <label htmlFor="auth-2fa">Código 2FA (Authenticator)</label>
              <input
                id="auth-2fa"
                type="text"
                inputMode="numeric"
                maxLength={6}
                required
                value={totpCode}
                onChange={(e) => setTotpCode(e.target.value)}
              />
            </div>
          )}

          {erro && (
            <div role="alert" aria-live="assertive" className="alert-error">
              {erro}
            </div>
          )}

          <button type="submit" className="btn btn-primary" disabled={loading}>
            <KeyRound size={16} aria-hidden="true" />
            <span>{needs2Fa ? 'Validar 2FA e Entrar' : 'Entrar'}</span>
          </button>
        </form>
      </div>
    </div>
  );
}
