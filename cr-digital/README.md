# CR Digital — Gestão de Rotinas Industriais (N1–N5)

Plataforma corporativa multi-tenant para condução de rituais operacionais **N1–N5**, monitoramento em tempo real dos 4 KPIs industriais (**Delay, Speed Loss, Waste e OEE**), gestão de anomalias (**PIAPS**), escalonamento hierárquico rastreável e planos de ação.

## Principais Capacidades
- **Backend (.NET 10 LTS):** Clean Architecture + DDD + CQRS leve (Dapper sem N+1 + Redis Read-Through + Outbox Pattern com RabbitMQ), SignalR em tempo real, Swagger (`/swagger`), métricas OpenTelemetry (`/metrics`), `Idempotency-Key`, Rate Limiting por tenant e `audit_log` imutável.
- **Segurança & Multi-Tenancy:** SSO integrado (**Google OAuth/OIDC**, **GitHub OAuth** e **SAML**), JWT + Refresh Token rotacionável, 2FA (TOTP ou E-mail OTP) e RBAC (`N1..N5`). Para habilitar login real com **Google** ou **GitHub**, configure as credenciais nos arquivos `.env` (veja [`.env.example`](./.env.example) e [`frontend/.env.example`](./frontend/.env.example)); sem credenciais, a tela exibe um aviso de provedor não configurado e mantém o **Acesso Local** e **SAML** disponíveis.
- **Frontend (React + TypeScript):** Dashboard executivo com gráficos de tendência (Recharts), Mapa de Atenção, exportação CSV, Sala de Reunião ao vivo (SignalR, presença/contatos, ata), **transcrição em reuniões presenciais e chat de voz/videochamada** (com tradução multilíngue e integração Teams/Meet) e acessibilidade **WCAG 2.1 AA**.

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

## Capacidade & Escalabilidade
- **Benchmark local medido (50 VUs contínuos / 10s):** **558,6 req/s** (`5.611` requisições **100% HTTP 200**, P50 `65,4 ms`, P95 `199,7 ms`, 0 erros).
- **1 instância (Docker):** atende confortavelmente **centenas a ~1.500–2.000 usuários ativos** em rituais fabris (telões N1–N5 + tablets), ajustando `RATE_LIMIT_PER_MIN` para tenants grandes.
- **Escala horizontal:** arquitetura *stateless* (JWT + Redis + Outbox/RabbitMQ + PostgreSQL particionado), pronta para **dezenas de milhares de usuários simultâneos** atrás de um Load Balancer.

### Infraestrutura Recomendada (~1.000 Usuários Ativos)
| Componente | Especificação Sugerida | Observação |
| :--- | :--- | :--- |
| **API `.NET 10`** | 2 réplicas (`2 vCPU / 2 GB RAM` cada) | Load Balancer + SignalR Redis Backplane |
| **Worker `.NET 10`** | 1–2 instâncias (`1 vCPU / 1 GB RAM`) | Outbox, notificações RabbitMQ e tradução |
| **PostgreSQL 16** | `4 vCPU / 8 GB RAM`, SSD NVMe (`50+ GB`) | `max_connections = 150`, índices e particionamento |
| **Redis 7** | `1 vCPU / 1 GB RAM` | Cache de dashboard (`30s`) + backplane SignalR |
| **RabbitMQ + Keycloak** | `2 vCPU / 2–3 GB RAM` (total) | Mensageria e SSO (SAML/Google/GitHub) |
| **Frontend (Nginx/CDN)** | `1 vCPU / 512 MB RAM` | Build estático Vite servido com Gzip/Brotli |
| **Whisper (Opcional IA)** | `4–8 vCPU / 8–16 GB RAM` (ou 1 GPU T4) | Transcrição presencial / chat de voz *on-premise* |

## Testes Automatizados e Carga

```bash
dotnet test CrDigital.slnx                                # Unit (21), Regression (5), Integration (2)
cd frontend && npx vitest run && npx playwright test      # Vitest (2) + E2E & WCAG Axe (1)
node scripts/teste-carga.mjs                              # Teste de carga concorrente (50 VUs)
```
