const API_BASE = import.meta.env.VITE_API_URL ?? 'http://localhost:5001';

export interface KpiDetalhe {
  indicador_id: number;
  nome: string;
  unidade: string;
  real: number;
  acumulado: number;
  override_valor: number | null;
  valor_efetivo: number;
  meta: number;
  origem: string;
  semaforo: 'VERDE' | 'AMARELO' | 'VERMELHO';
}

export interface DashboardSnapshot {
  id: number;
  planta_id: number;
  periodo: string;
  delay: number;
  speed_loss: number;
  waste: number;
  oee: number;
  tendencia: string;
  kpis: KpiDetalhe[];
}

export interface DashboardResponse {
  planta: { id: number; nome: string; codigo: string };
  tempo_ms: number;
  consultas_sql: number;
  snapshots: DashboardSnapshot[];
}

export interface ReuniaoItem {
  id: number;
  planta_id: number;
  planta_nome: string;
  nivel: string;
  data_reuniao: string;
  dia_semana: string;
  status: string;
  campo_timer_segundos: number;
  total_participantes: number;
  total_presentes: number;
  total_piaps: number;
  total_planos_abertos: number;
}

export interface PagedResponse<T> {
  total: number;
  total_registros: number;
  page: number;
  page_size: number;
  has_more: boolean;
  tempo_ms: number;
  consultas_sql: number;
  itens: T[];
}

export interface PiapItem {
  id: number;
  planta_id: number;
  reuniao_id: number;
  problema: string | null;
  impacto: string | null;
  acao_imediata: string | null;
  top3: boolean;
  go_and_see: boolean;
  suporte_solicitado: boolean;
  status: string | null;
  criado_em: string;
  criado_por: { nome: string; cargo: string | null } | null;
}

async function fetchJson<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...(options?.headers ?? {}) },
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.detail ?? body.erro ?? body.title ?? `Erro HTTP ${res.status}`);
  }
  return res.json();
}

export const api = {
  getDashboard: (plantaId: number) => fetchJson<DashboardResponse>(`/api/dashboard/${plantaId}`),
  getReunioes: (plantaId: number, nivel: string, page: number, pageSize = 8) => {
    const params = new URLSearchParams({
      plantaId: String(plantaId),
      page: String(page),
      pageSize: String(pageSize),
    });
    if (nivel) params.set('nivel', nivel);
    return fetchJson<PagedResponse<ReuniaoItem>>(`/api/reunioes?${params}`);
  },
  getPiaps: (page: number, top3?: boolean, pageSize = 8) => {
    const params = new URLSearchParams({ page: String(page), pageSize: String(pageSize) });
    if (top3 !== undefined) params.set('top3', String(top3));
    return fetchJson<PagedResponse<PiapItem>>(`/api/piaps?${params}`);
  },
  login: (email: string, password: string, totpCode?: string) =>
    fetchJson<{
      requiresTwoFactor: boolean;
      accessToken: string | null;
      refreshToken: string | null;
      usuarioNome: string | null;
      nivelMaximo: string | null;
      tenantId: string;
    }>('/api/v1/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password, totpCode }),
    }),
  getSsoProviders: () =>
    fetchJson<{ googleConfigured: boolean; githubConfigured: boolean; samlConfigured: boolean }>('/api/v1/auth/sso/providers'),
  ssoGoogle: (idToken: string) =>
    fetchJson<{
      accessToken: string;
      refreshToken: string;
      usuarioNome: string;
      nivelMaximo: string;
      tenantId: string;
    }>('/api/v1/auth/sso/google', {
      method: 'POST',
      body: JSON.stringify({ idToken, plantaId: 1 }),
    }),
  ssoGitHub: (code: string, redirectUri?: string) =>
    fetchJson<{
      accessToken: string;
      refreshToken: string;
      usuarioNome: string;
      nivelMaximo: string;
      tenantId: string;
    }>('/api/v1/auth/sso/github', {
      method: 'POST',
      body: JSON.stringify({ code, redirectUri, plantaId: 1 }),
    }),
  ssoDemo: (provider: 'GOOGLE' | 'GITHUB' | 'SAML', email: string, nome: string) =>
    fetchJson<{
      accessToken: string;
      refreshToken: string;
      usuarioNome: string;
      nivelMaximo: string;
      tenantId: string;
    }>('/api/v1/auth/sso/callback', {
      method: 'POST',
      body: JSON.stringify({
        provider,
        externalSubject: `${provider.toLowerCase()}-${email}`,
        email,
        nome,
        nivelMaximo: 'N3',
        plantaId: 1,
      }),
    }),
  register: (nome: string, email: string, password: string, plantaId: number, nivelMaximo: string) =>
    fetchJson<{
      accessToken: string;
      refreshToken: string;
      usuarioNome: string;
      nivelMaximo: string;
      tenantId: string;
    }>('/api/v1/auth/register', {
      method: 'POST',
      body: JSON.stringify({ nome, email, password, plantaId, nivelMaximo, papel: 'OPERADOR' }),
    }),
  enableEmail2Fa: (token: string) =>
    fetchJson<{ email_2fa_enabled: boolean }>('/api/v1/auth/2fa/email/enable', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    }),
  sendEmailOtp: (email: string) =>
    fetchJson<{ enviado: boolean; canal: string; codigo_dev: string }>('/api/v1/auth/2fa/email/send', {
      method: 'POST',
      body: JSON.stringify({ email }),
    }),
  setupTotp: (token: string) =>
    fetchJson<{ secret_base32: string; otpauth_uri: string }>('/api/v1/auth/2fa/setup', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    }),
  criarReuniao: (token: string, plantaId: number, nivel: string, dataReuniao: string) =>
    fetchJson<{ id: number; status: string }>('/api/v1/reunioes', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify({ plantaId, nivel, dataReuniao }),
    }),
  encerrarReuniao: (token: string, reuniaoId: number, resumoTexto: string) =>
    fetchJson<{ reuniao_id: number; status: string; aderencia: string }>(`/api/v1/reunioes/${reuniaoId}/encerrar`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify({ resumoTexto }),
    }),
  obterResumoReuniao: (reuniaoId: number) =>
    fetchJson<{
      reuniao: ReuniaoItem & { resumo_texto: string | null };
      tempo_total_pilares_segundos: number;
      participantes: { pessoa_id: number; nome: string; cargo: string | null; presente: boolean; papel: string | null }[];
      pilares: { pilar_id: number; descricao: string; ordem: number; timer_segundos: number; observacao: string | null }[];
      indicadores: KpiDetalhe[];
      planos_acao: { id: number; dono: string; descricao: string | null; prazo: string; status: string | null; semaforo: string | null; concluido: boolean }[];
      piaps: PiapItem[];
    }>(`/api/reunioes/${reuniaoId}/resumo`),
};
