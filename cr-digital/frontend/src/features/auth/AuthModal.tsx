import { useState } from 'react';
import { KeyRound, ShieldCheck, UserPlus, X } from 'lucide-react';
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

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setErro(null);
    setLoading(true);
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
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="auth-modal-title">
        <header className="modal-header">
          <h2 id="auth-modal-title">Acesso CR Digital (SSO / 2FA)</h2>
          <button type="button" className="btn btn-secondary" onClick={onClose} aria-label="Fechar modal de login">
            <X size={18} aria-hidden="true" />
          </button>
        </header>

        <div className="sso-buttons">
          <p className="subtitle" style={{ margin: 0 }}>
            <strong>Primeiro acesso via SSO?</strong> Sua conta é criada automaticamente ao entrar pelo provedor abaixo:
          </p>
          <button type="button" className="btn btn-secondary" onClick={() => handleSso('SAML')} disabled={loading}>
            <ShieldCheck size={16} aria-hidden="true" /> Entrar / Criar com SAML Corporativo
          </button>
          <button type="button" className="btn btn-secondary" onClick={() => handleSso('GOOGLE')} disabled={loading}>
            Entrar / Criar com Google
          </button>
          <button type="button" className="btn btn-secondary" onClick={() => handleSso('GITHUB')} disabled={loading}>
            Entrar / Criar com GitHub
          </button>
        </div>

        <div style={{ display: 'flex', gap: 8 }}>
          <button
            type="button"
            className={`btn ${aba === 'login' ? 'btn-primary' : 'btn-secondary'}`}
            style={{ flex: 1, justifyContent: 'center' }}
            onClick={() => { setAba('login'); setErro(null); }}
          >
            Entrar (Local)
          </button>
          <button
            type="button"
            className={`btn ${aba === 'register' ? 'btn-primary' : 'btn-secondary'}`}
            style={{ flex: 1, justifyContent: 'center' }}
            onClick={() => { setAba('register'); setErro(null); }}
          >
            Criar Conta
          </button>
        </div>

        {aba === 'login' ? (
          <form onSubmit={handleLogin} className="auth-form">
            <div className="field">
              <label htmlFor="auth-email">E-mail corporativo</label>
              <input id="auth-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
            <div className="field">
              <label htmlFor="auth-pass">Senha</label>
              <input id="auth-pass" type="password" required value={password} onChange={(e) => setPassword(e.target.value)} />
            </div>
            {needs2Fa && (
              <div className="field">
                <label htmlFor="auth-2fa">Código 2FA (Authenticator)</label>
                <input id="auth-2fa" type="text" inputMode="numeric" maxLength={6} required value={totpCode} onChange={(e) => setTotpCode(e.target.value)} />
              </div>
            )}
            {erro && <div role="alert" aria-live="assertive" className="alert-error">{erro}</div>}
            <button type="submit" className="btn btn-primary" disabled={loading}>
              <KeyRound size={16} aria-hidden="true" />
              <span>{needs2Fa ? 'Validar 2FA e Entrar' : 'Entrar'}</span>
            </button>
          </form>
        ) : (
          <form onSubmit={handleRegister} className="auth-form">
            <div className="field">
              <label htmlFor="reg-nome">Nome completo</label>
              <input id="reg-nome" type="text" required value={nome} onChange={(e) => setNome(e.target.value)} />
            </div>
            <div className="field">
              <label htmlFor="reg-email">E-mail corporativo</label>
              <input id="reg-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
            <div className="field">
              <label htmlFor="reg-pass">Senha (mín. 8 caracteres)</label>
              <input id="reg-pass" type="password" minLength={8} required value={password} onChange={(e) => setPassword(e.target.value)} />
            </div>
            <div className="field">
              <label htmlFor="reg-nivel">Nível Hierárquico</label>
              <select id="reg-nivel" value={nivelMaximo} onChange={(e) => setNivelMaximo(e.target.value)} className="select-control">
                <option value="N1">N1 - Operação</option>
                <option value="N2">N2 - Coordenação</option>
                <option value="N3">N3 - Gerência (Permite Override)</option>
                <option value="N4">N4 - Gerência Geral</option>
              </select>
            </div>
            {erro && <div role="alert" aria-live="assertive" className="alert-error">{erro}</div>}
            <button type="submit" className="btn btn-primary" disabled={loading}>
              <UserPlus size={16} aria-hidden="true" />
              <span>Criar Conta e Entrar</span>
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
