using System.Text.Json;
using CrDigital.Application.Abstractions;
using CrDigital.Application.Contracts;
using Microsoft.Extensions.Logging;
using StackExchange.Redis;

namespace CrDigital.Infrastructure.Persistence;

/// <summary>
/// Decorator Read-Through sobre ICrDigitalReadRepository usando Redis.
/// Em caso de indisponibilidade do Redis, degrada graciosamente para consulta direta no PostgreSQL.
/// </summary>
public sealed class CachedCrDigitalReadRepository(
    ICrDigitalReadRepository inner,
    IConnectionMultiplexer? redis,
    ILogger<CachedCrDigitalReadRepository> logger) : ICrDigitalReadRepository
{
    private static readonly TimeSpan DashboardTtl = TimeSpan.FromSeconds(30);

    public Task<bool> VerificarBancoAsync(CancellationToken ct) => inner.VerificarBancoAsync(ct);

    public Task<ListaReunioesResponse> ListarReunioesAsync(int? plantaId, string? nivel, PagedQuery paginacao, CancellationToken ct)
        => inner.ListarReunioesAsync(plantaId, nivel, paginacao, ct);

    public async Task<DashboardPlantaResponse?> ObterDashboardPlantaAsync(int plantaId, int dias, CancellationToken ct)
    {
        if (redis is not { IsConnected: true })
            return await inner.ObterDashboardPlantaAsync(plantaId, dias, ct);

        var key = $"cr:dashboard:{plantaId}:{dias}";
        try
        {
            var db = redis.GetDatabase();
            var cached = await db.StringGetAsync(key);
            if (cached.HasValue)
            {
                return JsonSerializer.Deserialize<DashboardPlantaResponse>(cached.ToString());
            }

            var fresh = await inner.ObterDashboardPlantaAsync(plantaId, dias, ct);
            if (fresh is not null)
            {
                await db.StringSetAsync(key, JsonSerializer.Serialize(fresh), DashboardTtl);
            }
            return fresh;
        }
        catch (Exception ex)
        {
            logger.LogWarning(ex, "Falha no cache Redis; seguindo com leitura direta no PostgreSQL.");
            return await inner.ObterDashboardPlantaAsync(plantaId, dias, ct);
        }
    }

    public Task<ListaPiapsResponse> ListarPiapsAsync(string? status, bool? apenasTop3, PagedQuery paginacao, CancellationToken ct)
        => inner.ListarPiapsAsync(status, apenasTop3, paginacao, ct);

    public Task<ListaEscalonamentosResponse> ListarEscalonamentosAsync(string? nivelOrigem, string? nivelDestino, PagedQuery paginacao, CancellationToken ct)
        => inner.ListarEscalonamentosAsync(nivelOrigem, nivelDestino, paginacao, ct);

    public Task<ReuniaoResumoResponse?> ObterResumoReuniaoAsync(long reuniaoId, CancellationToken ct)
        => inner.ObterResumoReuniaoAsync(reuniaoId, ct);
}
