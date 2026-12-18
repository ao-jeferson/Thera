using System.Data;
using System.Text.Json;
using CrDigital.Application.Abstractions;
using Dapper;

namespace CrDigital.Infrastructure.Persistence;

public sealed class PostgresAuditOutboxWriter : IAuditOutboxWriter
{
    public async Task RegistrarAuditAsync(
        IDbConnection conn,
        IDbTransaction tx,
        Guid tenantId,
        string actorId,
        string entidade,
        string entidadeId,
        string acao,
        object? antes,
        object? depois,
        CancellationToken ct)
    {
        await conn.ExecuteAsync(new CommandDefinition("""
            INSERT INTO audit_log (tenant_id, actor_id, entidade, entidade_id, acao, antes_json, depois_json)
            VALUES (@TenantId, @ActorId, @Entidade, @EntidadeId, @Acao, @Antes::jsonb, @Depois::jsonb);
            """,
            new
            {
                TenantId = tenantId,
                ActorId = actorId,
                Entidade = entidade,
                EntidadeId = entidadeId,
                Acao = acao,
                Antes = antes is null ? null : JsonSerializer.Serialize(antes),
                Depois = depois is null ? null : JsonSerializer.Serialize(depois)
            }, tx, cancellationToken: ct));
    }

    public async Task PublicarOutboxAsync(
        IDbConnection conn,
        IDbTransaction tx,
        string type,
        object payload,
        CancellationToken ct)
    {
        await conn.ExecuteAsync(new CommandDefinition("""
            INSERT INTO outbox_message (id, type, payload, occurred_at)
            VALUES (@Id, @Type, @Payload::jsonb, NOW());
            """,
            new { Id = Guid.NewGuid(), Type = type, Payload = JsonSerializer.Serialize(payload) },
            tx, cancellationToken: ct));
    }
}
