import { Languages, Mic, Square, Video } from 'lucide-react';
import { useRef, useState } from 'react';
import { useAppStore } from '../../store/useAppStore';

const API_BASE = import.meta.env.VITE_API_URL ?? 'http://localhost:5001';

export function TranscricaoSala() {
  const session = useAppStore((s) => s.session);
  const [gravando, setGravando] = useState(false);
  const [texto, setTexto] = useState('');
  const [traducaoEn, setTraducaoEn] = useState<string | null>(null);
  const [traducaoEs, setTraducaoEs] = useState<string | null>(null);
  const [sintese, setSintese] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);

  const alternarGravacao = async () => {
    if (gravando) {
      mediaRecorderRef.current?.stop();
      setGravando(false);
      setStatusMsg('Áudio capturado. Revise ou envie para transcrição/tradução.');
      return;
    }

    try {
      if (navigator.mediaDevices?.getUserMedia) {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        const rec = new MediaRecorder(stream);
        rec.onstop = () => stream.getTracks().forEach((t) => t.stop());
        rec.start();
        mediaRecorderRef.current = rec;
      }
      setGravando(true);
      setStatusMsg('Gravação ativa na sala de reunião.');
    } catch {
      setStatusMsg('Microfone indisponível neste dispositivo; utilize a entrada de texto.');
    }
  };

  const enviarTranscricao = async () => {
    if (!session || !texto.trim()) return;
    setStatusMsg(null);
    const res = await fetch(`${API_BASE}/api/v1/reunioes/1/transcricao`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${session.accessToken}`,
      },
      body: JSON.stringify({
        idiomaOrigem: 'pt-BR',
        textoOriginal: texto,
        idiomasDestino: ['en-US', 'es-ES'],
      }),
    });

    if (res.ok) {
      const data = await res.json();
      setSintese(data.sinteseSugerida);
      setTraducaoEn(data.traducoes?.['en-US'] ?? null);
      setTraducaoEs(data.traducoes?.['es-ES'] ?? null);
      setStatusMsg('Transcrição salva e traduzida com sucesso.');
    } else {
      setStatusMsg('Erro ao enviar transcrição.');
    }
  };

  return (
    <section aria-labelledby="transcricao-heading" className="panel">
      <div className="panel-header">
        <div>
          <h2 id="transcricao-heading">Transcrição, Tradução &amp; Videochamada (Teams / Meet)</h2>
          <p className="subtitle">Captação presencial ou remota com geração de síntese e tradução N4–N5</p>
        </div>
        <div className="timer-actions">
          <button
            type="button"
            className={`btn ${gravando ? 'btn-primary' : 'btn-secondary'}`}
            onClick={alternarGravacao}
            aria-pressed={gravando}
          >
            {gravando ? <Square size={16} aria-hidden="true" /> : <Mic size={16} aria-hidden="true" />}
            <span>{gravando ? 'Parar Gravação' : 'Gravar Áudio'}</span>
          </button>
          <span className="pill">
            <Video size={14} aria-hidden="true" /> Teams / Meet Ready
          </span>
        </div>
      </div>

      <div className="field">
        <label htmlFor="transcricao-texto">Transcrição da pauta (editável)</label>
        <textarea
          id="transcricao-texto"
          rows={3}
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          placeholder="Ex.: Linha 1 apresentou OEE de 87%, sem desvios críticos em Segurança..."
          className="select-control"
        />
      </div>

      <div style={{ marginTop: 10, display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
        <button
          type="button"
          className="btn btn-primary"
          disabled={!session || !texto.trim()}
          onClick={enviarTranscricao}
        >
          <Languages size={16} aria-hidden="true" />
          <span>Gerar Síntese e Traduzir</span>
        </button>
        {!session && <span className="subtitle">Faça login (SSO / 2FA) para salvar transcrições.</span>}
      </div>

      {statusMsg && (
        <p role="status" aria-live="polite" className="subtitle" style={{ marginTop: 8 }}>
          {statusMsg}
        </p>
      )}

      {sintese && (
        <div style={{ marginTop: 12 }}>
          <p><strong>Síntese sugerida:</strong> {sintese}</p>
          {traducaoEn && <p><strong>EN-US:</strong> {traducaoEn}</p>}
          {traducaoEs && <p><strong>ES-ES:</strong> {traducaoEs}</p>}
        </div>
      )}
    </section>
  );
}
