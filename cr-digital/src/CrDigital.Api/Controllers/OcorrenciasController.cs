using CrDigital.Api.Hubs;
using CrDigital.Application.Abstractions;
using CrDigital.Application.Contracts;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.SignalR;

namespace CrDigital.Api.Controllers;

[ApiController]
public sealed class OcorrenciasController(
    ICrDigitalReadRepository readRepository,
    ICrDigitalWriteRepository writeRepository,
    ITenantContext tenantContext,
    IHubContext<ReuniaoHub> hubContext) : ControllerBase
{
    [HttpGet("/api/piaps")]
    public async Task<IActionResult> ListarPiaps(
        [FromQuery] string? status,
        [FromQuery] bool? top3,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 12,
        CancellationToken ct = default)
        => Ok(await readRepository.ListarPiapsAsync(status, top3, new PagedQuery(page, pageSize), ct));

    [HttpGet("/api/escalonamentos")]
    public async Task<IActionResult> ListarEscalonamentos(
        [FromQuery] string? nivelOrigem,
        [FromQuery] string? nivelDestino,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 15,
        CancellationToken ct = default)
        => Ok(await readRepository.ListarEscalonamentosAsync(nivelOrigem, nivelDestino, new PagedQuery(page, pageSize), ct));

    [HttpPost("/api/v1/piaps")]
    [Authorize]
    public async Task<IActionResult> RegistrarPiap([FromBody] RegistrarPiapRequest req, CancellationToken ct)
    {
        var actor = tenantContext.UserId ?? "system";
        var cmd = new RegistrarPiapCommand(
            req.PlantaId, req.ReuniaoId, req.CriadoPorId,
            req.Problema, req.Impacto, req.AcaoImediata,
            req.Top3, req.GoAndSee, req.SuporteSolicitado);

        var id = await writeRepository.RegistrarPiapAsync(tenantContext.TenantId, actor, cmd, ct);

        await hubContext.Clients.Group($"reuniao:{req.ReuniaoId}")
            .SendAsync("PiapRegistrado", new { id, req.ReuniaoId, req.Problema, req.Top3 }, ct);

        return Created($"/api/piaps/{id}", new PiapCriadoResponse(id, "ABERTO"));
    }

    [HttpPost("/api/v1/piaps/{piapId:long}/escalonar")]
    [Authorize]
    public async Task<IActionResult> EscalonarPiap(long piapId, [FromBody] EscalonarPiapRequest req, CancellationToken ct)
    {
        var actor = tenantContext.UserId ?? "system";
        var id = await writeRepository.EscalonarPiapAsync(
            tenantContext.TenantId,
            actor,
            new EscalonarPiapCommand(piapId, req.NivelOrigem, req.NivelDestino, req.Motivo),
            ct);

        return Created($"/api/escalonamentos/{id}", new EscalonamentoCriadoResponse(id, piapId, "ESCALONADO"));
    }

    [HttpPost("/api/v1/planos-acao")]
    [Authorize]
    public async Task<IActionResult> PactuarPlanoAcao([FromBody] PactuarPlanoAcaoRequest req, CancellationToken ct)
    {
        var actor = tenantContext.UserId ?? "system";
        var cmd = new PactuarPlanoAcaoCommand(req.ReuniaoId, req.PlantaId, req.DonoId, req.Descricao, req.Prazo);
        var id = await writeRepository.PactuarPlanoAcaoAsync(tenantContext.TenantId, actor, cmd, ct);
        return Created($"/api/v1/planos-acao/{id}", new PlanoAcaoCriadoResponse(id, "NAO_INICIADO"));
    }

    [HttpPatch("/api/v1/planos-acao/{planoAcaoId:long}/concluir")]
    [Authorize]
    public async Task<IActionResult> ConcluirPlanoAcao(long planoAcaoId, CancellationToken ct)
    {
        var actor = tenantContext.UserId ?? "system";
        await writeRepository.ConcluirPlanoAcaoAsync(tenantContext.TenantId, actor, planoAcaoId, ct);
        return Ok(new PlanoAcaoConcluidoResponse(planoAcaoId, "CONCLUIDO", true));
    }
}
