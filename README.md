# CR Digital — Modernização de Rotinas Industriais (N1–N5)

Plataforma para gestão de rituais operacionais **N1–N5**, controle de presença, cronometragem por pilar, monitoramento de KPIs (**Delay, Speed Loss, Waste e OEE**), anomalias (**PIAPS**), escalonamento hierárquico e planos de ação.

- **Aplicação Pública (Caronte):** [https://cr-digital.cerbero.top](https://cr-digital.cerbero.top)
- **CI/CD (GitHub Actions):** [`.github/workflows/ci-cd.yml`](./.github/workflows/ci-cd.yml)
- **Documentação da Solução:** [`cr-digital/README.md`](./cr-digital/README.md)

> **Nota:** Todos os dados do repositório são sintéticos e gerados para avaliação técnica.

---

## Resumo do Desafio & Ambiente Inicial

- **Estrutura & Banco:** O repositório traz o ambiente inicial com PostgreSQL 16 (`docker-compose.yml` / `sql/schema.sql`), gerador de massa de dados (`scripts/gerar-dados.js`, `scripts/carga.sh` / `.ps1`), especificação em `docs/use-cases.md` e a implementação de referência `.NET 8` em `legado/` (porta `3300`).
- **Contratos Base:** Endpoints de leitura (`/health`, `/api/reunioes`, `/api/dashboard/:plantaId`, `/api/piaps`, `/api/escalonamentos`, `/api/reunioes/:id/resumo`) mantidos e evoluídos na nova solução.
- **Objetivo Técnico:** Substituir o legado com foco em **.NET 10 LTS**, **React + TypeScript**, consultas SQL otimizadas e escaláveis, testes automatizados e documentação arquitetural (`DECISOES.md`).

---

## Comparativo: Legado (`legado/`) vs. Nova Solução (`cr-digital/`)

| Dimensão | Legado (`legado/`) | Nova Solução (`cr-digital/`) |
| :--- | :--- | :--- |
| **Runtime & Arquitetura** | `.NET 8`, `HttpListener` manual, classes acopladas e estado global estático | **`.NET 10 LTS`**, Clean Architecture + DDD + SOLID + CQRS leve + Worker Outbox |
| **Consultas SQL & Conexões** | `Pooling=false`, concatenação SQL, explosão N+1 (**20–96 queries/req**) | `NpgsqlDataSource` (Pool 5–50), Dapper parametrizado + CTEs (**1–2 queries/req**) + Cache Redis |
| **Latência & Carga Medida** | `150–671 ms` por requisição | **`15–53 ms`** por requisição · **`558,6 req/s`** (50 VUs contínuos, 0 erros) |
| **Banco de Dados** | Sem índices secundários e sem FK auto-referenciada em `escalonamento` | **44+ índices**, FKs/constraints, `audit_log` imutável, dicionário (`COMMENT ON`) e **particionamento `RANGE`** |
| **Segurança & Multi-Tenant** | Sem autenticação, sem controle de acesso e sem isolamento | **SSO (Google OAuth/OIDC, GitHub OAuth e SAML)**, **JWT + Refresh Token**, **2FA (TOTP / E-mail)**, **RBAC `N1..N5`** e **Multi-Tenant** |
| **Tempo Real & Integrações** | Apenas `GET` síncrono | **SignalR** (cronômetro/ata ao vivo), **RabbitMQ**, `Idempotency-Key`, Rate Limit, conectores **Teams/Meet** e **Transcrição + Tradução (EN-US / ES-ES)** |
| **Frontend & UX** | Inexistente | **React + TypeScript** multi-tela (Dashboard, Rituais, War Room, PIAPs, Guia), Tema Escuro `#000000` (90° sem bordas), Recharts, relatórios `.md`/CSV/PDF e **WCAG 2.1 AA** |
| **Observabilidade & Testes** | Logs em memória; sem suíte de testes | **Swagger** (`/swagger`), **OpenTelemetry (`/metrics`) + Prometheus + Grafana**, **21** Unit + **5** Regressão + **2** Integração + **Vitest** + **Playwright E2E/Axe** |

---

## Demonstração (Vídeo E2E & Telas)

- **Vídeo da Jornada Completa (Playwright E2E + Axe WCAG 2.1 AA):** [`cr-digital/docs/videos/e2e-cr-digital.webm`](./cr-digital/docs/videos/e2e-cr-digital.webm) *(cadastro, 2FA E-mail, validação Google/GitHub SSO, troca de plantas, War Room multi-participante, tradução EN-US/ES-ES para diretores, PIAPs, Tema Escuro e retorno ao Dashboard)*

### Home — Painel Executivo (KPIs, Tendência e Mapa de Atenção)
![Dashboard Executivo](./docs/screenshots/01-dashboard.png)

### Rituais de Rotina (N1–N5)
![Rituais de Rotina](./docs/screenshots/02-rituais.png)

### Sala de Reunião (War Room: Pilares, Presença, Ata e Transcrição EN/ES)
![Sala de Reunião](./docs/screenshots/03-sala-reuniao.png)

### Anomalias Operacionais (PIAPS: Métricas, Filtros e Exportações)
![Anomalias Operacionais PIAPS](./docs/screenshots/04-piaps.png)

### Acesso Integrado (SSO SAML/Google/GitHub, Criar Conta e 2FA)
![Acesso SSO e 2FA](./docs/screenshots/05-auth-sso.png)
