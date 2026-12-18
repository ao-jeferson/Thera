# CR Digital — Guia Técnico Detalhado

## 1. Arquitetura e Padrões (.NET 10 LTS)
A solução segue **Clean Architecture + DDD + SOLID + CQRS leve**:

- **`CrDigital.Domain`:** `AggregateRoot`, `IDomainEvent`, `DomainException`, Value Objects (`NivelHierarquico`, `CalculadoraIndicador`) e Agregados (`Reuniao`, `Piap`, `IndicadorValor`, `PlanoAcao`).
- **`CrDigital.Application`:** Contratos fortemente tipados (`CrDigitalContracts.cs`, `CommandRequests.cs`, `CommandResponses.cs`), validadores (`FluentValidation`) e abstrações (`ICrDigitalReadRepository`, `ICrDigitalWriteRepository`, `IAuditOutboxWriter`, `IAuthService`, `IMeetingIntegrationProvider`, `ITranslationService`).
- **`CrDigital.Infrastructure`:**
  - **Leitura:** Dapper + `NpgsqlDataSource` (connection pooling), `LATERAL` joins, `ANY(@Ids)`, `QueryMultipleAsync`, paginação (`page`, `pageSize`, `has_more`) e **Decorator Redis Read-Through** (`CachedCrDigitalReadRepository`).
  - **Escrita:** Transações ACID + `PostgresAuditOutboxWriter` gravando `audit_log` (imutável) e `outbox_message` na mesma transação.
  - **Segurança:** JWT + Refresh Token rotacionável, PBKDF2-SHA256, 2FA TOTP (`Otp.NET`), SSO JIT Provisioning e isolamento por `tenant_id`.
- **`CrDigital.Api`:** Controllers por Bounded Context (`HealthController`, `ReunioesController`, `IndicadoresController`, `OcorrenciasController`, `AuthController`, `IntegrationsController`), SignalR (`ReuniaoHub`), `GlobalExceptionHandler` (`IExceptionHandler`), `TenantResolutionMiddleware`, `IdempotencyMiddleware` e Rate Limiting por tenant.
- **`CrDigital.Worker`:** `OutboxProcessorWorker` com `FOR UPDATE SKIP LOCKED`.

## 2. Banco de Dados PostgreSQL 16
- **44+ índices** no schema `public`, FKs explícitas (incluindo auto-referência `escalonamento.campo_escalonado_id`), `CHECK` constraints `N1..N5` e dicionário de dados (`COMMENT ON TABLE / COLUMN`).
- **Particionamento Temporal:** `indicador_valor_historico` particionada via `PARTITION BY RANGE (periodo)`.

## 3. Frontend React + TypeScript
- **Estado & Layout:** `Zustand` (sessão, planta, tema escuro, cronômetro) + `TanStack Query`; layout Material sem bordas, cantos 90°, sombras em camadas, header/footer fixos e guarda de saída em salas/sessão ativa.
- **Acessibilidade (WCAG 2.1 AA):** `SemaforoBadge` (cor + ícone + texto), tendência com semáforo, `aria-live`, *skip link*, tema escuro `#000000`, alvos `>= 42px` e `prefers-reduced-motion`.

## 4. Testes Automatizados
- `CrDigital.UnitTests` (21 testes): invariantes DDD.
- `CrDigital.RegressionTests` (5 testes): contratos JSON e contagem SQL (`<= 2`).
- `CrDigital.IntegrationTests` (2 testes): Auth/2FA, RBAC `N1..N4`, Outbox, Teams, Transcrição/Tradução e Idempotência.
- `Vitest` (2 testes) + `Playwright E2E` + `@axe-core/playwright` (1 fluxo completo com 0 violações WCAG).
