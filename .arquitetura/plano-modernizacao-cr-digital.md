# Plano de Modernização — Sistema de Rotinas Industriais (CR Digital)

> **Status:** Planejamento concluído | **Ambiente de Dados:** PostgreSQL 16 (`pgr-postgres`) carregado na porta `55433` (`PGR_DB_PORT=55433`).

---

## 1. Análise do Domínio e Regras de Negócio (DDD)

O **CR Digital** gerencia rituais diários e periódicos de excelência operacional em plantas industriais, estruturados em **5 níveis hierárquicos** (`N1` Operação/Turno → `N2` Coordenação de Área → `N3` Gerência de Área → `N4` Gerência da Planta → `N5` Diretoria Corporativa).

### 1.1 Linguagem Ubíqua e Bounded Contexts

| Bounded Context | Responsabilidade Central | Agregados / Entidades Principais | Regras de Negócio Críticas |
| :--- | :--- | :--- | :--- |
| **Rotinas & Governança** | Condução de reuniões N1–N5, presença, cronometragem por pilares e síntese. | `Reuniao` (Root), `ParticipanteReuniao`, `PilarCronometrado`, `Pilar`, `Planta` | Reunião vinculada a planta e nível (`N1..N5`); 6 pilares em ordem estrita (`Segurança`, `Qualidade`, `Entrega`, `Custo`, `Gente`, `Meio Ambiente`); classificação de aderência ao tempo esperado (`NO_PRAZO`, `MUITO_CURTA`, `ACIMA_DO_PREVISTO`, `ESTOURO_CRITICO`). |
| **Indicadores & Telemetria** | Apuração dos 4 KPIs centrais, metas, overrides auditáveis, semáforo e snapshots. | `IndicadorValor` (Root), `DashboardSnapshot`, `MetaIndicador`, `Indicador` | **Direção dos KPIs:** `Delay` (meta 8%), `Speed Loss` (meta 10%) e `Waste` (meta 5%) são *menor é melhor*; `OEE` (meta 85%) é *maior é melhor*. Semáforo (`VERDE`, `AMARELO`, `VERMELHO`) respeita `limite_verde` e `limite_amarelo`. `Override` exige justificativa preservando o valor original. Reprocessamento histórico permitido. |
| **Ocorrências & Escalonamento** | Registro de anomalias (PIAPS), escalonamento N1→N5, planos de ação e comentários. | `Piap` (Root), `Escalonamento`, `PlanoAcao` (Root), `Comentario` | PIAP registra Problema, Impacto e Ação Imediata + flags `top3`, `go_and_see`, `suporte_solicitado`. Escalonamento mantém cadeia rastreável via `campo_escalonado_id` (`N1→N5`). Plano de Ação exige **dono nominal** e **prazo fixo**, com semáforo (`NO_PRAZO`, `EM_ATENCAO`, `EM_ATRASO`). |
| **Identidade & Multi-Tenancy** | SSO SAML 2.0, auto-registro/JIT, MFA/2FA (TOTP) e isolamento por Tenant/Planta. | `Tenant`, `Usuario`, `VinculoPlantaNivel`, `SessaoMfa` | Isolamento lógico por `tenant_id` / `planta_id`; RBAC por nível (`N1..N5`); SAML 2.0 com JIT Provisioning + criação de conta + 2FA TOTP (RFC 6238) e step-up auth para operações críticas (ex.: override de KPI, escalonamento N4→N5). |

---

## 2. Diagnóstico do Legado (`legado/`) — Evidências

O código em `legado/` soma **3.423 linhas** em 4 arquivos (`Program.cs`, `GerenciadorCrDigital.cs`, `MotorIndicadoresLegado.cs`, `ProcessadorOcorrenciasRotina.cs`) e apresenta os seguintes gargalos estruturais:

1. **Conexão e Pool:** `Pooling=false` em `EstadoGlobalCrDigital.ConnectionStringAtual` (`legado/Program.cs#L75-L81`), abrindo e fechando uma conexão TCP/TLS síncrona a cada query SQL.
2. **Explosão N+1:**
   - `GET /api/reunioes`: executa queries individuais por reunião para participantes, PIAPs, planos de ação e pilares.
   - `GET /api/piaps`: executa queries em loop para autor, escalonamentos, comentários e autor de cada comentário.
   - `GET /api/escalonamentos`: executa query de PIAP + até 3 saltos recursivos por escalonamento em loop.
