using CrDigital.Application.Abstractions;
using CrDigital.Application.Contracts;
using Dapper;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Npgsql;

namespace CrDigital.Api.Controllers;

[ApiController]
[Route("api/v1/integrations")]
public sealed class IntegrationsController(
    IEnumerable<IMeetingIntegrationProvider> providers,
    ICrDigitalWriteRepository writeRepository,
    ITenantContext tenantContext,
    NpgsqlDataSource dataSource) : ControllerBase
{
    [HttpPost("{provider}/vincular")]
    [Authorize]
    public async Task<IActionResult> VincularSala(
        string provider, [FromBody] VincularSalaRequest req, CancellationToken ct)
    {
        var adapter = providers.FirstOrDefault(p =>
            string.Equals(p.ProviderName, provider.Trim(), StringComparison.OrdinalIgnoreCase));
        if (adapter is null)
            return BadRequest(new ApiErrorResponse($"Provedor '{provider}' não suportado. Use TEAMS ou GOOGLE_MEET."));

        var info = await adapter.CriarOuVincularSalaAsync(req.ReuniaoId, req.Titulo, ct);

        await using var conn = await dataSource.OpenConnectionAsync(ct);
        await conn.ExecuteAsync(new CommandDefinition("""
            INSERT INTO reuniao_integracao (reuniao_id, provider, external_meeting_id, join_url, transcript_status)
            VALUES (@ReuniaoId, @Provider, @ExternalMeetingId, @JoinUrl, 'AGUARDANDO')
            ON CONFLICT (reuniao_id, provider)
            DO UPDATE SET external_meeting_id = EXCLUDED.external_meeting_id, join_url = EXCLUDED.join_url;
            """, new { req.ReuniaoId, info.Provider, info.ExternalMeetingId, info.JoinUrl }, cancellationToken: ct));

        return Ok(info);
    }

    [HttpPost("{provider}/webhook")]
    [AllowAnonymous]
    public async Task<IActionResult> ReceberWebhook(
        string provider, [FromBody] MeetingWebhookPayload payload, CancellationToken ct)
    {
        var adapter = providers.FirstOrDefault(p =>
            string.Equals(p.ProviderName, provider.Trim(), StringComparison.OrdinalIgnoreCase));
        if (adapter is null)
            return BadRequest(new ApiErrorResponse("Provedor inválido."));

        var texto = await adapter.ExtrairTranscricaoAsync(payload, ct);
        if (!string.IsNullOrWhiteSpace(texto))
        {
            await writeRepository.SalvarTranscricaoAsync(
                tenantContext.TenantId,
                new RegistrarTranscricaoCommand(payload.ReuniaoId, payload.IdiomaOrigem ?? "pt-BR", texto, ["en-US", "es-ES"]),
                ct);
        }

        return Accepted(new IntegrationWebhookResponse("processado", adapter.ProviderName, payload.ReuniaoId));
    }
}
