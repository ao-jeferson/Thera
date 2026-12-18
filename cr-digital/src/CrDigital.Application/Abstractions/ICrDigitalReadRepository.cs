using CrDigital.Application.Contracts;

namespace CrDigital.Application.Abstractions;

public interface ICrDigitalReadRepository
{
    Task<bool> VerificarBancoAsync(CancellationToken ct);

    Task<ListaReunioesResponse> ListarReunioesAsync(
        int? plantaId,
        string? nivel,
        PagedQuery paginacao,
        CancellationToken ct);

    Task<DashboardPlantaResponse?> ObterDashboardPlantaAsync(
        int plantaId,
        int dias,
        CancellationToken ct);

    Task<ListaPiapsResponse> ListarPiapsAsync(
        string? status,
        bool? apenasTop3,
        PagedQuery paginacao,
        CancellationToken ct);

    Task<ListaEscalonamentosResponse> ListarEscalonamentosAsync(
        string? nivelOrigem,
        string? nivelDestino,
        PagedQuery paginacao,
        CancellationToken ct);

    Task<ReuniaoResumoResponse?> ObterResumoReuniaoAsync(
        long reuniaoId,
        CancellationToken ct);
}