3. **Vulnerabilidade a SQL Injection:** Concatenação direta de strings SQL em todos os 3 módulos (ex.: `"WHERE planta_id = " + plantaId`).
4. **Estado Global Mutável e Concorrência:** Dicionários estáticos compartilhados (`EstadoGlobalCrDigital`, `CacheUltimasConsultas`, `TermometroReuniaoMemoria`) protegidos por `lock (TravaGlobal)`, além de `HttpListener` manual com `Task.Run` bloqueante.
5. **Acoplamento Circular e Duplicação:** `GerenciadorCrDigital`, `MotorIndicadoresLegado` e `ProcessadorOcorrenciasRotina` dependem uns dos outros e duplicam helpers ADO.NET (`ExecutarSqlBruto`, `ConsultarBancoDireto`, `RodarQueryTexto`) e conversores.
6. **Ausência de Índices no Banco (`sql/schema.sql`):** As tabelas de maior volume (`reuniao_pilar` 120k, `reuniao_usuario` 80k, `indicador_valor` 64k, `meta_indicador` 64k, `comentario` 25k, `reuniao` 20k, `plano_acao` 18k, `escalonamento` 13k, `dashboard_snapshot` 12k, `piap` 8k) não possuem índices secundários nas chaves estrangeiras e filtros de consulta.

---

## 3. Arquitetura Alvo (`cr-digital/`)

