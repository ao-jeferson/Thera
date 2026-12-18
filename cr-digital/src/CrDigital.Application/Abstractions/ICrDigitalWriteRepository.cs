namespace CrDigital.Application.Abstractions;

public sealed record RegistrarPiapCommand(
    int PlantaId,
    long ReuniaoId,
    int CriadoPorId,
    string Problema,
    string Impacto,
    string AcaoImediata,
    bool Top3,
    bool GoAndSee,
    bool SuporteSolicitado);

public sealed record EscalonarPiapCommand(
    long PiapId,
    string NivelOrigem,
    string NivelDestino,
    string Motivo);

public sealed record AplicarOverrideKpiCommand(
    long IndicadorValorId,
    double NovoValor,
    string Justificativa);

public sealed record AbrirReuniaoCommand(
    int PlantaId,
    string Nivel,
    DateOnly DataReuniao,
    int[]? ParticipantesIds = null);

public sealed record RegistrarTempoPilarCommand(
    long ReuniaoId,
    int PilarId,
    int TimerSegundos,
    string? Observacao);

public sealed record EncerrarReuniaoCommand(
    long ReuniaoId,
    string ResumoTexto);

public sealed record PactuarPlanoAcaoCommand(
    long ReuniaoId,
    int PlantaId,
    int DonoId,
    string Descricao,
    DateOnly Prazo);

public sealed record RegistrarTranscricaoCommand(
    long ReuniaoId,
    string IdiomaOrigem,
    string TextoOriginal,
    string[]? IdiomasDestino = null);

public sealed record TranscricaoResultadoDto(
    long Id,
    long ReuniaoId,
    string IdiomaOrigem,
    string TextoOriginal,
    IReadOnlyDictionary<string, string> Traducoes,
    string SinteseSugerida);

public interface ICrDigitalWriteRepository
{
    Task<long> RegistrarPiapAsync(Guid tenantId, string actorId, RegistrarPiapCommand cmd, CancellationToken ct);
    Task<long> EscalonarPiapAsync(Guid tenantId, string actorId, EscalonarPiapCommand cmd, CancellationToken ct);
    Task AplicarOverrideKpiAsync(Guid tenantId, string actorId, AplicarOverrideKpiCommand cmd, CancellationToken ct);
    Task<long> AbrirReuniaoAsync(Guid tenantId, string actorId, AbrirReuniaoCommand cmd, CancellationToken ct);
    Task RegistrarTempoPilarAsync(Guid tenantId, RegistrarTempoPilarCommand cmd, CancellationToken ct);
    Task<string> EncerrarReuniaoAsync(Guid tenantId, string actorId, EncerrarReuniaoCommand cmd, CancellationToken ct);
    Task<long> PactuarPlanoAcaoAsync(Guid tenantId, string actorId, PactuarPlanoAcaoCommand cmd, CancellationToken ct);
    Task ConcluirPlanoAcaoAsync(Guid tenantId, string actorId, long planoAcaoId, CancellationToken ct);
    Task<TranscricaoResultadoDto> SalvarTranscricaoAsync(Guid tenantId, RegistrarTranscricaoCommand cmd, CancellationToken ct);
}
