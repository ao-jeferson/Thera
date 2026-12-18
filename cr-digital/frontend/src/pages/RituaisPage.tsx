import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarPlus, ChevronLeft, ChevronRight, Copy, DoorOpen } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api/client';
import { useAppStore } from '../store/useAppStore';

export function RituaisPage() {
  const { plantaId, nivelFiltro, setNivelFiltro, session } = useAppStore();
  const [page, setPage] = useState(1);
  const [novoNivel, setNovoNivel] = useState('N1');
  const [novaData, setNovaData] = useState(() => new Date().toISOString().slice(0, 10));
  const [erroCriacao, setErroCriacao] = useState<string | null>(null);
  const [copiadoId, setCopiadoId] = useState<number | null>(null);

  const copiarLinkSala = (reuniaoId: number) => {
    const url = `${window.location.origin}/reunioes/${reuniaoId}`;
    navigator.clipboard?.writeText(url).catch(() => {});
    setCopiadoId(reuniaoId);
    window.setTimeout(() => setCopiadoId(null), 2500);
  };

  const navigate = useNavigate();
  const queryClient = useQueryClient();

  useEffect(() => {
    setPage(1);
  }, [plantaId, nivelFiltro]);

  const { data, isLoading } = useQuery({
    queryKey: ['reunioes', plantaId, nivelFiltro, page],
    queryFn: () => api.getReunioes(plantaId, nivelFiltro, page, 8),
  });

  const criarMutation = useMutation({
    mutationFn: () => api.criarReuniao(session!.accessToken, plantaId, novoNivel, novaData),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['reunioes'] });
      navigate(`/reunioes/${res.id}`);
    },
    onError: (err) => setErroCriacao((err as Error).message),
  });

  return (
    <div className="main-grid" style={{ padding: 0 }}>
      {/* Bloco: Criar Novo Ritual */}
      <section aria-labelledby="novo-ritual-heading" className="panel">
        <div className="panel-header">
          <div>
            <h2 id="novo-ritual-heading">Iniciar Novo Ritual de Rotina</h2>
            <p className="subtitle">Abra uma sala N1–N5 para condução presencial ou remota</p>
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
            criarMutation.mutate();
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

          <button type="submit" className="btn btn-primary" disabled={criarMutation.isPending}>
            <CalendarPlus size={16} aria-hidden="true" />
            <span>{criarMutation.isPending ? 'Abrindo...' : 'Criar e Entrar na Sala'}</span>
          </button>
        </form>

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
