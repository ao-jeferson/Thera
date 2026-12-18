import { HubConnectionBuilder, HubConnectionState } from '@microsoft/signalr';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, CheckCircle2, CheckSquare, FileText, Pause, Play, Radio, RotateCcw, Users } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../api/client';
import { TranscricaoSala } from '../features/reunioes/TranscricaoSala';
import { useAppStore } from '../store/useAppStore';

const API_BASE = import.meta.env.VITE_API_URL ?? 'http://localhost:5001';
const PILARES = ['Segurança', 'Qualidade', 'Entrega', 'Custo', 'Gente', 'Meio Ambiente'];

export function SalaReuniaoPage() {
  const { id } = useParams();
  const reuniaoId = Number(id ?? 1);
  const { session, timerAtivo, timerSegundos, pilarAtivo, toggleTimer, tickTimer, resetTimer } = useAppStore();

  const [signalrOk, setSignalrOk] = useState(false);
  const [ataTexto, setAtaTexto] = useState('');
  const [encerramentoMsg, setEncerramentoMsg] = useState<string | null>(null);
  const [presencas, setPresencas] = useState<Record<number, boolean>>({});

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

  const exportarAta = () => {
    const blob = new Blob([`ATA REUNIÃO #${reuniaoId}\n\n${ataTexto}`], { type: 'text/plain;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ata-reuniao-${reuniaoId}.txt`;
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
    return <section className="panel"><p>Carregando sala de reunião #{reuniaoId}...</p></section>;
  }

  return (
    <div className="main-grid" style={{ padding: 0 }}>
      <section className="panel" aria-labelledby="sala-heading">
        <div className="panel-header">
          <div>
            <Link to="/rituais" className="btn btn-secondary" style={{ marginBottom: 10 }}>
              <ArrowLeft size={16} aria-hidden="true" /> Voltar para Rituais
            </Link>
            <h2 id="sala-heading">
              Sala de Reunião #{reuniaoId} · {data?.reuniao.nivel} ({data?.reuniao.data_reuniao})
            </h2>
            <p className="subtitle">
              {data?.reuniao.planta_nome} · Status: <strong>{data?.reuniao.status}</strong>
            </p>
          </div>
          <span className="pill">
            <Radio size={14} aria-hidden="true" /> SignalR: {signalrOk ? 'Conectado ao vivo' : 'Modo local'}
          </span>
        </div>

        {/* Cronômetro por Pilar */}
        <div className="timer-bar" role="region" aria-label="Cronômetro de pilar da reunião">
          <div className="timer-info">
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
            <button type="button" onClick={toggleTimer} className="btn btn-primary" aria-label={timerAtivo ? 'Pausar cronômetro' : 'Iniciar cronômetro'}>
              {timerAtivo ? <Pause size={16} aria-hidden="true" /> : <Play size={16} aria-hidden="true" />}
              <span>{timerAtivo ? 'Pausar' : 'Iniciar'}</span>
            </button>
            <button type="button" onClick={() => resetTimer()} className="btn btn-secondary" aria-label="Zerar cronômetro">
              <RotateCcw size={16} aria-hidden="true" />
              <span>Zerar</span>
            </button>
          </div>
        </div>

        {/* Presença e Contatos */}
        <h3 style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Users size={16} aria-hidden="true" /> Lista de Presença e Papéis ({data?.participantes.length ?? 0})
        </h3>
        <div className="table-wrapper" style={{ marginBottom: 16 }}>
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

        {/* Ata da Reunião */}
        <div className="field">
          <label htmlFor="ata-sala-texto" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <FileText size={16} aria-hidden="true" /> Ata / Síntese Oficial da Reunião
          </label>
          <textarea
            id="ata-sala-texto"
            rows={4}
            value={ataTexto}
            onChange={(e) => setAtaTexto(e.target.value)}
            className="select-control"
          />
        </div>

        <div style={{ display: 'flex', gap: 10, marginTop: 12, flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-secondary" onClick={exportarAta}>
            <FileText size={16} aria-hidden="true" /> Exportar Ata (.txt)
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
    </div>
  );
}
