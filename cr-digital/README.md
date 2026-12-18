# CR Digital — Gestão de Rotinas Industriais (N1–N5)

Plataforma corporativa multi-tenant para condução de rituais operacionais **N1–N5**, monitoramento em tempo real dos 4 KPIs industriais (**Delay, Speed Loss, Waste e OEE**), gestão de anomalias (**PIAPS**), escalonamento hierárquico rastreável e planos de ação.

## Principais Capacidades
- **Backend (.NET 10 LTS):** Clean Architecture + DDD + CQRS leve (Dapper sem N+1 + Redis Read-Through + Outbox Pattern com RabbitMQ), SignalR em tempo real, Swagger (`/swagger`), métricas OpenTelemetry (`/metrics`), `Idempotency-Key`, Rate Limiting por tenant e `audit_log` imutável.
- **Segurança & Multi-Tenancy:** SSO (SAML 2.0, Google, GitHub via Keycloak), JWT + Refresh Token rotacionável, 2FA (TOTP) e RBAC por nível hierárquico (`N1..N5`).
- **Frontend (React + TypeScript):** Dashboard executivo com gráficos de tendência (Recharts), Mapa de Atenção, exportação CSV, Sala de Reunião ao vivo (SignalR, presença/contatos, ata), transcrição/tradução e acessibilidade **WCAG 2.1 AA**.

## Documentação

| Público / Objetivo | Documento |
| :--- | :--- |
| Negócio, Comercial e Usuários | [NEGOCIO_E_COMERCIAL.md](file:///Users/jao/workspace/Thera/cr-digital/NEGOCIO_E_COMERCIAL.md) |
| Arquitetura e Guia Técnico | [GUIA_TECNICO.md](file:///Users/jao/workspace/Thera/cr-digital/GUIA_TECNICO.md) |
| Subir do Zero (Guia Simples) | [COMO_IMPLEMENTAR_DO_ZERO.md](file:///Users/jao/workspace/Thera/cr-digital/COMO_IMPLEMENTAR_DO_ZERO.md) |
| Decisões Arquiteturais (ADRs) | [DECISOES.md](file:///Users/jao/workspace/Thera/cr-digital/DECISOES.md) |

## Execução Rápida (Docker)

```bash
docker compose up -d --build
./scripts/carregar-dados.sh
```

| Serviço | URL Local |
| :--- | :--- |
| Frontend (React) | `http://localhost:5173` |
| API Swagger | `http://localhost:5080/swagger` |
| Métricas Prometheus | `http://localhost:5080/metrics` e `http://localhost:9090` |
| Grafana / Keycloak / RabbitMQ | `http://localhost:3005` · `http://localhost:8180` · `http://localhost:15672` |

## Testes Automatizados

```bash
dotnet test CrDigital.slnx                                # Unit (21), Regression (5), Integration (2)
cd frontend && npx vitest run && npx playwright test      # Vitest (2) + E2E & WCAG Axe (1)
```
