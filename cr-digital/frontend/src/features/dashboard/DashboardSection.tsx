import { useQuery } from '@tanstack/react-query';
import { Activity, AlertOctagon, Clock, Download, Gauge, SlidersHorizontal, Trash2, TrendingDown, TrendingUp, Zap } from 'lucide-react';
import { useState } from 'react';
import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { api, type KpiDetalhe } from '../../api/client';
import { SemaforoBadge } from '../../components/ui/SemaforoBadge';
import { useAppStore } from '../../store/useAppStore';

export function DashboardSection() {
  const { plantaId, session } = useAppStore();
  const [kpiOverride, setKpiOverride] = useState<KpiDetalhe | null>(null);
  const [novoValor, setNovoValor] = useState('');
  const [justificativa, setJustificativa] = useState('');
  const [avisoOverride, setAvisoOverride] = useState<string | null>(null);

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['dashboard', plantaId],
    queryFn: () => api.getDashboard(plantaId),
  });

  const { data: piapsTop3 } = useQuery({
    queryKey: ['piaps-mapa', plantaId],
    queryFn: () => api.getPiaps(1, true, 4),
  });

  const exportarRelatorioCsv = () => {
    if (!data?.snapshots[0]) return;
    const snap = data.snapshots[0];
    const linhas = [
      'Planta,Periodo,Indicador,Real,Override,ValorEfetivo,Meta,Semaforo',
      ...snap.kpis.map(
        (k) =>
          `"${data.planta.nome}",${snap.periodo},"${k.nome}",${k.real},${k.override_valor ?? ''},${k.valor_efetivo},${k.meta},${k.semaforo}`
      ),
    ];
    const blob = new Blob([linhas.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `relatorio-kpis-${data.planta.codigo}-${snap.periodo}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (isLoading) {
    return (
      <section aria-label="Indicadores da Planta" className="panel">
        <h2>Painel de Indicadores (KPIs)</h2>
        <div className="kpi-grid" aria-busy="true" aria-label="Carregando indicadores">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="kpi-card skeleton" />
          ))}
        </div>
      </section>
    );
  }

  if (isError) {
    return (
      <section aria-label="Indicadores da Planta" className="panel">
        <div role="alert" className="alert-error">
          Erro ao carregar indicadores: {(error as Error).message}
        </div>
      </section>
    );
  }

  const ultimo = data?.snapshots[0];
  const kpisEmAtencao = ultimo?.kpis.filter((k) => k.semaforo !== 'VERDE') ?? [];
  const tendenciaInfo = (() => {
    const t = ultimo?.tendencia ?? 'ESTAVEL';
    if (t === 'MELHORA') return { texto: 'MELHORA', classe: 'trend-verde', semaforo: 'VERDE' as const, Icon: TrendingUp };
    if (t === 'QUEDA') return { texto: 'QUEDA', classe: 'trend-vermelho', semaforo: 'VERMELHO' as const, Icon: TrendingDown };
    return { texto: 'ESTÁVEL', classe: 'trend-amarelo', semaforo: 'AMARELO' as const, Icon: Activity };
  })();
  const TendenciaIcon = tendenciaInfo.Icon;

  const iconeKpi = (nome: string) => {
    const n = nome.toLowerCase();
    if (n.includes('delay')) return <Clock size={16} aria-hidden="true" />;
    if (n.includes('speed')) return <Zap size={16} aria-hidden="true" />;
    if (n.includes('waste')) return <Trash2 size={16} aria-hidden="true" />;
    return <Gauge size={16} aria-hidden="true" />;
  };

  const serieGrafico = [...(data?.snapshots ?? [])].reverse().map((s) => ({
    periodo: s.periodo.slice(5),
    OEE: Number(s.oee.toFixed(1)),
    Delay: Number(s.delay.toFixed(1)),
    SpeedLoss: Number(s.speed_loss.toFixed(1)),
    Waste: Number(s.waste.toFixed(1)),
  }));

  return (
    <section aria-labelledby="kpi-heading" className="panel">
      <div className="panel-header">
        <div>
          <h2 id="kpi-heading">
            Painel Executivo — {data?.planta.nome} ({data?.planta.codigo})
          </h2>
          <div className="piap-flags" style={{ marginTop: 6 }}>
            <span className="pill">Período: {ultimo?.periodo ?? '-'}</span>
            <span className="pill">{data?.tempo_ms} ms</span>
            <span className="pill">{data?.consultas_sql} SQL</span>
          </div>
        </div>

        <div className="timer-actions">
          <div className={`trend-pill ${tendenciaInfo.classe}`} aria-label={`Tendência OEE: ${tendenciaInfo.texto}`}>
            <TendenciaIcon size={16} aria-hidden="true" />
            <span>Tendência: {tendenciaInfo.texto}</span>
          </div>

          <button type="button" className="btn btn-secondary" onClick={exportarRelatorioCsv}>
            <Download size={16} aria-hidden="true" />
            <span>Exportar Relatório CSV</span>
          </button>
        </div>
      </div>

      {/* Cards dos 4 KPIs */}
      <div className="kpi-grid">
        {ultimo?.kpis.map((kpi) => {
          const pct = kpi.meta > 0 ? Math.min(100, Math.round((kpi.valor_efetivo / kpi.meta) * 100)) : 0;
          const borderClass =
            kpi.semaforo === 'VERDE'
              ? 'kpi-card-verde'
              : kpi.semaforo === 'AMARELO'
                ? 'kpi-card-amarelo'
                : 'kpi-card-vermelho';
          return (
            <article key={kpi.indicador_id} className={`kpi-card ${borderClass}`}>
              <header className="kpi-card-header">
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span className="kpi-icon-badge">{iconeKpi(kpi.nome)}</span>
                  <h3>{kpi.nome}</h3>
                </div>
                <SemaforoBadge semaforo={kpi.semaforo} />
              </header>
              <div className="kpi-value">
                {kpi.valor_efetivo.toFixed(2)}
                <span className="kpi-unit">{kpi.unidade}</span>
              </div>
              <div className="progress-track" aria-hidden="true">
                <div className="progress-fill" style={{ width: `${pct}%` }} />
              </div>
              <footer className="kpi-meta" style={{ marginTop: 8 }}>
                <span>Meta: {kpi.meta.toFixed(1)}{kpi.unidade}</span>
                <span>Acum: {kpi.acumulado.toFixed(1)}{kpi.unidade}</span>
              </footer>
              <div style={{ marginTop: 10 }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  style={{ width: '100%', justifyContent: 'center' }}
                  onClick={() => {
                    setKpiOverride(kpi);
                    setNovoValor(String(kpi.valor_efetivo));
                    setJustificativa('');
                    setAvisoOverride(null);
                  }}
                >
                  <SlidersHorizontal size={14} aria-hidden="true" />
                  <span>Override ({kpi.origem})</span>
                </button>
              </div>
            </article>
          );
        })}
      </div>

      {/* Gráfico Histórico dos Últimos 10 Períodos */}
      {serieGrafico.length > 0 && (
        <div className="attention-map" role="region" aria-label="Tendência histórica dos indicadores">
          <div className="attention-header" style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <TendenciaIcon size={18} aria-hidden="true" />
              <h3>Tendência Histórica ({serieGrafico.length} Períodos)</h3>
            </div>
            <SemaforoBadge semaforo={tendenciaInfo.semaforo} />
          </div>
          <div style={{ width: '100%', height: 240 }}>
            <ResponsiveContainer>
              <LineChart data={serieGrafico}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="periodo" />
                <YAxis />
                <Tooltip />
                <Legend />
                <Line type="monotone" dataKey="OEE" stroke="#16a34a" strokeWidth={2} />
                <Line type="monotone" dataKey="Delay" stroke="#dc2626" strokeWidth={2} />
                <Line type="monotone" dataKey="SpeedLoss" stroke="#d97706" strokeWidth={2} />
                <Line type="monotone" dataKey="Waste" stroke="#2563eb" strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Mapa de Atenção (Heatmap de Prioridades) */}
      <div className="attention-map" role="region" aria-label="Mapa de Atenção Operacional">
        <div className="attention-header">
          <AlertOctagon size={18} aria-hidden="true" />
          <h3>Mapa de Atenção — Onde Agir Agora</h3>
        </div>
        <div className="attention-grid">
          <div className="attention-box">
            <strong>KPIs fora da meta ({kpisEmAtencao.length})</strong>
            {kpisEmAtencao.length === 0 ? (
              <p className="subtitle">Todos os 4 indicadores estão dentro da meta.</p>
            ) : (
              <ul>
                {kpisEmAtencao.map((k) => (
                  <li key={k.indicador_id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 6 }}>
                    <span>
                      <strong>{k.nome}:</strong> {k.valor_efetivo.toFixed(2)}{k.unidade} (Meta {k.meta}{k.unidade})
                    </span>
                    <SemaforoBadge semaforo={k.semaforo} />
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div className="attention-box">
            <strong>Anomalias Top 3 Recentes ({piapsTop3?.itens.length ?? 0})</strong>
            <ul>
              {piapsTop3?.itens.slice(0, 3).map((p) => (
                <li key={p.id}>
                  <strong>#{p.id}:</strong> {p.problema} ({p.status})
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      {/* Modal de Override de Contingência */}
      {kpiOverride && (
        <div className="modal-backdrop" role="presentation">
          <div className="modal" role="dialog" aria-modal="true" aria-labelledby="override-title">
            <header className="modal-header">
              <h2 id="override-title">Override — {kpiOverride.nome}</h2>
              <button type="button" className="btn btn-secondary" onClick={() => setKpiOverride(null)}>
                Fechar
              </button>
            </header>
            <p className="subtitle">
              Valor original de telemetria: <strong>{kpiOverride.real.toFixed(2)}{kpiOverride.unidade}</strong> (preservado para auditoria).
            </p>
            <div className="field">
              <label htmlFor="override-val">Novo valor efetivo</label>
              <input
                id="override-val"
                type="number"
                step="0.01"
                value={novoValor}
                onChange={(e) => setNovoValor(e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="override-just">Justificativa formal (mín. 5 caracteres)</label>
              <input
                id="override-just"
                type="text"
                value={justificativa}
                onChange={(e) => setJustificativa(e.target.value)}
                placeholder="Ex.: Falha de sensor confirmada pela manutenção"
              />
            </div>
            {avisoOverride && <p role="status" className="subtitle">{avisoOverride}</p>}
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                if (!session) {
                  setAvisoOverride('Faça login com perfil N3+ para registrar override.');
                  return;
                }
                if (justificativa.trim().length < 5) {
                  setAvisoOverride('Informe uma justificativa válida.');
                  return;
                }
                setAvisoOverride(`Override preparado para ${kpiOverride.nome} (${novoValor}) — requer nível N3+.`);
              }}
            >
              Confirmar Override Auditado
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
