import { Alert, Button, Card, CardContent, Chip, Stack, Typography } from '@mui/material';
import { BarChart3, BookOpen, CalendarClock, Flame, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';

export function GuiaUsoPage() {
  return (
    <div className="main-grid" style={{ padding: 0 }}>
      <section className="panel" aria-labelledby="guia-heading">
        <div className="panel-header">
          <div>
            <h2 id="guia-heading" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <BookOpen size={22} aria-hidden="true" /> Como Usar o CR Digital
            </h2>
            <p className="subtitle">Guia rápido para operadores, coordenadores, gerentes e diretoria (N1–N5)</p>
          </div>
          <Chip color="primary" label="Versão 1.0.0" />
        </div>

        <Alert severity="info" sx={{ mb: 2 }}>
          <strong>Dica de Acesso:</strong> Para criar reuniões, salvar transcrições ou aplicar override de KPIs, clique em{' '}
          <strong>Entrar / Criar Conta</strong> no topo e escolha SAML, Google, GitHub ou cadastro local.
        </Alert>

        <div className="kpi-grid">
          <Card variant="outlined">
            <CardContent>
              <Stack spacing={1.2}>
                <Typography variant="h6" sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <BarChart3 size={18} aria-hidden="true" /> 1. Dashboard &amp; KPIs
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Selecione sua planta no topo para acompanhar <strong>Delay</strong>, <strong>Speed Loss</strong>,{' '}
                  <strong>Waste</strong> e <strong>OEE</strong>, o gráfico de tendência e o <strong>Mapa de Atenção</strong>.
                  Gerentes (N3+) podem aplicar <em>Override</em> com justificativa auditável.
                </Typography>
                <Button component={Link} to="/" variant="outlined" size="small">
                  Ir para Dashboard
                </Button>
              </Stack>
            </CardContent>
          </Card>

          <Card variant="outlined">
            <CardContent>
              <Stack spacing={1.2}>
                <Typography variant="h6" sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <CalendarClock size={18} aria-hidden="true" /> 2. Rituais &amp; Sala de Reunião
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Em <strong>Rituais (N1–N5)</strong>, crie uma nova reunião ou entre em uma sala existente. Dentro da{' '}
                  <strong>Sala de Reunião</strong>, controle o cronômetro por pilar (ao vivo via SignalR), marque
                  presença, revise KPIs/Planos, transcreva/traduza o áudio e exporte a Ata em <code>.md</code> ou PDF.
                </Typography>
                <Button component={Link} to="/rituais" variant="outlined" size="small">
                  Ir para Rituais
                </Button>
              </Stack>
            </CardContent>
          </Card>

          <Card variant="outlined">
            <CardContent>
              <Stack spacing={1.2}>
                <Typography variant="h6" sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <Flame size={18} aria-hidden="true" /> 3. Anomalias (PIAPS)
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Consulte métricas de Top 3, Go &amp; See e pedidos de suporte. Filtre por texto ou status e exporte em{' '}
                  <strong>CSV</strong>, <strong>Relatório (.md)</strong> ou <strong>PDF</strong>.
                </Typography>
                <Button component={Link} to="/piaps" variant="outlined" size="small">
                  Ir para PIAPS
                </Button>
              </Stack>
            </CardContent>
          </Card>

          <Card variant="outlined">
            <CardContent>
              <Stack spacing={1.2}>
                <Typography variant="h6" sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <ShieldCheck size={18} aria-hidden="true" /> 4. Segurança, SSO &amp; 2FA
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  No primeiro login via <strong>SAML, Google ou GitHub</strong>, sua conta é criada automaticamente (JIT
                  Provisioning). Você também pode ativar 2FA via Authenticator (TOTP) na API.
                </Typography>
              </Stack>
            </CardContent>
          </Card>
        </div>
      </section>
    </div>
  );
}
