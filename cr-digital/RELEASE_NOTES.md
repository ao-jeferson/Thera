# Release Notes — CR Digital

## v1.0.0 — Modernização Completa (.NET 10 + React + Docker)

### Novidades de Produto & Experiência do Usuário
- **Identidade Visual Material UI (`@mui/material`) + WCAG 2.1 AA:** Cantos retos 90°, cards sem borda com sombras elevadas, **Tema Escuro Preto Material (`#000000`)**, header/footer fixos e impressão/PDF (`@media print`).
- **Navegação Multi-Tela:**
  - **Dashboard Executivo (`/`):** 4 KPIs (`Delay`, `Speed Loss`, `Waste`, `OEE`), tendência com semáforo, gráfico Recharts, Mapa de Atenção, exportação CSV e Override (`N3+`).
  - **Rituais de Rotina (`/rituais`):** Abertura de reuniões N1–N5, convite por link público com domínio e paginação.
  - **Sala de Reunião War Room (`/reunioes/:id`):** Pilares + cronômetro ao vivo (SignalR), Presença multi-participante, KPIs/PIAPs/Planos, Ata (`.md`/PDF), validação ao sair e Transcrição + Tradução (`EN-US` / `ES-ES`) para diretores.
  - **Anomalias Operacionais (`/piaps`):** Métricas (Top 3, Go & See, Suporte, Escalonados), busca global, filtro por status e exportação CSV / Markdown (`.md`) / PDF.
  - **Guia Integrado (`/guia`):** Página interna ensinando a operar o sistema passo a passo.
- **Autenticação Integrada (SSO + JWT + 2FA):** Login e auto-registro via SAML 2.0, Google, GitHub (callback/JIT Provisioning) ou conta local com 2FA TOTP ou E-mail OTP.

### Arquitetura, Performance & Observabilidade
- **Backend `.NET 10 LTS`:** Clean Architecture + DDD + CQRS leve (Dapper sem N+1 + Redis Read-Through + Outbox Pattern + RabbitMQ).
- **Redução de SQL & Carga:** De `20–96` queries (`150–671 ms`) para `1–2` queries (`15–53 ms`), validado em teste de carga com **`558,6 req/s`** (`5.611` reqs `100% HTTP 200`).
- **Observabilidade:** Swagger (`/swagger`), OpenTelemetry (`/metrics`), Prometheus e Grafana.
