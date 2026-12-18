using CrDigital.Application.Abstractions;

namespace CrDigital.Infrastructure.Integrations;

public sealed class TeamsMeetingProvider : IMeetingIntegrationProvider
{
    public string ProviderName => "TEAMS";

    public Task<ExternalMeetingInfo> CriarOuVincularSalaAsync(long reuniaoId, string titulo, CancellationToken ct)
    {
        var extId = $"teams-{reuniaoId}-{Guid.NewGuid():N}";
        return Task.FromResult(new ExternalMeetingInfo(
            ProviderName,
            extId,
            $"https://teams.microsoft.com/l/meetup-join/{extId}"));
    }

    public Task<string?> ExtrairTranscricaoAsync(MeetingWebhookPayload payload, CancellationToken ct)
        => Task.FromResult(payload.TranscriptText);
}

public sealed class GoogleMeetProvider : IMeetingIntegrationProvider
{
    public string ProviderName => "GOOGLE_MEET";

    public Task<ExternalMeetingInfo> CriarOuVincularSalaAsync(long reuniaoId, string titulo, CancellationToken ct)
    {
        var code = $"{reuniaoId:D3}-crdg-{Guid.NewGuid().ToString("N")[..4]}";
        return Task.FromResult(new ExternalMeetingInfo(
            ProviderName,
            code,
            $"https://meet.google.com/{code}"));
    }

    public Task<string?> ExtrairTranscricaoAsync(MeetingWebhookPayload payload, CancellationToken ct)
        => Task.FromResult(payload.TranscriptText);
}

public sealed class TranslationService : ITranslationService
{
    public Task<string> TraduzirAsync(string texto, string idiomaOrigem, string idiomaDestino, CancellationToken ct)
    {
        if (string.Equals(idiomaOrigem, idiomaDestino, StringComparison.OrdinalIgnoreCase))
            return Task.FromResult(texto);

        // Adaptador pronto para plugar Azure Translator / DeepL / LLM local;
        // em modo offline/dev retorna marcação estruturada preservando o texto original.
        return Task.FromResult($"[{idiomaDestino}] {texto}");
    }

    public string GerarSinteseSugerida(string textoTranscrito)
    {
        var limpo = textoTranscrito.Trim();
        return limpo.Length <= 220 ? limpo : $"{limpo[..217]}...";
    }
}
