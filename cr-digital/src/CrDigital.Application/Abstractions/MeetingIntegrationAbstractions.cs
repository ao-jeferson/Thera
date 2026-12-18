namespace CrDigital.Application.Abstractions;

public sealed record ExternalMeetingInfo(
    string Provider,
    string ExternalMeetingId,
    string JoinUrl);

public sealed record MeetingWebhookPayload(
    long ReuniaoId,
    string ExternalMeetingId,
    string? TranscriptText,
    string? IdiomaOrigem);

public interface IMeetingIntegrationProvider
{
    string ProviderName { get; }
    Task<ExternalMeetingInfo> CriarOuVincularSalaAsync(long reuniaoId, string titulo, CancellationToken ct);
    Task<string?> ExtrairTranscricaoAsync(MeetingWebhookPayload payload, CancellationToken ct);
}

public interface ITranslationService
{
    Task<string> TraduzirAsync(string texto, string idiomaOrigem, string idiomaDestino, CancellationToken ct);
    string GerarSinteseSugerida(string textoTranscrito);
}
