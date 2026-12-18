import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarPlus, ChevronLeft, ChevronRight, Copy, DoorOpen, Globe } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api/client';
import { useAppStore } from '../store/useAppStore';

export function RituaisPage() {
  const { plantaId, nivelFiltro, setNivelFiltro, session } = useAppStore();
  const [page, setPage] = useState(1);
  const [novoNivel, setNovoNivel] = useState('N1');
  const [novaData, setNovaData] = useState(() => new Date().toISOString().slice(0, 10));
  const [dominioPublico, setDominioPublico] = useState(
    () => import.meta.env.VITE_PUBLIC_DOMAIN ?? window.location.origin
  );
  const [linkCriado, setLinkCriado] = useState<{ id: number; url: string } | null>(null);
  const [erroCriacao, setErroCriacao] = useState<string | null>(null);
  const [copiadoId, setCopiadoId] = useState<number | null>(null);

  const navigate = useNavigate();
  const queryClient = useQueryClient();

  useEffect(() => {
    setPage(1);
  }, [plantaId, nivelFiltro]);

  const { data, isLoading } = useQuery({
    queryKey: ['reunioes', plantaId, nivelFiltro, page],
    queryFn: () => api.getReunioes(plantaId, nivelFiltro, page, 8),
  });

  const montarLinkPublico = (reuniaoId: number) => {
    const base = dominioPublico.trim().replace(/\/+$/, '') || window.location.origin;
    return `${base}/reunioes/${reuniaoId}`;
  };

  const copiarLinkSala = (reuniaoId: number) => {
    const url = montarLinkPublico(reuniaoId);
    navigator.clipboard?.writeText(url).catch(() => {});
    setCopiadoId(reuniaoId);
    window.setTimeout(() => setCopiadoId(null), 2500);
  };

  const criarMutation = useMutation({
    mutationFn: async (entrarDireto: boolean) => {
      const res = await api.criarReuniao(session!.accessToken, plantaId, novoNivel, novaData);
      return { res, entrarDireto };
    },
    onSuccess: ({ res, entrarDireto }) => {
      queryClient.invalidateQueries({ queryKey: ['reunioes'] });
      const url = montarLinkPublico(res.id);
      if (entrarDireto) {
        navigate(`/reunioes/${res.id}`);
      } else {
        navigator.clipboard?.writeText(url).catch(() => {});
        setLinkCriado({ id: res.id, url });
      }
    },
    onError: (err) => setErroCriacao((err as Error).message),
  });

  return (
    <div className="main-grid" style={{ padding: 0 }}>
      {/* Bloco: Criar Novo Ritual + Link Público com Domínio */}
      <section aria-labelledby="novo-ritual-heading" className="panel">
        <div className="panel-header">
          <div>
            <h2 id="novo-ritual-heading">Iniciar Novo Ritual de Rotina</h2>
            <p className="subtitle">Abra uma sala N1–N5 e compartilhe o link público com seu domínio</p>
          </div>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            setErroCriacao(null);
            if (!session) {
              setErroCriacao('Faça login (SSO ou conta local) no topo para criar uma reunião.');
              return;
            }
            criarMutation.mutate(true);
          }}
          style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'flex-end' }}
        >
          <div className="field">
            <label htmlFor="novo-ritual-nivel">Nível Hierárquico</label>
            <select
              id="novo-ritual-nivel"
              value={novoNivel}
              onChange={(e) => setNovoNivel(e.target.value)}
              className="select-control"
            >
              {['N1', 'N2', 'N3', 'N4', 'N5'].map((n) => (
                <option key={n} value={n}>{n}</option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="novo-ritual-data">Data do Ritual</label>
            <input
              id="novo-ritual-data"
              type="date"
              value={novaData}
              onChange={(e) => setNovaData(e.target.value)}
            />
          </div>

          <div className="field" style={{ minWidth: 260 }}>
            <label htmlFor="dominio-publico" style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
              <Globe size={14} aria-hidden="true" /> Domínio do Link Público
            </label>
            <input
              id="dominio-publico"
              type="url"
              value={dominioPublico}
              onChange={(e) => setDominioPublico(e.target.value)}
              placeholder="https://crdigital.empresa.com"
            />
          </div>

          <button type="submit" className="btn btn-primary" disabled={criarMutation.isPending}>
            <CalendarPlus size={16} aria-hidden="true" />
            <span>{criarMutation.isPending ? 'Abrindo...' : 'Criar e Entrar na Sala'}</span>
          </button>

          <button
            type="button"
            className="btn btn-secondary"
            disabled={criarMutation.isPending}
            onClick={() => {
              setErroCriacao(null);
              if (!session) {
                setErroCriacao('Faça login (SSO ou conta local) no topo para criar uma reunião.');
                return;
              }
              criarMutation.mutate(false);
            }}
          >
            <Copy size={16} aria-hidden="true" />
            <span>Criar e Copiar Link Público</span>
          </button>
        </form>

        {linkCriado && (
          <div role="status" className="attention-map" style={{ marginTop: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <div>
              <strong>Sala #{linkCriado.id} criada! Link público copiado:</strong>{' '}
              <code>{linkCriado.url}</code>
            </div>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => navigate(`/reunioes/${linkCriado.id}`)}
            >
              <DoorOpen size={16} aria-hidden="true" /> Entrar na Sala #{linkCriado.id}
            </button>
          </div>
        )}

        {erroCriacao && (
          <p role="alert" className="alert-error" style={{ marginTop: 10 }}>
            {erroCriacao}
          </p>
        )}
      </section>

      {/* Bloco: Lista de Reuniões */}
      <section aria-labelledby="rituais-lista-heading" className="panel">
        <div className="panel-header">
          <div>
            <h2 id="rituais-lista-heading">Rituais Registrados (Planta #{plantaId})</h2>
            <p className="subtitle">
              {data
                ? `${data.total_registros.toLocaleString('pt-BR')} reuniões · ${data.tempo_ms} ms (${data.consultas_sql} SQL)`
                : 'Carregando...'}
            </p>
          </div>

          <div className="toolbar">
            <label htmlFor="filtro-nivel-rituais" className="sr-only">
              Filtrar por nível hierárquico
            </label>
            <select
              id="filtro-nivel-rituais"
              value={nivelFiltro}
              onChange={(e) => setNivelFiltro(e.target.value)}
              className="select-control"
            >
              <option value="">Todos os níveis</option>
              {['N1', 'N2', 'N3', 'N4', 'N5'].map((n) => (
                <option key={n} value={n}>{n}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="table-wrapper">
          <table className="data-table">
            <thead>
              <tr>
                <th scope="col">ID</th>
                <th scope="col">Nível</th>
                <th scope="col">Data</th>
                <th scope="col">Presença</th>
                <th scope="col">PIAPs</th>
                <th scope="col">Planos</th>
                <th scope="col">Status</th>
                <th scope="col">Ação</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr>
                  <td colSpan={8}>Carregando rituais...</td>
                </tr>
              ) : (
                data?.itens.map((r) => (
                  <tr key={r.id}>
                    <td>#{r.id}</td>
                    <td><span className="pill">{r.nivel}</span></td>
                    <td>{r.data_reuniao} ({r.dia_semana})</td>
                    <td>{r.total_presentes}/{r.total_participantes}</td>
                    <td>{r.total_piaps}</td>
                    <td>{r.total_planos_abertos}</td>
                    <td>{r.status}</td>
                    <td style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        className="btn btn-secondary"
                        style={{ minHeight: 36, padding: '4px 12px' }}
                        onClick={() => navigate(`/reunioes/${r.id}`)}
                      >
                        <DoorOpen size={14} aria-hidden="true" />
                        <span>Entrar na Sala</span>
                      </button>
                      <button
                        type="button"
                        className="btn btn-secondary"
                        style={{ minHeight: 36, padding: '4px 10px' }}
                        onClick={() => copiarLinkSala(r.id)}
                        aria-label={`Copiar link da sala #${r.id}`}
                      >
                        <Copy size={14} aria-hidden="true" />
                        <span>{copiadoId === r.id ? 'Copiado!' : 'Link'}</span>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <nav className="pagination" aria-label="Paginação de rituais">
          <button
            type="button"
            className="btn btn-secondary"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            aria-label="Página anterior"
          >
            <ChevronLeft size={16} aria-hidden="true" /> Anterior
          </button>
          <span>Página {data?.page ?? page}</span>
          <button
            type="button"
            className="btn btn-secondary"
            disabled={!data?.has_more}
            onClick={() => setPage((p) => p + 1)}
            aria-label="Próxima página"
          >
            Próxima <ChevronRight size={16} aria-hidden="true" />
          </button>
        </nav>
      </section>
    </div>
  );
}
