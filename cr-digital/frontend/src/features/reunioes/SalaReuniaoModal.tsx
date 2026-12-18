import { HubConnectionBuilder, HubConnectionState } from '@microsoft/signalr';
import { CheckSquare, FileText, Mail, Radio, Users, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { ReuniaoItem } from '../../api/client';

const API_BASE = import.meta.env.VITE_API_URL ?? 'http://localhost:5001';

interface Props {
  reuniao: ReuniaoItem | null;
  onClose: () => void;
}

const PARTICIPANTES_PADRAO = [
  { id: 1, nome: 'Carlos Silva', cargo: 'Supervisor de Turno', email: 'carlos.silva@planta.local', papel: 'Facilitador', presente: true },
  { id: 2, nome: 'Ana Paula Costa', cargo: 'Eng. de Processos', email: 'ana.costa@planta.local', papel: 'Especialista', presente: true },
  { id: 3, nome: 'Marcos Oliveira', cargo: 'Coord. Manutenção', email: 'marcos.oliveira@planta.local', papel: 'Convidado', presente: false },
];

export function SalaReuniaoModal({ reuniao, onClose }: Props) {
  const [participantes, setParticipantes] = useState(PARTICIPANTES_PADRAO);
  const [ataTexto, setAtaTexto] = useState(
    reuniao ? `Ata da reunião #${reuniao.id} (${reuniao.nivel}) — Pauta revisada com foco em segurança, OEE e tratativa de desvios.` : ''
  );
  const [signalrStatus, setSignalrStatus] = useState<'conectado' | 'offline'>('offline');
  const connRef = useRef<ReturnType<HubConnectionBuilder['build']> | null>(null);

  useEffect(() => {
    if (!reuniao) return;
    const connection = new HubConnectionBuilder()
      .withUrl(`${API_BASE}/hubs/reuniao`)
      .withAutomaticReconnect()
      .build();

    connection.on('PilarAtualizado', (ev: { pilarId: number; timerSegundos: number }) => {
      setAtaTexto((prev) => `${prev}\n[Ao vivo] Pilar #${ev.pilarId} atualizado (${ev.timerSegundos}s).`);
    });

    connection
      .start()
      .then(async () => {
        setSignalrStatus('conectado');
        await connection.invoke('EntrarSalaReuniao', reuniao.id);
      })
      .catch(() => setSignalrStatus('offline'));

    connRef.current = connection;
    return () => {
      if (connection.state === HubConnectionState.Connected) {
        connection.invoke('SairSalaReuniao', reuniao.id).catch(() => {});
      }
      connection.stop().catch(() => {});
    };
  }, [reuniao]);

  if (!reuniao) return null;

  const togglePresenca = (id: number) => {
    setParticipantes((prev) => prev.map((p) => (p.id === id ? { ...p, presente: !p.presente } : p)));
  };

  const exportarAta = () => {
    const presentes = participantes.filter((p) => p.presente).map((p) => `${p.nome} (${p.papel})`).join(', ');
    const conteudo = `ATA DE REUNIAO #${reuniao.id} - ${reuniao.nivel}\nData: ${reuniao.data_reuniao}\nPlanta: ${reuniao.planta_nome}\nPresentes: ${presentes}\n\nSintese:\n${ataTexto}`;
    const blob = new Blob([conteudo], { type: 'text/plain;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ata-reuniao-${reuniao.id}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="modal-backdrop" role="presentation">
      <div className="modal" style={{ maxWidth: 680 }} role="dialog" aria-modal="true" aria-labelledby="sala-modal-title">
        <header className="modal-header">
          <div>
            <h2 id="sala-modal-title">
              Sala de Reunião #{reuniao.id} · {reuniao.nivel} ({reuniao.data_reuniao})
            </h2>
            <span className="pill" style={{ marginTop: 4 }}>
              <Radio size={13} aria-hidden="true" /> SignalR: {signalrStatus === 'conectado' ? 'Sincronizado ao vivo' : 'Modo local'}
            </span>
          </div>
          <button type="button" className="btn btn-secondary" onClick={onClose} aria-label="Fechar sala de reunião">
            <X size={18} aria-hidden="true" />
          </button>
        </header>

        <div>
          <h3 style={{ display: 'flex', alignItems: 'center', gap: 8, margin: '0 0 8px' }}>
            <Users size={16} aria-hidden="true" /> Presença e Contatos da Equipe
          </h3>
          <div className="table-wrapper">
            <table className="data-table">
              <thead>
                <tr>
                  <th scope="col">Presente</th>
                  <th scope="col">Colaborador</th>
                  <th scope="col">Papel</th>
                  <th scope="col">Contato</th>
                </tr>
              </thead>
              <tbody>
                {participantes.map((p) => (
                  <tr key={p.id}>
                    <td>
                      <button
                        type="button"
                        className="btn btn-secondary"
                        style={{ minHeight: 34, padding: '4px 10px' }}
                        aria-pressed={p.presente}
                        onClick={() => togglePresenca(p.id)}
                      >
                        <CheckSquare size={14} aria-hidden="true" />
                        <span>{p.presente ? 'Sim' : 'Não'}</span>
                      </button>
                    </td>
                    <td><strong>{p.nome}</strong><br /><span className="subtitle">{p.cargo}</span></td>
                    <td>{p.papel}</td>
                    <td>
                      <a href={`mailto:${p.email}`} style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                        <Mail size={14} aria-hidden="true" /> {p.email}
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="field">
          <label htmlFor="ata-texto" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <FileText size={16} aria-hidden="true" /> Ata / Deliberações da Reunião
          </label>
          <textarea
            id="ata-texto"
            rows={4}
            value={ataTexto}
            onChange={(e) => setAtaTexto(e.target.value)}
            className="select-control"
          />
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
          <button type="button" className="btn btn-primary" onClick={exportarAta}>
            <FileText size={16} aria-hidden="true" /> Exportar Ata (.txt)
          </button>
        </div>
      </div>
    </div>
  );
}
