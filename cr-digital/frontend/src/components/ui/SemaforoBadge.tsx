import { Chip } from '@mui/material';
import { AlertTriangle, CheckCircle2, XCircle } from 'lucide-react';

interface Props {
  semaforo: 'VERDE' | 'AMARELO' | 'VERMELHO' | string;
}

/**
 * Semáforo acessível (WCAG 2.1 AA) com Material UI Chip:
 * combina cor semântica, ícone distinto e rótulo textual.
 */
export function SemaforoBadge({ semaforo }: Props) {
  const norm = semaforo.toUpperCase();

  if (norm === 'VERDE') {
    return (
      <Chip
        size="small"
        color="success"
        variant="filled"
        icon={<CheckCircle2 size={14} aria-hidden="true" />}
        label="NO PRAZO"
        aria-label="Status: No prazo (Verde)"
        sx={{ fontWeight: 700 }}
      />
    );
  }

  if (norm === 'AMARELO') {
    return (
      <Chip
        size="small"
        color="warning"
        variant="filled"
        icon={<AlertTriangle size={14} aria-hidden="true" />}
        label="ALERTA"
        aria-label="Status: Em alerta (Amarelo)"
        sx={{ fontWeight: 700 }}
      />
    );
  }

  return (
    <Chip
      size="small"
      color="error"
      variant="filled"
      icon={<XCircle size={14} aria-hidden="true" />}
      label="CRÍTICO"
      aria-label="Status: Crítico (Vermelho)"
      sx={{ fontWeight: 700 }}
    />
  );
}
