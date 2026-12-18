using System.Data;

namespace CrDigital.Application.Abstractions;

public interface IAuditOutboxWriter
{
    Task RegistrarAuditAsync(
        IDbConnection conn,
        IDbTransaction tx,
        Guid tenantId,
        string actorId,
        string entidade,
        string entidadeId,
        string acao,
        object? antes,
        object? depois,
        CancellationToken ct);

    Task PublicarOutboxAsync(
        IDbConnection conn,
        IDbTransaction tx,
        string type,
        object payload,
        CancellationToken ct);
}
