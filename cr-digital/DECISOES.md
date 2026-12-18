# Decisões Arquiteturais — CR Digital (.NET 10 + React + PostgreSQL)

## 1. Arquitetura, DDD, SOLID e CQRS Leve
- **Separação em camadas (`CrDigital.Domain`, `CrDigital.Application`, `CrDigital.Infrastructure`, `CrDigital.Api`, `CrDigital.Worker`):**
  - `Domain` concentra invariantes de negócio sem dependências externas (`NivelHierarquico`, `CalculadoraIndicador`, `Reuniao`, `Piap`, `IndicadorValor`, `PlanoAcao`).
  - **Leitura vs. Escrita:** consultas utilizam **Dapper + SQL parametrizado** (CTEs, `LATERAL`, `ANY(@Ids)`, `QueryMultipleAsync`) com paginação (`page`, `pageSize`, `has_more`); comandos transacionais gravam no PostgreSQL e publicam eventos na mesma transação ACID via **Outbox Pattern** (`outbox_message`), consumidos pelo `CrDigital.Worker` com `FOR UPDATE SKIP LOCKED`.

## 2. Banco de Dados, Normalização e Dicionário de Dados
- **PostgreSQL 16** com pool de conexões nativo (`NpgsqlDataSource`, `Pooling=true`, `Min=5`, `Max=50`).
- **Normalização e Integridade:**
  - `indicador.maior_melhor` explícito (`OEE = true`; `Delay`, `Speed Loss`, `Waste = false`).
  - `escalonamento.campo_escalonado_id` com FK auto-referenciada para rastreabilidade `N1→N5`.
  - `CHECK` constraints de níveis (`N1..N5`) e `tenant_id` em `planta` para isolamento multi-tenant.
  - **44 índices** no schema `public` eliminando *sequential scans* em tabelas de 64k–120k linhas.
  - **Dicionário de Dados no Banco:** `COMMENT ON TABLE` em todas as 19 tabelas e `COMMENT ON COLUMN` nas colunas críticas (`03-dicionario-dados-comentarios.sql`).

## 3. Queries em Código vs. Stored Procedures
- Optou-se por **SQL parametrizado em código (Dapper)** em vez de `functions/procedures` PL/pgSQL para consultas de leitura, pois facilita paginação dinâmica, versionamento junto ao código da aplicação, testes automatizados e análise de planos (`EXPLAIN ANALYZE`) sem acoplar regras de domínio ao SGBD.

## 4. Segurança, SSO (SAML / Google / GitHub), JWT, 2FA e Multi-Tenancy
- **Keycloak** (orquestrado em `docker-compose.yml`) atua como *Identity Broker* unificando SAML 2.0 corporativo, Google, GitHub e auto-registro.
- **API `.NET 10`:** realiza **JIT Provisioning** (`usuario` + `usuario_acesso`), suporta **2FA TOTP (RFC 6238)** via `Otp.NET`, emite **JWT Access Token** (com claims `tenant_id`, `nivel_maximo`, `planta_ids`) e **Refresh Token** rotacionável, aplicando políticas RBAC por nível (`NivelMinimoN3`, `NivelMinimoN4`).

## 5. Frontend React (Componentização, Estado, UX e Acessibilidade)
- **Componentização:** primitivas de UI (`components/ui/`) e módulos por domínio (`features/{auth,dashboard,reunioes,piaps}`).
- **Estado:** `TanStack Query` (cache, invalidação e paginação) + `Zustand` (sessão JWT, planta ativa, modo alto contraste e cronômetro de pilares).
- **Acessibilidade (WCAG 2.1 AA):** `SemaforoBadge` combina cor + ícone + rótulo textual (daltonismo), *skip link*, `aria-live` no cronômetro, `role="dialog"`/`aria-modal` no login, alvos de clique `>= 44px`, modo Alto Contraste e `prefers-reduced-motion`.

## 6. Resultados Medidos (Testes & Performance)
- **Testes:** `21/21` Unitários (`CrDigital.UnitTests`), `5/5` Regressão (`CrDigital.RegressionTests`), `1/1` Integração (`CrDigital.IntegrationTests`), `2/2` Frontend (`Vitest`).
- **Redução de SQL:** de `20–96` queries/requisição para **`1–2` queries/requisição**; latência de `150–671 ms` para **`15–53 ms`**.
