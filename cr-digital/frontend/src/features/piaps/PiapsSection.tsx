import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight, Download, Eye, FileSpreadsheet, FileText, Flame, LifeBuoy, Printer, Search } from 'lucide-react';
import { api, type PiapItem } from '../../api/client';

export function PiapsSection() {
  const [apenasTop3, setApenasTop3] = useState<boolean | undefined>(undefined);
  const [statusFiltro, setStatusFiltro] = useState('');
  const [busca, setBusca] = useState('');
  const [page, setPage] = useState(1);
  const [piapSelecionado, setPiapSelecionado] = useState<PiapItem | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['piaps', page, apenasTop3],
    queryFn: () => api.getPiaps(page, apenasTop3, 12),
  });

  const termo = busca.trim().toLowerCase();
  const itensFiltrados = (data?.itens ?? []).filter((piap) => {
    const matchStatus = !statusFiltro || (piap.status ?? '').toUpperCase() === statusFiltro;
    if (!matchStatus) return false;
    if (!termo) return true;
    return (
      (piap.problema ?? '').toLowerCase().includes(termo) ||
      (piap.impacto ?? '').toLowerCase().includes(termo) ||
      (piap.acao_imediata ?? '').toLowerCase().includes(termo) ||
      (piap.criado_por?.nome ?? '').toLowerCase().includes(termo)
    );
  });

  const totalTop3 = itensFiltrados.filter((p) => p.top3).length;
  const totalGoAndSee = itensFiltrados.filter((p) => p.go_and_see).length;
  const totalSuporte = itensFiltrados.filter((p) => p.suporte_solicitado).length;
  const totalEscalonados = itensFiltrados.filter((p) => (p.status ?? '').toUpperCase() === 'ESCALONADO').length;

  const exportarCsv = () => {
    const linhas = [
      'ID,PlantaId,ReuniaoId,Autor,Status,Top3,GoAndSee,Suporte,Problema,Impacto,AcaoImediata,CriadoEm',
      ...itensFiltrados.map((p) =>
        [
          p.id,
          p.planta_id,
          p.reuniao_id,
          `"${(p.criado_por?.nome ?? 'Operação').replaceAll('"', '""')}"`,
          p.status ?? '',
          p.top3,
          p.go_and_see,
          p.suporte_solicitado,
          `"${(p.problema ?? '').replaceAll('"', '""')}"`,
          `"${(p.impacto ?? '').replaceAll('"', '""')}"`,
          `"${(p.acao_imediata ?? '').replaceAll('"', '""')}"`,
          p.criado_em,
        ].join(',')
      ),
    ];
    const blob = new Blob([linhas.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `relatorio-piaps-pagina-${page}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportarRelatorioMarkdown = () => {
    const cabecalho = [
      '# Relatório Executivo — Anomalias Operacionais (PIAPS)',
      '',
      `- **Gerado em:** ${new Date().toLocaleString('pt-BR')}`,
      `- **Total na base:** ${data?.total_registros ?? 0} | **Exibidos no filtro:** ${itensFiltrados.length}`,
      `- **Métricas:** Top 3: \`${totalTop3}\` | Go & See: \`${totalGoAndSee}\` | Suporte: \`${totalSuporte}\` | Escalonados: \`${totalEscalonados}\``,
      '',
      '| ID | Status | Autor | Problema | Impacto | Ação Imediata |',
      '| :--- | :--- | :--- | :--- | :--- | :--- |',
    ];
    const linhas = itensFiltrados.map(
      (p) =>
        `| #${p.id} | ${p.status ?? 'ABERTO'} | ${p.criado_por?.nome ?? 'Operação'} | ${(p.problema ?? '').replaceAll('|', '/')} | ${(p.impacto ?? '').replaceAll('|', '/')} | ${(p.acao_imediata ?? '').replaceAll('|', '/')} |`
    );
    const blob = new Blob([[...cabecalho, ...linhas].join('\n')], { type: 'text/markdown;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `relatorio-executivo-piaps-p${page}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <section aria-labelledby="piaps-heading" className="panel">
      <div className="panel-header">
        <div>
          <h2 id="piaps-heading">Anomalias Operacionais (PIAPS)</h2>
          <p className="subtitle">
            {data
              ? `${data.total_registros.toLocaleString('pt-BR')} apontamentos na base · ${data.tempo_ms} ms (${data.consultas_sql} SQL)`
              : 'Carregando...'}
          </p>
        </div>

        <div className="timer-actions">
          <button type="button" className="btn btn-secondary" onClick={exportarCsv} disabled={itensFiltrados.length === 0}>
            <FileSpreadsheet size={16} aria-hidden="true" />
            <span>CSV</span>
          </button>
          <button type="button" className="btn btn-secondary" onClick={exportarRelatorioMarkdown} disabled={itensFiltrados.length === 0}>
            <Download size={16} aria-hidden="true" />
            <span>Relatório (.md)</span>
          </button>
          <button type="button" className="btn btn-primary" onClick={() => window.print()} disabled={itensFiltrados.length === 0}>
            <Printer size={16} aria-hidden="true" />
            <span>Imprimir / PDF</span>
          </button>
        </div>
      </div>

      {/* Métricas de PIAPs */}
      <div className="kpi-grid" style={{ marginBottom: 16 }} role="region" aria-label="Métricas de anomalias">
        <article className="kpi-card">
          <span className="subtitle">Exibidos (Filtro)</span>
          <div className="kpi-value" style={{ fontSize: '1.6rem', margin: '6px 0 0' }}>{itensFiltrados.length}</div>
        </article>
        <article className="kpi-card">
          <span className="subtitle">Prioridade Top 3</span>
          <div className="kpi-value" style={{ fontSize: '1.6rem', margin: '6px 0 0' }}>{totalTop3}</div>
        </article>
        <article className="kpi-card">
          <span className="subtitle">Go &amp; See</span>
          <div className="kpi-value" style={{ fontSize: '1.6rem', margin: '6px 0 0' }}>{totalGoAndSee}</div>
        </article>
        <article className="kpi-card">
          <span className="subtitle">Suporte / Escalonados</span>
          <div className="kpi-value" style={{ fontSize: '1.6rem', margin: '6px 0 0' }}>{totalSuporte} / {totalEscalonados}</div>
        </article>
      </div>

      {/* Barra de Filtros */}
      <div className="toolbar" style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center', marginBottom: 16 }}>
        <div style={{ position: 'relative', display: 'inline-flex', alignItems: 'center' }}>
          <Search size={15} aria-hidden="true" style={{ position: 'absolute', left: 10, pointerEvents: 'none' }} />
          <label htmlFor="busca-piap" className="sr-only">
            Buscar PIAPs por texto
          </label>
          <input
            id="busca-piap"
            type="search"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Buscar problema, impacto ou autor..."
            style={{ paddingLeft: 32, minWidth: 250 }}
          />
        </div>

        <label htmlFor="status-piap-select" className="sr-only">
          Filtrar por status do PIAP
        </label>
        <select
          id="status-piap-select"
          value={statusFiltro}
          onChange={(e) => setStatusFiltro(e.target.value)}
          className="select-control"
        >
          <option value="">Todos os status</option>
          <option value="ABERTO">ABERTO</option>
          <option value="ESCALONADO">ESCALONADO</option>
          <option value="EM_TRATATIVA">EM_TRATATIVA</option>
          <option value="CONCLUIDO">CONCLUIDO</option>
        </select>

        <button
          type="button"
          className={`btn ${apenasTop3 ? 'btn-primary' : 'btn-secondary'}`}
          aria-pressed={apenasTop3 === true}
          onClick={() => {
            setPage(1);
            setApenasTop3((prev) => (prev ? undefined : true));
          }}
        >
          <Flame size={16} aria-hidden="true" />
          <span>Somente Top 3</span>
        </button>
      </div>

      <div className="piap-list">
        {isLoading ? (
          <p>Carregando apontamentos...</p>
        ) : itensFiltrados.length === 0 ? (
          <p className="subtitle">Nenhum PIAP encontrado para o filtro informado.</p>
        ) : (
          itensFiltrados.map((piap) => (
            <article key={piap.id} className="piap-card">
              <div className="piap-card-top">
                <strong>#{piap.id} · {piap.criado_por?.nome ?? 'Operação'}</strong>
                <div className="piap-flags">
                  <span className="pill">{piap.status ?? 'ABERTO'}</span>
                  {piap.top3 && (
                    <span className="pill pill-top3">
                      <Flame size={13} aria-hidden="true" /> Top 3
                    </span>
                  )}
                  {piap.go_and_see && (
                    <span className="pill">
                      <Eye size={13} aria-hidden="true" /> Go &amp; See
                    </span>
                  )}
                  {piap.suporte_solicitado && (
                    <span className="pill">
                      <LifeBuoy size={13} aria-hidden="true" /> Suporte
                    </span>
                  )}
                </div>
              </div>
              <p><strong>Problema:</strong> {piap.problema}</p>
              <p><strong>Impacto:</strong> {piap.impacto}</p>
              <p><strong>Ação imediata:</strong> {piap.acao_imediata}</p>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 8 }}>
                <span className="subtitle">{piap.criado_em}</span>
                <button
                  type="button"
                  className="btn btn-secondary"
                  style={{ minHeight: 34, padding: '4px 10px' }}
                  onClick={() => setPiapSelecionado(piap)}
                >
                  <FileText size={14} aria-hidden="true" /> Detalhes
                </button>
              </div>
            </article>
          ))
        )}
      </div>

      <nav className="pagination" aria-label="Paginação de PIAPs">
        <button
          type="button"
          className="btn btn-secondary"
          disabled={page <= 1}
          onClick={() => setPage((p) => Math.max(1, p - 1))}
          aria-label="Página anterior de PIAPs"
        >
          <ChevronLeft size={16} aria-hidden="true" /> Anterior
        </button>
        <span>Página {data?.page ?? page}</span>
        <button
          type="button"
          className="btn btn-secondary"
          disabled={!data?.has_more}
          onClick={() => setPage((p) => p + 1)}
          aria-label="Próxima página de PIAPs"
        >
          Próxima <ChevronRight size={16} aria-hidden="true" />
        </button>
      </nav>

      {piapSelecionado && (
        <div className="modal-backdrop" role="presentation">
          <div className="modal" style={{ maxWidth: 560 }} role="dialog" aria-modal="true" aria-labelledby="piap-detalhe-title">
            <header className="modal-header">
              <h2 id="piap-detalhe-title">PIAP #{piapSelecionado.id} · {piapSelecionado.status}</h2>
              <button type="button" className="btn btn-secondary" onClick={() => setPiapSelecionado(null)}>
                Fechar
              </button>
            </header>
            <p><strong>Autor:</strong> {piapSelecionado.criado_por?.nome ?? 'Operação'} ({piapSelecionado.criado_por?.cargo ?? '-'})</p>
            <p><strong>Reunião vinculada:</strong> #{piapSelecionado.reuniao_id} · <strong>Planta:</strong> #{piapSelecionado.planta_id}</p>
            <p><strong>Problema:</strong> {piapSelecionado.problema}</p>
            <p><strong>Impacto:</strong> {piapSelecionado.impacto}</p>
            <p><strong>Ação Imediata:</strong> {piapSelecionado.acao_imediata}</p>
          </div>
        </div>
      )}
    </section>
  );
}
