import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Eye, Flame, LifeBuoy } from 'lucide-react';
import { api } from '../../api/client';

export function PiapsSection() {
  const [apenasTop3, setApenasTop3] = useState<boolean | undefined>(undefined);
  const [page, setPage] = useState(1);

  const { data, isLoading } = useQuery({
    queryKey: ['piaps', page, apenasTop3],
    queryFn: () => api.getPiaps(page, apenasTop3, 6),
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
        ) : (
          data?.itens.map((piap) => (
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
