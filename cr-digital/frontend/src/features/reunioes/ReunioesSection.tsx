import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight, DoorOpen, Pause, Play, RotateCcw } from 'lucide-react';
import { api, type ReuniaoItem } from '../../api/client';
import { useAppStore } from '../../store/useAppStore';
import { SalaReuniaoModal } from './SalaReuniaoModal';

const PILARES = ['Segurança', 'Qualidade', 'Entrega', 'Custo', 'Gente', 'Meio Ambiente'];

export function ReunioesSection() {
  const { plantaId, nivelFiltro, setNivelFiltro, timerAtivo, timerSegundos, pilarAtivo, toggleTimer, tickTimer, resetTimer } =
    useAppStore();
  const [page, setPage] = useState(1);
  const [salaAberta, setSalaAberta] = useState<ReuniaoItem | null>(null);

  useEffect(() => {
    setPage(1);
  }, [plantaId, nivelFiltro]);

  useEffect(() => {
    if (!timerAtivo) return;
    const id = window.setInterval(tickTimer, 1000);
    return () => window.clearInterval(id);
  }, [timerAtivo, tickTimer]);

  const { data, isLoading } = useQuery({
    queryKey: ['reunioes', plantaId, nivelFiltro, page],
    queryFn: () => api.getReunioes(plantaId, nivelFiltro, page, 6),
  });

  const formatTimer = (s: number) => {
    const min = String(Math.floor(s / 60)).padStart(2, '0');
    const sec = String(s % 60).padStart(2, '0');
    return `${min}:${sec}`;
  };

  return (
    <section aria-labelledby="reunioes-heading" className="panel">
      <div className="panel-header">
        <div>
          <h2 id="reunioes-heading">Rituais de Rotina (N1–N5)</h2>
          <p className="subtitle">
            {data ? `${data.total_registros.toLocaleString('pt-BR')} reuniões · ${data.tempo_ms} ms (${data.consultas_sql} SQL)` : 'Carregando...'}
          </p>
        </div>

        <div className="toolbar">
          <label htmlFor="filtro-nivel" className="sr-only">
            Filtrar por nível hierárquico
          </label>
          <select
            id="filtro-nivel"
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

      {/* Cronômetro acessível de Pilar (Campo + Timer) */}
      <div className="timer-bar" role="region" aria-label="Cronômetro de pilar da reunião">
        <div className="timer-info">
          <label htmlFor="pilar-select">Pilar em pauta:</label>
          <select
            id="pilar-select"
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
          <button
            type="button"
            onClick={() => resetTimer()}
            className="btn btn-secondary"
            aria-label="Zerar cronômetro"
          >
            <RotateCcw size={16} aria-hidden="true" />
            <span>Zerar</span>
          </button>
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
              <th scope="col">Planos Abertos</th>
              <th scope="col">Status</th>
              <th scope="col">Sala</th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              <tr>
                <td colSpan={8}>Carregando reuniões...</td>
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
                  <td>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      style={{ minHeight: 36, padding: '4px 10px' }}
                      onClick={() => setSalaAberta(r)}
                    >
                      <DoorOpen size={14} aria-hidden="true" /> Abrir Sala
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <nav className="pagination" aria-label="Paginação de reuniões">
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
      <SalaReuniaoModal reuniao={salaAberta} onClose={() => setSalaAberta(null)} />
    </section>
  );
}
