using CrDigital.Api.Hubs;
using CrDigital.Application.Abstractions;
using CrDigital.Application.Contracts;
using CrDigital.Domain.ValueObjects;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.SignalR;

namespace CrDigital.Api.Controllers;

[ApiController]
public sealed class ReunioesController(
    ICrDigitalReadRepository readRepository,
    ICrDigitalWriteRepository writeRepository,
    ITenantContext tenantContext,
    IHubContext<ReuniaoHub> hubContext) : ControllerBase
{
    [HttpGet("/api/reunioes")]
    public async Task<IActionResult> Listar(
        [FromQuery] int? plantaId,
        [FromQuery] string? nivel,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 12,
        CancellationToken ct = default)
    {
        if (plantaId is <= 0)
            return BadRequest(new ApiErrorResponse("Parâmetro plantaId deve ser um número inteiro positivo."));

        if (!string.IsNullOrWhiteSpace(nivel) && !NivelHierarquico.TryParse(nivel, out _))
            return BadRequest(new ApiErrorResponse("Parâmetro nivel inválido. Use N1, N2, N3, N4 ou N5."));

        return Ok(await readRepository.ListarReunioesAsync(plantaId, nivel, new PagedQuery(page, pageSize), ct));
    }

    [HttpGet("/api/reunioes/{id:long}/resumo")]
    public async Task<IActionResult> ObterResumo(long id, CancellationToken ct = default)
    {
        if (id <= 0)
            return BadRequest(new ApiErrorResponse("Identificador de reunião inválido."));

        var resumo = await readRepository.ObterResumoReuniaoAsync(id, ct);
        return resumo is null
            ? NotFound(new ApiErrorResponse($"Reunião {id} não encontrada."))
            : Ok(resumo);
    }

    [HttpPost("/api/v1/reunioes")]
    [Authorize]
    public async Task<IActionResult> Abrir([FromBody] AbrirReuniaoRequest req, CancellationToken ct)
    {
        var actor = tenantContext.UserId ?? "system";
        var cmd = new AbrirReuniaoCommand(req.PlantaId, req.Nivel, req.DataReuniao, req.ParticipantesIds);
        var id = await writeRepository.AbrirReuniaoAsync(tenantContext.TenantId, actor, cmd, ct);
        return Created($"/api/reunioes/{id}/resumo", new ReuniaoAbertaResponse(id, "EM_ANDAMENTO"));
    }

    [HttpPut("/api/v1/reunioes/{reuniaoId:long}/pilares/{pilarId:int}")]
    [Authorize]
    public async Task<IActionResult> RegistrarTempoPilar(
        long reuniaoId, int pilarId, [FromBody] RegistrarTempoPilarRequest req, CancellationToken ct)
    {
        await writeRepository.RegistrarTempoPilarAsync(
            tenantContext.TenantId,
            new RegistrarTempoPilarCommand(reuniaoId, pilarId, req.TimerSegundos, req.Observacao),
            ct);

        await hubContext.Clients.Group($"reuniao:{reuniaoId}")
            .SendAsync("PilarAtualizado", new { reuniaoId, pilarId, req.TimerSegundos }, ct);

        return Ok(new TempoPilarRegistradoResponse(reuniaoId, pilarId, req.TimerSegundos));
    }

    [HttpPost("/api/v1/reunioes/{reuniaoId:long}/encerrar")]
    [Authorize]
    public async Task<IActionResult> Encerrar(
        long reuniaoId, [FromBody] EncerrarReuniaoRequest req, CancellationToken ct)
    {
        var actor = tenantContext.UserId ?? "system";
        var aderencia = await writeRepository.EncerrarReuniaoAsync(
            tenantContext.TenantId, actor, new EncerrarReuniaoCommand(reuniaoId, req.ResumoTexto), ct);

        await hubContext.Clients.Group($"reuniao:{reuniaoId}")
            .SendAsync("ReuniaoEncerrada", new { reuniaoId, aderencia }, ct);

        return Ok(new ReuniaoEncerradaResponse(reuniaoId, "CONCLUIDA", aderencia));
    }

    [HttpPost("/api/v1/reunioes/{reuniaoId:long}/transcricao")]
    [Authorize]
    public async Task<IActionResult> RegistrarTranscricao(
        long reuniaoId, [FromBody] RegistrarTranscricaoRequest req, CancellationToken ct)
    {
        var resultado = await writeRepository.SalvarTranscricaoAsync(
            tenantContext.TenantId,
            new RegistrarTranscricaoCommand(reuniaoId, req.IdiomaOrigem ?? "pt-BR", req.TextoOriginal, req.IdiomasDestino),
            ct);

        return Created($"/api/reunioes/{reuniaoId}/resumo", resultado);
    }
}