### 3.1 Stack e Princípios
- **Backend:** `.NET 10 LTS` (C# 14), Clean Architecture + DDD + SOLID + CQRS leve.
- **Persistência Híbrida (CQRS):**
  - **Leitura (Queries):** `Dapper` + SQL parametrizado otimizado (CTEs, `JOIN`s, `WITH RECURSIVE` para cadeia de escalonamento, agregações no PostgreSQL) reduzindo requisições de dezenas/centenas de queries para **1–2 queries**.
  - **Escrita (Commands):** `EF Core 10` (`Npgsql`) com agregados encapsulados, transações explícitas e **Outbox Pattern** para eventos de domínio.
- **Cache & Mensageria (Sistemas Distribuídos):**
  - **Redis:** Cache distribuído para catálogos (`planta`, `pilar`, `indicador`), snapshots de dashboard e sessões/desafios 2FA, com invalidação orientada a eventos.
  - **RabbitMQ + MassTransit (Worker):** Processamento assíncrono para reprocessamento histórico de KPIs, consolidação de `dashboard_snapshot` e notificações de escalonamento N1→N5.
- **Autenticação, Multi-Tenant e Segurança (SSO + JWT + 2FA + RBAC):**
  - **SAML 2.0 (SSO) + JWT:** Integração com IdP (**Keycloak** em Docker) via `Sustainsys.Saml2` / `ITfoxtec.Identity.Saml2`. Após validar a asserção SAML no endpoint ACS (`/api/auth/saml/acs`), o backend realiza **JIT Provisioning** (cria/atualiza conta e vínculo de planta/nível) e emite **JWT Access Token** (curta duração, assinado com RSA/ECDSA) + **Refresh Token** rotacionável armazenado em hash no PostgreSQL/Redis, além de suportar fluxo de **auto-registro**.
  - **Níveis de Acesso (RBAC + Hierarquia N1–N5):** Claims no JWT (`sub`, `tenant_id`, `planta_ids`, `nivel_acesso` `N1..N5`, `roles`, `amr: ["saml","mfa"]`). Políticas de autorização granulares no ASP.NET Core (ex.: apenas `N3+` aprova override de KPI; apenas `N4+` gerencia metas corporativas; `N1` opera turno e abre PIAP).
  - **2FA (MFA):** TOTP (RFC 6238, compatível com Google Authenticator / Authy) + códigos de recuperação (hashed), obrigatório no login (quando habilitado ou em auto-registro) e como *step-up* para overrides e escalonamentos críticos.
  - **Multi-Tenancy:** Resolução de tenant por claim do JWT + header `X-Tenant-Id`, aplicado via `ITenantContext`, Global Query Filters (EF Core) e cláusulas parametrizadas/RLS no PostgreSQL.
- **Frontend (`cr-digital/frontend/`):** `React 19` + `TypeScript` + `Vite`, com **componentização modular** (Design System base em `components/ui/` + componentes de domínio por *feature* em `features/{auth,dashboard,reunioes,piaps,escalonamentos}`) e **gerenciamento de estado** em duas camadas:
  - **Estado de Servidor:** `TanStack Query` (cache, invalidação, paginação, optimistic updates).
  - **Estado de Cliente:** `Zustand` (sessão JWT/2FA, `tenant_id`/planta ativa, estado do cronômetro em tempo real por pilar na condução de reunião).
  - **UX, Experiência do Usuário & Acessibilidade (WCAG 2.1 AA):**
    - **Uso em Chão de Fábrica / Sala de Reunião:** Layout responsivo, modo de alto contraste / tema claro-escuro, tipografia legível à distância (TV/projetor em reuniões N1–N5) e alvos de toque/clique >= 44×44px.
    - **Semáforo Acessível (Daltonismo):** Nunca depender apenas de cor (`Verde`/`Amarelo`/`Vermelho`); combinar cor + ícone distinto + rótulo textual (`NO PRAZO`, `ALERTA`, `CRÍTICO`).
    - **Cronômetro de Pilares (Campo + Timer):** Controles com atalhos de teclado (`Espaço` pausar/retomar, `N` próximo pilar), feedback visual de tempo restante/estouro e `aria-live="polite"` para leitores de tela sem interromper a fala.
    - **Acessibilidade Estrutural:** Navegação completa por teclado (`Tab`, `Esc`, foco visível com `focus-visible`), landmarks semânticos (`<main>`, `<nav>`, `<header>`), `aria-label` em botões de ícone, tabelas com `<th scope="col">`, modais com *focus trap* (ex.: Radix UI / Headless UI), e respeito a `prefers-reduced-motion`.
    - **Feedback e Resiliência:** *Skeleton loaders* no carregamento de KPIs, estados vazios acionáveis, mensagens de erro claras em `aria-live="assertive"`, e validação inline no formulário de PIAPS/2FA/Override.
- **Docker Compose (`cr-digital/docker-compose.yml`):** Orquestração completa dos serviços (`api` .NET 10, `worker` .NET 10, `frontend` React/Nginx, `redis`, `rabbitmq`, `keycloak`) conectada à rede do `pgr-postgres` (PostgreSQL 16).
- **Observabilidade:** `OpenTelemetry` (traces + métricas + logs estruturados JSON), `HealthChecks` (`/health`, `/health/ready`, `/health/live`) e `ProblemDetails` (RFC 9457).

### 3.2 Estrutura de Pastas da Nova Solução (`cr-digital/`)

```text
cr-digital/
├── docker-compose.yml               # Orquestra API, Frontend, Redis, RabbitMQ, Keycloak (+ rede pgr-postgres)
├── CrDigital.slnx
├── src/
│   ├── CrDigital.Domain/            # Entidades, Value Objects, Aggregates, Domain Events, Interfaces
│   ├── CrDigital.Application/       # Commands, Queries, Handlers, DTOs, Validators, Behaviors
│   ├── CrDigital.Infrastructure/    # EF Core 10, Dapper Queries, Redis, RabbitMQ/Outbox, SAML/TOTP
│   ├── CrDigital.Api/               # ASP.NET Core 10 Endpoints, Auth, Middleware, OpenAPI, Health
│   └── CrDigital.Worker/            # Background Workers (reprocessamento KPI, Outbox, notificações)
├── tests/
│   ├── CrDigital.UnitTests/         # Regras de domínio, semáforo, escalonamento, TOTP, validações
│   ├── CrDigital.IntegrationTests/  # Testcontainers (PostgreSQL 16 + Redis) + WebApplicationFactory
│   └── CrDigital.RegressionTests/   # Equivalência de contrato JSON vs legado + benchmark SQL/latência
├── frontend/                        # React + TypeScript + Vite + Vitest + Playwright
├── .github/workflows/ci.yml         # Pipeline DevOps (build, testes, lint, docker build)
└── DECISOES.md                      # Registro de ADRs, trade-offs e benchmarks
```

---

## 4. Pontos de Atenção e Melhorias Não Mencionadas

1. **Índices Aditivos no PostgreSQL:** Criar migration aditiva (sem quebrar o `schema.sql` legado) com índices em:
   - `reuniao(planta_id, nivel, data_reuniao DESC)`
   - `reuniao_usuario(reuniao_id)` e `reuniao_pilar(reuniao_id)`
   - `indicador_valor(planta_id, periodo DESC, indicador_id)` e `(reuniao_id)`
   - `dashboard_snapshot(planta_id, periodo DESC)`
   - `piap(planta_id, status, top3, criado_em DESC)` e `(reuniao_id)`
   - `escalonamento(piap_id, campo_escalonado_id, criado_em DESC)`
   - `comentario(entidade_tipo, entidade_id, criado_em DESC)`
2. **Paginação Segura:** O legado limita resultados com `LIMIT 10..15` fixos. Manter comportamento padrão compatível quando sem parâmetros, mas suportar `?page=&pageSize=` (ou cursor) com limite máximo protegido.
3. **Preservação Estrita de Contratos Legados:** Manter os 6 endpoints `GET` (`/health`, `/api/reunioes`, `/api/dashboard/{plantaId}`, `/api/piaps`, `/api/escalonamentos`, `/api/reunioes/{id}/resumo`) com os mesmos campos JSON (`snake_case` onde o legado usa `snake_case`) para garantir regressão zero, adicionando endpoints `POST`/`PUT`/`PATCH` sob `/api/v1/...` ou versionamento limpo.
4. **Conflito de Porta Local (55432):** No ambiente atual, a porta `55432` estava ocupada por outro container `postgres`. O banco `pgr-postgres` foi inicializado com sucesso na porta `55433` (`PGR_DB_PORT=55433`).

---

## 5. Plano de Execução por Fases

| Fase | ID | Objetivo | Critério de Aceite | Estado |
| :--- | :--- | :--- | :--- | :--- |
| **F01** | `F01-baseline-infra` | Criar solution `.NET 10` em `cr-digital/`, configurar Docker Compose (API, Redis, RabbitMQ, Keycloak), índices SQL e baseline de testes de regressão contra o legado. | `dotnet build` e `docker compose up` sobem sem erro; testes de baseline capturam contratos do legado. | Pendente |
| **F02** | `F02-domain-ddd` | Modelar `CrDigital.Domain` (Aggregates, Value Objects, Domain Events, Regras de Semáforo/KPI/Escalonamento/Timer) + `CrDigital.UnitTests`. | 100% das regras de domínio cobertas por testes unitários passando (`dotnet test`). | Pendente |
| **F03** | `F03-queries-performance` | Implementar `Application` + `Infrastructure` (Dapper queries otimizadas sem N+1, CTEs, `WITH RECURSIVE`, Redis cache) para os 6 endpoints `GET` de consulta. | `CrDigital.RegressionTests` confirma equivalência de contrato JSON e redução drástica de `consultas_sql` (<= 2 por rota) e `tempo_ms`. | Pendente |
| **F04** | `F04-commands-distribuido` | Implementar comandos (`POST/PUT/PATCH`) com EF Core 10, Outbox Pattern, `CrDigital.Worker` (reprocessamento KPI + notificações RabbitMQ) + `CrDigital.IntegrationTests` com Testcontainers. | Testes de integração passam com PostgreSQL 16 + Redis reais em container. | Pendente |
| **F05** | `F05-auth-multitenant` | Implementar Multi-Tenancy (`ITenantContext`, filtros por `planta_id`/`tenant_id`), SSO SAML 2.0 (Keycloak), Auto-Registro/JIT e 2FA TOTP + recuperação. | Fluxo completo SAML + registro + 2FA validado por testes de integração. | Pendente |
| **F06** | `F06-frontend-react` | Construir SPA React + TypeScript (`cr-digital/frontend`) com Login SAML/2FA, Dashboard de KPIs, Condução de Reunião com Cronômetro, Gestão de PIAPS e Trilha de Escalonamento + testes Vitest/Playwright. | `npm run build` e testes passando; integração real com a API `.NET 10`. | Pendente |
| **F07** | `F07-devops-docs` | Configurar CI/CD (`.github/workflows/ci.yml`), finalizar `DECISOES.md`, `README.md` com instruções reproduzíveis e rodar suíte completa (Unidade + Integração + Regressão). | Pipeline validado localmente, todos os testes verdes e documentação completa. | Pendente |

---

## Comando de Passagem para Execução

> **Para iniciar a implementação:**
> `Execute a fase F01 do plano em .arquitetura/plano-modernizacao-cr-digital.md. Crie a solution .NET 10 em cr-digital/, configure os projetos, o docker-compose e os índices aditivos, valide o build e pare ao concluir F01 (ou siga continuamente conforme autorizado).`
