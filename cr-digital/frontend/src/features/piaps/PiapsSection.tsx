import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Eye, Flame, LifeBuoy, Search } from 'lucide-react';
import { api } from '../../api/client';

export function PiapsSection() {
  const [apenasTop3, setApenasTop3] = useState<boolean | undefined>(undefined);
  const [busca, setBusca] = useState('');
  const [page, setPage] = useState(1);

  const { data, isLoading } = useQuery({
    queryKey: ['piaps', page, apenasTop3],
    queryFn: () => api.getPiaps(page, apenasTop3, 12),
  });

  const termo = busca.trim().toLowerCase();
  const itensFiltrados = (data?.itens ?? []).filter((piap) => {
    if (!termo) return true;
    return (
      (piap.problema ?? '').toLowerCase().includes(termo) ||
      (piap.impacto ?? '').toLowerCase().includes(termo) ||
      (piap.acao_imediata ?? '').toLowerCase().includes(termo) ||
      (piap.criado_por?.nome ?? '').toLowerCase().includes(termo)
    );
  });

  return (
    <section aria-labelledby="piaps-heading" className="panel">
      <div className="panel-header">
        <div>
          <h2 id="piaps-heading">Anomalias Operacionais (PIAPS)</h2>
          <p className="subtitle">
            {data ? `${data.total_registros.toLocaleString('pt-BR')} apontamentos · ${data.tempo_ms} ms (${data.consultas_sql} SQL)` : 'Carregando...'}
          </p>
        </div>

        <div className="toolbar" style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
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
            </article>
          ))
        )}
      </div>
    </section>
  );
}
