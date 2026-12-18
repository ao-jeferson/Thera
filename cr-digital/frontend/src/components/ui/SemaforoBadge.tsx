import { AlertTriangle, CheckCircle2, XCircle } from 'lucide-react';

interface Props {
  semaforo: 'VERDE' | 'AMARELO' | 'VERMELHO' | string;
}

/**
 * Semáforo acessível (WCAG 2.1 AA): combina cor, ícone distinto e rótulo textual
 * para não depender exclusivamente de percepção cromática (daltonismo).
 */
export function SemaforoBadge({ semaforo }: Props) {
  const norm = semaforo.toUpperCase();

  if (norm === 'VERDE') {
    return (
      <span className="badge badge-verde" aria-label="Status: No prazo (Verde)">
        <CheckCircle2 size={15} aria-hidden="true" />
        <span>NO PRAZO</span>
      </span>
    );
  }

  if (norm === 'AMARELO') {
    return (
      <span className="badge badge-amarelo" aria-label="Status: Em alerta (Amarelo)">
        <AlertTriangle size={15} aria-hidden="true" />
        <span>ALERTA</span>
      </span>
    );
  }

  return (
    <span className="badge badge-vermelho" aria-label="Status: Crítico (Vermelho)">
      <XCircle size={15} aria-hidden="true" />
      <span>CRÍTICO</span>
    </span>
  );
}
