import { HubConnectionBuilder, HubConnectionState } from '@microsoft/signalr';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowLeft,
  CheckCircle2,
  CheckSquare,
  ClipboardList,
  Clock,
  Copy,
  FileText,
  Flame,
  Layers,
  Pause,
  Play,
  Radio,
  RotateCcw,
  Users,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api } from '../api/client';
import { SemaforoBadge } from '../components/ui/SemaforoBadge';
import { TranscricaoSala } from '../features/reunioes/TranscricaoSala';
import { useAppStore } from '../store/useAppStore';

const API_BASE = import.meta.env.VITE_API_URL ?? 'http://localhost:5001';
const PILARES = ['Segurança', 'Qualidade', 'Entrega', 'Custo', 'Gente', 'Meio Ambiente'];

type AbaSala = 'pilares' | 'presenca' | 'ocorrencias' | 'ata';

export function SalaReuniaoPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const reuniaoId = Number(id ?? 1);
  const { session, timerAtivo, timerSegundos, pilarAtivo, toggleTimer, tickTimer, resetTimer } = useAppStore();

  const [abaAtiva, setAbaAtiva] = useState<AbaSala>('pilares');
  const [signalrOk, setSignalrOk] = useState(false);
  const [ataTexto, setAtaTexto] = useState('');
  const [obsPilar, setObsPilar] = useState('');
  const [encerramentoMsg, setEncerramentoMsg] = useState<string | null>(null);
  const [presencas, setPresencas] = useState<Record<number, boolean>>({});
  const [linkCopiado, setLinkCopiado] = useState(false);
  const [confirmarSaida, setConfirmarSaida] = useState(false);

  const tentarVoltarRituais = () => {
    if (timerAtivo || obsPilar.trim().length > 0) {
      setConfirmarSaida(true);
      return;
    }
    navigate('/rituais');
  };

  useEffect(() => {
    if (!timerAtivo) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [timerAtivo]);

  const copiarConvite = () => {
    navigator.clipboard?.writeText(window.location.href).catch(() => {});
    setLinkCopiado(true);
    window.setTimeout(() => setLinkCopiado(false), 2500);
  };

  const { data, isLoading } = useQuery({
    queryKey: ['reuniao-resumo', reuniaoId],
    queryFn: () => api.obterResumoReuniao(reuniaoId),
  });

  useEffect(() => {
    if (data?.reuniao) {
      setAtaTexto(
        data.reuniao.resumo_texto ??
          `Ata da reunião #${data.reuniao.id} (${data.reuniao.nivel}) — Deliberações do turno.`
      );
      const map: Record<number, boolean> = {};
      data.participantes.forEach((p) => {
        map[p.pessoa_id] = p.presente;
      });
      setPresencas(map);
    }
  }, [data]);

  useEffect(() => {
    if (!timerAtivo) return;
    const t = window.setInterval(tickTimer, 1000);
    return () => window.clearInterval(t);
  }, [timerAtivo, tickTimer]);

  useEffect(() => {
    const conn = new HubConnectionBuilder()
      .withUrl(`${API_BASE}/hubs/reuniao`)
      .withAutomaticReconnect()
      .build();

    conn.on('PilarAtualizado', (ev: { pilarId: number; timerSegundos: number }) => {
      setAtaTexto((prev) => `${prev}\n[Ao vivo] Pilar #${ev.pilarId} atualizado (${ev.timerSegundos}s).`);
    });

    conn
      .start()
      .then(async () => {
        setSignalrOk(true);
        await conn.invoke('EntrarSalaReuniao', reuniaoId);
      })
      .catch(() => setSignalrOk(false));

    return () => {
      if (conn.state === HubConnectionState.Connected) {
        conn.invoke('SairSalaReuniao', reuniaoId).catch(() => {});
      }
      conn.stop().catch(() => {});
    };
  }, [reuniaoId]);

  const formatTimer = (s: number) =>
    `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

  const exportarAtaMarkdown = () => {
    const presentes =
      data?.participantes
        .filter((p) => presencas[p.pessoa_id])
        .map((p) => `${p.nome} (${p.papel ?? 'Participante'})`)
        .join(', ') ?? '';
    const conteudo = `# Ata da Reunião #${reuniaoId} (${data?.reuniao.nivel})\n\n- **Planta:** ${data?.reuniao.planta_nome}\n- **Data:** ${data?.reuniao.data_reuniao}\n- **Presentes:** ${presentes}\n\n## Síntese\n\n${ataTexto}\n`;
    const blob = new Blob([conteudo], { type: 'text/markdown;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ata-reuniao-${reuniaoId}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const encerrarReuniao = async () => {
    if (!session) {
      setEncerramentoMsg('Faça login para encerrar a reunião.');
      return;
    }
    try {
      const res = await api.encerrarReuniao(session.accessToken, reuniaoId, ataTexto);
      setEncerramentoMsg(`Reunião encerrada com sucesso (${res.aderencia}).`);
    } catch (err) {
      setEncerramentoMsg((err as Error).message);
    }
  };

  if (isLoading) {
    return (
      <section className="panel">
        <p>Carregando sala de reunião #{reuniaoId}...</p>
      </section>
    );
  }

  const qtdPresentes = Object.values(presencas).filter(Boolean).length;

  return (
    <div className="main-grid" style={{ padding: 0 }}>
      {/* Cabeçalho War Room + Cronômetro Fixo */}
      <section className="panel" aria-labelledby="sala-heading">
        <div className="panel-header">
          <div>
            <button type="button" className="btn btn-secondary" onClick={tentarVoltarRituais} style={{ marginBottom: 10 }}>
              <ArrowLeft size={16} aria-hidden="true" /> Voltar para Rituais
            </button>
            <h2 id="sala-heading">
              Sala de Reunião #{reuniaoId} · {data?.reuniao.nivel} ({data?.reuniao.data_reuniao})
            </h2>
            <p className="subtitle">
              {data?.reuniao.planta_nome} · Status: <strong>{data?.reuniao.status}</strong> · Presentes:{' '}
              <strong>{qtdPresentes}/{data?.participantes.length ?? 0}</strong>
            </p>
          </div>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-secondary" onClick={copiarConvite}>
              <Copy size={14} aria-hidden="true" />
              <span>{linkCopiado ? 'Link Copiado!' : 'Convidar (Copiar Link)'}</span>
            </button>
            <span className="pill">
              <Radio size={14} aria-hidden="true" /> SignalR: {signalrOk ? 'Conectado ao vivo' : 'Modo local'}
            </span>
          </div>
        </div>

        {/* Cronômetro por Pilar sempre visível */}
        <div className="timer-bar" role="region" aria-label="Cronômetro de pilar da reunião">
          <div className="timer-info">
            <Clock size={18} aria-hidden="true" />
            <label htmlFor="pilar-sala-select">Pilar em pauta:</label>
            <select
              id="pilar-sala-select"
              value={pilarAtivo}
              onChange={(e) => resetTimer(e.target.value)}
              className="select-control"
            >
              {PILARES.map((p) => (
                <option key={p} value={p}>{p}</option>
              ))}
            </select>
          </div>
          <div className="timer-clock" aria-live="polite" aria-atomic="true">
            {formatTimer(timerSegundos)}
          </div>
          <div className="timer-actions">
            <button
              type="button"
              onClick={toggleTimer}
              className="btn btn-primary"
              aria-label={timerAtivo ? 'Pausar cronômetro' : 'Iniciar cronômetro'}
            >
              {timerAtivo ? <Pause size={16} aria-hidden="true" /> : <Play size={16} aria-hidden="true" />}
              <span>{timerAtivo ? 'Pausar' : 'Iniciar'}</span>
            </button>
            <button type="button" onClick={() => resetTimer()} className="btn btn-secondary" aria-label="Zerar cronômetro">
              <RotateCcw size={16} aria-hidden="true" />
              <span>Zerar</span>
            </button>
          </div>
        </div>

        {/* Abas da Sala de Reunião */}
        <div role="tablist" aria-label="Seções da sala de reunião" style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button
            type="button"
            role="tab"
            aria-selected={abaAtiva === 'pilares'}
            className={`btn ${abaAtiva === 'pilares' ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setAbaAtiva('pilares')}
          >
            <Layers size={16} aria-hidden="true" /> Pauta &amp; Pilares ({data?.pilares.length ?? 0})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={abaAtiva === 'presenca'}
            className={`btn ${abaAtiva === 'presenca' ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setAbaAtiva('presenca')}
          >
            <Users size={16} aria-hidden="true" /> Presença ({qtdPresentes}/{data?.participantes.length ?? 0})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={abaAtiva === 'ocorrencias'}
            className={`btn ${abaAtiva === 'ocorrencias' ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setAbaAtiva('ocorrencias')}
          >
            <ClipboardList size={16} aria-hidden="true" /> KPIs, PIAPs &amp; Planos ({(data?.piaps.length ?? 0) + (data?.planos_acao.length ?? 0)})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={abaAtiva === 'ata'}
            className={`btn ${abaAtiva === 'ata' ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setAbaAtiva('ata')}
          >
            <FileText size={16} aria-hidden="true" /> Ata &amp; Transcrição
          </button>
        </div>
      </section>

      {/* Conteúdo da Aba Selecionada */}
      {abaAtiva === 'pilares' && (
        <section className="panel" role="tabpanel" aria-label="Pauta e Pilares">
          <h3>Pilares da Reunião (Tempo Total: {formatTimer(data?.tempo_total_pilares_segundos ?? 0)})</h3>
          <div className="kpi-grid">
            {(data?.pilares ?? []).map((p) => (
              <article key={p.pilar_id} className="kpi-card">
                <header className="kpi-card-header">
                  <strong>{p.ordem}. {p.descricao}</strong>
                  <span className="pill">{formatTimer(p.timer_segundos)}</span>
                </header>
                <p className="subtitle" style={{ marginTop: 8 }}>{p.observacao ?? 'Sem observações registradas.'}</p>
              </article>
            ))}
          </div>
          <div className="field" style={{ marginTop: 14 }}>
            <label htmlFor="obs-pilar-atual">Anotação rápida do pilar atual ({pilarAtivo})</label>
            <input
              id="obs-pilar-atual"
              type="text"
              value={obsPilar}
              onChange={(e) => setObsPilar(e.target.value)}
              placeholder="Registre observações deste pilar..."
            />
          </div>
        </section>
      )}

      {abaAtiva === 'presenca' && (
        <section className="panel" role="tabpanel" aria-label="Lista de Presença">
          <h3>Lista de Presença e Papéis</h3>
          <div className="table-wrapper">
            <table className="data-table">
              <thead>
                <tr>
                  <th scope="col">Presente</th>
                  <th scope="col">Nome</th>
                  <th scope="col">Cargo</th>
                  <th scope="col">Papel</th>
                </tr>
              </thead>
              <tbody>
                {data?.participantes.map((p) => (
                  <tr key={p.pessoa_id}>
                    <td>
                      <button
                        type="button"
                        className="btn btn-secondary"
                        style={{ minHeight: 34, padding: '4px 10px' }}
                        aria-pressed={presencas[p.pessoa_id] ?? false}
                        onClick={() => setPresencas((prev) => ({ ...prev, [p.pessoa_id]: !prev[p.pessoa_id] }))}
                      >
                        <CheckSquare size={14} aria-hidden="true" />
                        <span>{presencas[p.pessoa_id] ? 'Sim' : 'Não'}</span>
                      </button>
                    </td>
                    <td><strong>{p.nome}</strong></td>
                    <td>{p.cargo ?? '-'}</td>
                    <td>{p.papel ?? 'Participante'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {abaAtiva === 'ocorrencias' && (
        <section className="panel" role="tabpanel" aria-label="KPIs, PIAPs e Planos de Ação">
          <h3>Indicadores da Reunião ({data?.indicadores.length ?? 0})</h3>
          <div className="kpi-grid" style={{ marginBottom: 16 }}>
            {data?.indicadores.map((k) => (
              <article key={k.indicador_id} className="kpi-card">
                <header className="kpi-card-header">
                  <strong>{k.nome}</strong>
                  <SemaforoBadge semaforo={k.semaforo} />
                </header>
                <div className="kpi-value" style={{ fontSize: '1.5rem' }}>
                  {k.valor_efetivo.toFixed(2)}{k.unidade}
                </div>
              </article>
            ))}
          </div>

          <h3>Planos de Ação Pactuados ({data?.planos_acao.length ?? 0})</h3>
          <div className="table-wrapper" style={{ marginBottom: 16 }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th scope="col">ID</th>
                  <th scope="col">Dono</th>
                  <th scope="col">Descrição</th>
                  <th scope="col">Prazo</th>
                  <th scope="col">Status</th>
                </tr>
              </thead>
              <tbody>
                {data?.planos_acao.map((pa) => (
                  <tr key={pa.id}>
                    <td>#{pa.id}</td>
                    <td>{pa.dono}</td>
                    <td>{pa.descricao}</td>
                    <td>{pa.prazo}</td>
                    <td>{pa.status} ({pa.semaforo})</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <h3 style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <Flame size={16} aria-hidden="true" /> Anomalias (PIAPS) ({data?.piaps.length ?? 0})
          </h3>
          <div className="piap-list">
            {data?.piaps.map((p) => (
              <article key={p.id} className="piap-card">
                <strong>#{p.id} · {p.status}</strong>
                <p><strong>Problema:</strong> {p.problema}</p>
                <p><strong>Ação:</strong> {p.acao_imediata}</p>
              </article>
            ))}
          </div>
        </section>
      )}

      {abaAtiva === 'ata' && (
        <>
          <section className="panel" role="tabpanel" aria-label="Ata e Encerramento">
            <div className="field">
              <label htmlFor="ata-sala-texto" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <FileText size={16} aria-hidden="true" /> Ata / Síntese Oficial da Reunião
              </label>
              <textarea
                id="ata-sala-texto"
                rows={5}
                value={ataTexto}
                onChange={(e) => setAtaTexto(e.target.value)}
                className="select-control"
              />
            </div>

            <div style={{ display: 'flex', gap: 10, marginTop: 12, flexWrap: 'wrap' }}>
              <button type="button" className="btn btn-secondary" onClick={exportarAtaMarkdown}>
                <FileText size={16} aria-hidden="true" /> Exportar Ata (.md)
              </button>
              <button type="button" className="btn btn-secondary" onClick={() => window.print()}>
                <FileText size={16} aria-hidden="true" /> Imprimir / PDF
              </button>
              <button type="button" className="btn btn-primary" onClick={encerrarReuniao}>
                <CheckCircle2 size={16} aria-hidden="true" /> Encerrar Reunião
              </button>
            </div>

            {encerramentoMsg && (
              <p role="status" className="subtitle" style={{ marginTop: 8 }}>
                {encerramentoMsg}
              </p>
            )}
          </section>

          <TranscricaoSala />
        </>
      )}

      {confirmarSaida && (
        <div className="modal-backdrop" role="presentation">
          <div className="modal" role="dialog" aria-modal="true" aria-labelledby="sair-sala-title">
            <header className="modal-header">
              <h2 id="sair-sala-title">Sair da Sala de Reunião?</h2>
            </header>
            <p className="subtitle">
              O cronômetro está ativo ou há anotações não salvas. Deseja realmente sair desta sala?
            </p>
            <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
              <button type="button" className="btn btn-secondary" onClick={() => setConfirmarSaida(false)}>
                Continuar na Sala
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  resetTimer();
                  setConfirmarSaida(false);
                  navigate('/rituais');
                }}
              >
                Confirmar Saída
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
