# Plano de Evolução — CR Digital (Fases F08 a F11)

## F08 — Endpoints de Escrita para Reuniões e Planos de Ação
- **Objetivo:** Completar o ciclo operacional de rituais N1–N5 e compromissos via API `.NET 10` protegida por JWT + RBAC + Outbox.
- **Endpoints Propostos:**
  - `POST /api/v1/reunioes`: abre reunião (`plantaId`, `nivel`, `dataReuniao`, participantes iniciais), retornando `201 Created`.
  - `PUT /api/v1/reunioes/{id}/pilares/{pilarId}`: salva cronometragem (`timerSegundos`) e observação do pilar.
  - `POST /api/v1/reunioes/{id}/encerrar`: aplica invariantes de `Reuniao.Encerrar(...)`, grava síntese, calcula aderência ao tempo esperado e publica `ReuniaoEncerradaEvent` no `outbox_message`.
  - `POST /api/v1/planos-acao` e `PATCH /api/v1/planos-acao/{id}/concluir`: pactuação com dono nominal e prazo fixo (`PlanoAcao.Pactuar`) e atualização de semáforo.
- **Validação:** Testes unitários de aplicação + testes de integração com PostgreSQL verificando persistência, RBAC e geração de eventos na tabela `outbox_message`.

## F09 — Keycloak Realm Pré-Configurado (SAML 2.0 + Google/GitHub)
- **Objetivo:** Subir o `cr-keycloak` já pronto no `docker-compose.yml` sem configuração manual pós-boot.
- **Implementação:**
  - Criar `cr-digital/docker/keycloak/cr-digital-realm.json` com:
    - Realm `cr-digital` (auto-registro habilitado, fluxo OTP/2FA configurável).
    - Client **SAML 2.0** (`cr-digital-api`, ACS URL `http://localhost:5080/api/v1/auth/saml/acs`, mapeamento de atributos `email`, `name`, `nivel_maximo`, `tenant_id`).
    - Identity Providers **Google** e **GitHub** configurados via placeholders de ambiente (`${GOOGLE_CLIENT_ID}`, `${GITHUB_CLIENT_ID}`).
    - Usuários de demonstração (`operador@cr.local` N1, `gerente@cr.local` N3, `diretor@cr.local` N5).
  - Atualizar `cr-digital/docker-compose.yml` montando o JSON e iniciando Keycloak com `start-dev --import-realm`.
- **Validação:** Subir container e verificar endpoint `/.well-known/openid-configuration` e descriptor SAML XML retornando `HTTP 200`.

## F10 — Transcrição de Reuniões Presenciais + Síntese Assistida
- **Viabilidade:** **Totalmente viável**, inclusive 100% *on-premise* em Docker (sem envio de áudio industrial sensível para nuvem externa, caso desejado).
- **Arquitetura Proposta:**
  1. **Captação (Frontend React):** Uso da API `MediaRecorder` / `getUserMedia` no navegador da sala de reunião (microfone omnidirecional de mesa), enviando segmentos de áudio (`audio/webm` ou `wav` a cada 15–30s) ou arquivo final ao encerrar o ritual.
  2. **Serviço de Transcrição em Docker (`whisper`):** Container `faster-whisper` (ou `whisper.cpp` / OpenAI Whisper API) consumindo jobs via **RabbitMQ** disparados pela API `.NET 10` (upload salvo em volume/object storage MinIO).
  3. **Diarização & Vínculo por Pilar:** Identificação de trechos por timestamp cruzada com o cronômetro de cada pilar (`Segurança`, `Qualidade`, etc.).
  4. **Síntese Automática:** O texto transcrito pré-preenche o campo `resumo_texto` da reunião e sugere rascunhos de **PIAPs** e **Planos de Ação** para revisão humana do facilitador antes de salvar.
- **Privacidade & UX:** Indicador visual permanente de "Gravação Ativa" na tela, consentimento explícito ao iniciar a gravação e armazenamento criptografado.

## F11 — Testes E2E com Playwright no Frontend
- **Objetivo:** Validar fluxos reais ponta a ponta no navegador (Chromium/Firefox) contra a API `.NET 10` e `cr-postgres`.
- **Cenários Críticos:**
  - Seleção de planta (`PL-01` → `PL-05`) e atualização dos 4 KPIs e semáforos acessíveis.
  - Paginação de reuniões (`Próxima` / `Anterior`) e filtro por nível (`N1..N5`).
  - Operação do cronômetro de pilar (`Iniciar`, `Pausar`, `Zerar`) e verificação de acessibilidade via `@axe-core/playwright` (contraste, `aria-label`, navegação por `Tab`).
  - Fluxo de Login SSO/2FA no modal e persistência da sessão após reload.
- **Integração DevOps:** Adicionar job `e2e` no `.github/workflows/ci.yml`.

## F12 — Tempo Real (SignalR), Resiliência (Idempotency + Rate Limit) e Audit Log Imutável
- **SignalR (`CrDigital.Api/Hubs/ReuniaoHub.cs`):** Grupos por `reuniao:{id}` e `planta:{id}` sincronizando cronômetro de pilares, presença e novos PIAPs ao vivo entre o telão da sala e tablets.
- **Idempotency-Key & Rate Limiting:** Middleware de `Idempotency-Key` apoiado no Redis (TTL 24h) para comandos `POST`/`PUT`/`PATCH` + `AspNetCoreRateLimit` / `System.Threading.RateLimiting` particionado por `tenant_id`.
- **Audit Log Imutável (`audit_log`):** Tabela append-only (sem `UPDATE`/`DELETE` para o usuário da API) registrando `actor_id`, `tenant_id`, `entidade`, `acao`, `antes_json`, `depois_json`, `ip` e `timestamp` em overrides de KPI, metas e escalonamentos.

## F13 — Observabilidade (OpenTelemetry + Prometheus + Grafana) e Particionamento PostgreSQL
- **Observabilidade:** Instrumentação `OpenTelemetry` na API e no Worker exportando métricas (latência SQL, cache Redis, fila Outbox) para **Prometheus** + dashboards pré-configurados no **Grafana** no `docker-compose.yml`.
- **Particionamento Temporal no PostgreSQL:** Migração de `indicador_valor`, `reuniao` e `dashboard_snapshot` para tabelas particionadas (`PARTITION BY RANGE (data_reuniao / periodo)`) com partições anuais/mensais para manter performance constante em escala multi-ano.

## F14 — Conectores Teams / Google Meet e Tradução Multilíngue
- **Preparação para Teams & Meet (Ports & Adapters):**
  - Interface `IMeetingIntegrationProvider` (`TeamsProvider`, `GoogleMeetProvider`) + tabela `reuniao_integracao` (`provider`, `external_meeting_id`, `join_url`, `transcript_status`).
  - Webhook seguro (`/api/v1/integrations/{provider}/webhook`) para receber notificações de encerramento e importar transcrições externas para o `reuniao_id` correspondente.
- **Tradução Multilíngue (N4/N5 Global):**
  - Suporte a idioma preferido por usuário/tenant (`pt-BR`, `en-US`, `es-ES`).
  - O `CrDigital.Worker` traduz de forma assíncrona a transcrição, a síntese da reunião e os PIAPs escalonados (`N4→N5`), armazenando versões traduzidas por idioma para diretoria corporativa global.
